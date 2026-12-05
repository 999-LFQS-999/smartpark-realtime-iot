import asyncio
import io
import re
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import requests
from PIL import Image

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except Exception as e:
    HAS_CV2 = False
    print(f"[OCR] OpenCV no disponible: {e}")

HAS_RAPIDOCR = False
RapidOCR = None
try:
    from rapidocr_onnxruntime import RapidOCR as _RapidOCR
    RapidOCR = _RapidOCR
    HAS_RAPIDOCR = True
except Exception as e:
    print(f"[OCR] rapidocr_onnxruntime no disponible: {e}")

HAS_WINOCR = False
try:
    import winocr
    HAS_WINOCR = True
except Exception:
    pass

BASE_DIR = Path(__file__).resolve().parent
CAPTURAS_DIR = BASE_DIR / "data" / "capturas"
CAPTURAS_DIR.mkdir(parents=True, exist_ok=True)
PRUEBAS_DIR = BASE_DIR.parent / "pruebas" / "imagenes_placas"

_ocr_engine = None
_ocr_lock = threading.Lock()
_sim_index = 0

NOISE_WORDS = {
    "BOLIVIA", "RUAT", "VEHICULO", "VEHICULOS", "PARTICULAR", "PUBLICO",
    "PLACA", "MERCOSUR", "ESTADO", "PLURINACIONAL", "NOTICIAS", "MUNDO",
    "DIA", "FLEX", "TRANSITO", "POLICIA", "NACIONAL", "AUTOMOTOR"
}

MAP_DIGITOS = {
    "O": "0", "D": "0", "Q": "0",
    "I": "1", "L": "1", "|": "1", "!": "1",
    "Z": "2",
    "S": "5",
    "G": "6",
    "T": "7",
    "B": "8",
}

MAP_LETRAS = {
    "0": "O",
    "1": "I",
    "2": "Z",
    "4": "A",
    "5": "S",
    "6": "G",
    "8": "B",
}


def precargar_modelo() -> bool:
    """Inicializa el modelo RapidOCR PP-OCRv4 en memoria una sola vez."""
    global _ocr_engine
    if not HAS_RAPIDOCR or RapidOCR is None:
        return False
    if _ocr_engine is not None:
        return True
    with _ocr_lock:
        if _ocr_engine is None:
            try:
                t0 = time.perf_counter()
                _ocr_engine = RapidOCR()
                dt_ms = int((time.perf_counter() - t0) * 1000)
                print(f"[IA OCR] Modelo RapidOCR PP-OCRv4 (ONNX) cargado en {dt_ms} ms.")
            except Exception as e:
                print(f"[IA OCR] Error inicializando RapidOCR: {e}")
                return False
    return True


def obtener_estado_ia() -> Dict[str, Any]:
    """Devuelve información del motor de IA activo para el Dashboard."""
    if HAS_RAPIDOCR:
        return {
            "motor": "RapidOCR PP-OCRv4 (ONNX)",
            "cargado": _ocr_engine is not None,
            "dispositivo": "CPU (Intel AVX2/ONNX)"
        }
    if HAS_WINOCR:
        return {
            "motor": "Windows Media OCR (Respaldo)",
            "cargado": True,
            "dispositivo": "CPU (WinRT)"
        }
    return {
        "motor": "Sin motor OCR disponible",
        "cargado": False,
        "dispositivo": "N/A"
    }


def _normalizar_digitos(s: str) -> Tuple[str, int]:
    """Convierte caracteres ambiguos a dígitos y cuenta cuántos eran dígitos reales."""
    reales = sum(1 for c in s if c.isdigit())
    out = []
    for c in s:
        if c.isdigit():
            out.append(c)
        elif c in MAP_DIGITOS:
            out.append(MAP_DIGITOS[c])
        else:
            return "", 0
    return "".join(out), reales


def _normalizar_letras(s: str) -> Tuple[str, int]:
    """Convierte dígitos confundidos a letras y cuenta cuántas eran letras reales."""
    reales = sum(1 for c in s if c.isalpha())
    out = []
    for c in s:
        if c.isalpha():
            out.append(c)
        elif c in MAP_LETRAS:
            out.append(MAP_LETRAS[c])
        else:
            return "", 0
    return "".join(out), reales


def _limpiar_texto_base(texto_crudo: str) -> str:
    if not texto_crudo:
        return ""
    reemplazos = str.maketrans("ÁÉÍÓÚÀÈÌÒÙÑ", "AEIOUAEIOUN")
    texto = texto_crudo.upper().translate(reemplazos)
    # Limpiar la palabra BOLIVIA (completa o partida como "BOL IVIA") sin afectar "1825BOL"
    texto = re.sub(r'\bBOL\s+IVIA\b', ' ', texto)
    for w in NOISE_WORDS:
        texto = re.sub(rf'\b{w}\b', ' ', texto)
    return texto


def extraer_placa_con_prioridad(texto_crudo: str) -> Tuple[str, int]:
    """
    Analiza texto OCR y devuelve (placa_formateada, prioridad).
    Prioridad:
      3 = Estándar Bolivia (3-4 dígitos + 3 letras, ej. 1825-BOL, 529-TBD)
      2 = Inversa (3 letras + 3-4 dígitos) o Mercosur (LL-DDD-LL / LLL-D-L-DD)
      1 = Alfanumérico mixto 6-7 caracteres
      0 = Sin coincidencia válida
    """
    texto = _limpiar_texto_base(texto_crudo)
    if not texto.strip():
        return "", 0

    # 1. Estándar boliviano con o sin separador: 3-4 dígitos + 3 letras
    for m in re.finditer(r'(?<![A-Z0-9])([A-Z0-9|!]{3,4})[\s\-_.]?([A-Z0-9]{3})(?![A-Z0-9])', texto):
        raw_num, raw_let = m.group(1), m.group(2)
        num, reales_d = _normalizar_digitos(raw_num)
        let, reales_l = _normalizar_letras(raw_let)
        if num and let and reales_d >= 2 and reales_l >= 2:
            if let == "BOL" and "IVIA" in texto_crudo.upper() and reales_d < 3:
                continue
            return f"{num}-{let}", 3

    # 2. Patrón inverso: 3 letras + 3-4 dígitos (ej. SCZ-4759)
    for m in re.finditer(r'(?<![A-Z0-9])([A-Z0-9]{3})[\s\-_.]?([A-Z0-9|!]{3,4})(?![A-Z0-9])', texto):
        raw_let, raw_num = m.group(1), m.group(2)
        let, reales_l = _normalizar_letras(raw_let)
        num, reales_d = _normalizar_digitos(raw_num)
        if let and num and reales_l >= 2 and reales_d >= 2:
            if let == "BOL":
                continue
            return f"{let}-{num}", 2

    # 3. Formato Mercosur: LL-DDD-LL o LLL-D-L-DD
    compacto = re.sub(r'[^A-Z0-9]', '', texto)
    m_mercosur1 = re.search(r'([A-Z]{2})(\d{3})([A-Z]{2})', compacto)
    if m_mercosur1:
        return f"{m_mercosur1.group(1)}-{m_mercosur1.group(2)}-{m_mercosur1.group(3)}", 2

    m_mercosur2 = re.search(r'([A-Z]{3}\d[A-Z]\d{2})', compacto)
    if m_mercosur2:
        return m_mercosur2.group(1), 2

    # 4. Búsqueda compacta tras quitar símbolos (por si había ruido entre caracteres)
    m_comp = re.search(r'(\d{3,4})([A-Z]{3})', compacto)
    if m_comp:
        return f"{m_comp.group(1)}-{m_comp.group(2)}", 3

    # 5. Fallback general alfanumérico (6-7 chars mezclando letras y números)
    for m in re.finditer(r'([A-Z0-9]{6,7})', compacto):
        cand = m.group(1)
        if any(c.isdigit() for c in cand) and any(c.isalpha() for c in cand):
            return cand, 1

    return "", 0


def extraer_placa_bolivia(texto_crudo: str) -> str:
    """Compatibilidad: retorna la placa detectada desde un string de texto crudo."""
    placa, _ = extraer_placa_con_prioridad(texto_crudo)
    return placa


def _metricas_caja(box: List[List[float]]) -> Tuple[float, float, float, float, float]:
    """Devuelve (area, cx, cy, min_x, max_y, height)."""
    xs = [float(p[0]) for p in box]
    ys = [float(p[1]) for p in box]
    w = max(xs) - min(xs)
    h = max(ys) - min(ys)
    area = max(1.0, w * h)
    cx = (min(xs) + max(xs)) / 2.0
    cy = (min(ys) + max(ys)) / 2.0
    return area, cx, cy, h


def _unir_cajas(boxes: List[List[List[float]]]) -> List[List[float]]:
    xs = [float(p[0]) for b in boxes for p in b]
    ys = [float(p[1]) for b in boxes for p in b]
    return [[min(xs), min(ys)], [max(xs), min(ys)], [max(xs), max(ys)], [min(xs), max(ys)]]


def extraer_placa_bolivia_desde_cajas(
    cajas: List[Any], img_area: float
) -> Tuple[str, float, Optional[List[List[float]]], str, float]:
    """
    Evalúa cajas de RapidOCR individualmente y por filas para priorizar el texto grande
    de la matrícula sobre textos pequeños del entorno.
    Retorna: (placa, confianza_0_100, bbox_ganador, texto_crudo, score_interno)
    """
    if not cajas:
        return "", 0.0, None, "", 0.0

    items = []
    textos_crudos = []
    for c in cajas:
        box, txt, conf_raw = c[0], str(c[1]).strip(), float(c[2])
        if not txt:
            continue
        textos_crudos.append(txt)
        area, cx, cy, h = _metricas_caja(box)
        items.append({
            "box": box,
            "txt": txt,
            "conf": conf_raw,
            "area": area,
            "cx": cx,
            "cy": cy,
            "h": h,
        })

    texto_completo = " | ".join(textos_crudos)
    mejor = ("", 0.0, None, texto_completo, -1.0)

    def considerar(placa: str, prio: int, conf: float, area: float, box: Any):
        nonlocal mejor
        if not placa or prio <= 0:
            return
        area_ratio = min(area / max(1.0, img_area), 0.30)
        score = (prio * 1000.0) + (conf * area_ratio * 250.0) + (conf * 100.0)
        if score > mejor[4]:
            mejor = (placa, round(conf * 100.0, 1), box, texto_completo, score)

    # 1. Evaluar cada caja individual (ideal para "1825BOL", "1023-BCA", etc.)
    for it in items:
        txt_clean = _limpiar_texto_base(it["txt"]).strip()
        if len(txt_clean) <= 1:
            continue
        placa, prio = extraer_placa_con_prioridad(it["txt"])
        considerar(placa, prio, it["conf"], it["area"], it["box"])

    # 2. Evaluar pares/tríos de cajas en la misma línea horizontal (ej. "1825" + "BOL")
    items_ordenados = sorted(items, key=lambda x: (x["cy"], x["cx"]))
    filas: List[List[Dict[str, Any]]] = []
    for it in items_ordenados:
        ubicado = False
        for fila in filas:
            ref = fila[0]
            if abs(it["cy"] - ref["cy"]) <= max(ref["h"], it["h"]) * 0.65:
                fila.append(it)
                ubicado = True
                break
        if not ubicado:
            filas.append([it])

    for fila in filas:
        fila.sort(key=lambda x: x["cx"])
        # Filtrar palabras ruido y badges sueltos de 1 letra
        utiles = [
            x for x in fila
            if _limpiar_texto_base(x["txt"]).strip() and len(_limpiar_texto_base(x["txt"]).strip()) >= 2
        ]
        for i in range(len(utiles)):
            for j in range(i + 1, min(i + 4, len(utiles) + 1)):
                sub = utiles[i:j]
                if len(sub) < 2:
                    continue
                texto_unido = " ".join(x["txt"] for x in sub)
                placa, prio = extraer_placa_con_prioridad(texto_unido)
                if prio > 0:
                    conf_prom = sum(x["conf"] for x in sub) / len(sub)
                    area_sum = sum(x["area"] for x in sub)
                    box_comb = _unir_cajas([x["box"] for x in sub])
                    considerar(placa, prio, conf_prom, area_sum, box_comb)

    # 3. Fallback global en texto concatenado
    if mejor[4] < 0:
        placa, prio = extraer_placa_con_prioridad(" ".join(textos_crudos))
        if prio > 0:
            conf_prom = sum(x["conf"] for x in items) / max(1, len(items))
            considerar(placa, prio, conf_prom, img_area * 0.05, items[0]["box"])

    return mejor


def _variantes_preprocesamiento(img_bgr: "np.ndarray") -> List[Tuple[str, "np.ndarray"]]:
    """Genera pasadas rápidas de OpenCV para condiciones difíciles (azul, brillo, sombra)."""
    h, w = img_bgr.shape[:2]
    max_dim = max(h, w)
    if max_dim > 1280:
        escala = 1280.0 / max_dim
        img_bgr = cv2.resize(img_bgr, (int(w * escala), int(h * escala)), interpolation=cv2.INTER_AREA)

    # Pasada 1: Imagen original redimensionada
    variantes = [("original", img_bgr)]

    # Pasada 2: Contraste CLAHE en canal L + enfoque suave
    lab = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.5, tileGridSize=(8, 8))
    l_clahe = clahe.apply(l_ch)
    img_clahe = cv2.cvtColor(cv2.merge((l_clahe, a_ch, b_ch)), cv2.COLOR_LAB2BGR)
    blur = cv2.GaussianBlur(img_clahe, (0, 0), 1.5)
    img_sharp = cv2.addWeighted(img_clahe, 1.4, blur, -0.4, 0)
    variantes.append(("clahe_sharp", img_sharp))

    # Pasada 3: Inversión en grises + CLAHE (ideal para placas azules con texto blanco como 1825BOL)
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    inv_gray = cv2.bitwise_not(gray)
    inv_clahe = clahe.apply(inv_gray)
    img_inv = cv2.cvtColor(inv_clahe, cv2.COLOR_GRAY2BGR)
    variantes.append(("invertida_clahe", img_inv))

    return variantes


def _anotar_evidencia(
    img_bgr: "np.ndarray",
    placa: str,
    confianza: float,
    bbox: Optional[List[List[float]]],
    escala_origen: Tuple[int, int]
) -> "np.ndarray":
    """Dibuja el recuadro de detección de IA y etiqueta sobre la foto de evidencia."""
    out = img_bgr.copy()
    oh, ow = out.shape[:2]
    ph, pw = escala_origen
    sx = ow / max(1, pw)
    sy = oh / max(1, ph)

    if bbox and len(bbox) >= 4:
        pts = np.array([[int(p[0] * sx), int(p[1] * sy)] for p in bbox], dtype=np.int32)
        cv2.polylines(out, [pts], isClosed=True, color=(0, 235, 160), thickness=4)
        x_min = max(10, int(min(p[0] for p in pts)))
        y_min = max(42, int(min(p[1] for p in pts)) - 10)
    else:
        x_min, y_min = 20, 50

    etiqueta = f"IA: {placa} ({confianza:.1f}%)" if placa not in ("NO-DETECTADA", "SIN-CAMARA") else "IA: NO DETECTADA"
    color_bg = (16, 185, 129) if placa not in ("NO-DETECTADA", "SIN-CAMARA") else (239, 68, 68)
    font = cv2.FONT_HERSHEY_SIMPLEX
    scale = max(0.7, min(1.3, ow / 900.0))
    thickness = 2
    (tw, th), _ = cv2.getTextSize(etiqueta, font, scale, thickness)

    cv2.rectangle(out, (x_min, y_min - th - 14), (x_min + tw + 18, y_min + 6), (15, 23, 42), -1)
    cv2.rectangle(out, (x_min, y_min - th - 14), (x_min + tw + 18, y_min + 6), color_bg, 2)
    cv2.putText(out, etiqueta, (x_min + 9, y_min - 5), font, scale, (248, 250, 252), thickness, cv2.LINE_AA)
    return out


def _detectar_en_imagen(pil_img: Image.Image) -> Dict[str, Any]:
    """Ejecuta el pipeline multi-pasada RapidOCR PP-OCRv4 sobre una imagen PIL."""
    t0 = time.perf_counter()

    if HAS_CV2 and HAS_RAPIDOCR and precargar_modelo():
        img_rgb = np.array(pil_img.convert("RGB"))
        img_orig_bgr = cv2.cvtColor(img_rgb, cv2.COLOR_RGB2BGR)
        variantes = _variantes_preprocesamiento(img_orig_bgr)

        mejor_cand = ("", 0.0, None, "", -1.0)
        tam_proc = (variantes[0][1].shape[0], variantes[0][1].shape[1])

        for nombre_pasada, img_var in variantes:
            img_area = float(img_var.shape[0] * img_var.shape[1])
            with _ocr_lock:
                cajas, _ = _ocr_engine(img_var)

            if cajas:
                cand = extraer_placa_bolivia_desde_cajas(cajas, img_area)
                if cand[4] > mejor_cand[4]:
                    mejor_cand = cand
                # Salida rápida si la pasada original ya obtuvo placa estándar con >= 70%
                if nombre_pasada == "original" and cand[0] and cand[1] >= 70.0 and cand[4] >= 3000.0:
                    break

        placa, conf, bbox, texto_crudo, score = mejor_cand
        tiempo_ms = int((time.perf_counter() - t0) * 1000)

        if not placa:
            placa = "NO-DETECTADA"
            conf = 0.0

        img_anotada_bgr = _anotar_evidencia(img_orig_bgr, placa, conf, bbox, tam_proc)
        pil_anotada = Image.fromarray(cv2.cvtColor(img_anotada_bgr, cv2.COLOR_BGR2RGB))

        return {
            "placa": placa,
            "confianza": conf,
            "texto_crudo": texto_crudo,
            "tiempo_ms": tiempo_ms,
            "imagen_evidencia": pil_anotada,
            "motor_ia": obtener_estado_ia()["motor"],
        }

    # Respaldo solo si RapidOCR/OpenCV no estuvieran instalados
    tiempo_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "placa": "NO-DETECTADA",
        "confianza": 0.0,
        "texto_crudo": "",
        "tiempo_ms": tiempo_ms,
        "imagen_evidencia": pil_img,
        "motor_ia": obtener_estado_ia()["motor"],
    }


def capturar_desde_camara_ip(url: str, timeout: float = 3.0) -> Image.Image:
    """Descarga el snapshot instantáneo desde IP Webcam del celular."""
    resp = requests.get(url, timeout=timeout)
    resp.raise_for_status()
    return Image.open(io.BytesIO(resp.content))


async def _detectar_async(pil_img: Image.Image) -> Dict[str, Any]:
    res = await asyncio.to_thread(_detectar_en_imagen, pil_img)
    if res["placa"] == "NO-DETECTADA" and HAS_WINOCR and not HAS_RAPIDOCR:
        try:
            r_win = await winocr.recognize_pil(pil_img, lang="es-ES")
            p_win = extraer_placa_bolivia(r_win.text)
            res["texto_crudo"] = r_win.text
            if p_win:
                res["placa"] = p_win
                res["confianza"] = 80.0
        except Exception:
            pass
    return res


def _guardar_evidencia(imagen: Image.Image, ruta_guardado: Path) -> None:
    try:
        imagen.convert("RGB").save(ruta_guardado, format="JPEG", quality=90)
    except Exception as e:
        print(f"[CAMARA] Error guardando archivo: {e}")


async def procesar_reconocimiento_placa(camera_url: str, tipo_evento: str = "entrada") -> Dict[str, Any]:
    """
    Captura la imagen desde la cámara IP del celular (o banco local si falla),
    ejecuta RapidOCR PP-OCRv4 en hilo separado y guarda evidencia anotada.
    """
    global _sim_index
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    nombre_archivo = f"{tipo_evento}_{timestamp}.jpg"
    ruta_guardado = CAPTURAS_DIR / nombre_archivo

    imagen = None
    metodo_origen = "camara_ip"

    # 1. Capturar imagen desde la cámara IP real en hilo separado
    if camera_url and not camera_url.startswith("test"):
        try:
            imagen = await asyncio.to_thread(capturar_desde_camara_ip, camera_url)
            print(f"[CAMARA] Foto capturada exitosamente desde {camera_url}")
        except Exception as e:
            print(f"[CAMARA] Error conectando a cámara IP ({e}).")
            imagen = None

    # 2. Respaldo con rotación de muestras locales si no hay cámara disponible
    if imagen is None:
        metodo_origen = "simulacion_local"
        if PRUEBAS_DIR.exists():
            archivos = sorted(list(PRUEBAS_DIR.glob("*.jpg")) + list(PRUEBAS_DIR.glob("*.png")))
            if archivos:
                archivo_elegido = archivos[_sim_index % len(archivos)]
                _sim_index += 1
                imagen = await asyncio.to_thread(Image.open, archivo_elegido)
                imagen.load()

    if imagen is None:
        return {
            "placa": "SIN-CAMARA",
            "confianza": 0.0,
            "tiempo_ms": 0,
            "motor_ia": obtener_estado_ia()["motor"],
            "texto_crudo": "",
            "foto_url": "",
            "origen": metodo_origen,
            "timestamp": datetime.now().isoformat(),
        }

    # 3. Ejecutar OCR PP-OCRv4 (con 1 reintento rápido si fue cámara IP en vivo y falló enfoque)
    det = await _detectar_async(imagen)
    if (
        det["placa"] == "NO-DETECTADA"
        and metodo_origen == "camara_ip"
        and tipo_evento in ("entrada", "salida")
    ):
        await asyncio.sleep(0.15)
        try:
            imagen_reintento = await asyncio.to_thread(capturar_desde_camara_ip, camera_url)
            det_reintento = await _detectar_async(imagen_reintento)
            if det_reintento["placa"] != "NO-DETECTADA":
                det = det_reintento
        except Exception:
            pass

    if det["placa"] not in ("NO-DETECTADA", "SIN-CAMARA"):
        print(f"[IA OCR EXITOSO] Placa: {det['placa']} ({det['confianza']}%) en {det['tiempo_ms']} ms")
    else:
        print(f"[IA OCR] No se detectó placa válida. Texto crudo: {repr(det['texto_crudo'])}")

    # 4. Guardar evidencia anotada en disco
    await asyncio.to_thread(_guardar_evidencia, det["imagen_evidencia"], ruta_guardado)

    return {
        "placa": det["placa"],
        "confianza": det["confianza"],
        "tiempo_ms": det["tiempo_ms"],
        "motor_ia": det["motor_ia"],
        "texto_crudo": det["texto_crudo"],
        "foto_url": f"/capturas/{nombre_archivo}",
        "origen": metodo_origen,
        "timestamp": datetime.now().isoformat(),
    }


async def procesar_imagen_bytes(img_bytes: bytes, tipo_evento: str = "prueba") -> Dict[str, Any]:
    """Ejecuta el detector directamente sobre bytes de imagen subidos desde el navegador."""
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    nombre_archivo = f"{tipo_evento}_{timestamp}.jpg"
    ruta_guardado = CAPTURAS_DIR / nombre_archivo

    imagen = await asyncio.to_thread(lambda b: Image.open(io.BytesIO(b)), img_bytes)
    await asyncio.to_thread(imagen.load)
    det = await _detectar_async(imagen)
    await asyncio.to_thread(_guardar_evidencia, det["imagen_evidencia"], ruta_guardado)

    return {
        "placa": det["placa"],
        "confianza": det["confianza"],
        "tiempo_ms": det["tiempo_ms"],
        "motor_ia": det["motor_ia"],
        "texto_crudo": det["texto_crudo"],
        "foto_url": f"/capturas/{nombre_archivo}",
        "origen": "archivo_subido",
        "timestamp": datetime.now().isoformat(),
    }
