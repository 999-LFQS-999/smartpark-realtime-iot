import asyncio
import os
import time
import requests
from pathlib import Path
from typing import List

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Body, Request, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware

from auth_rbac import create_jwt, require_permission
from config_manager import config_mgr
import database
import plate_detector
from serial_reader import arduino_listener

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR.parent / "frontend"
WEB_DIST_DIR = BASE_DIR.parent / "web" / "dist"
CAPTURAS_DIR = BASE_DIR / "data" / "capturas"
CAPTURAS_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="Estacionamiento Inteligente API", version="2.1")

CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "*").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=(CORS_ORIGINS != ["*"]),
    allow_methods=["*"],
    allow_headers=["*"],
)


# Gestor de conexiones WebSocket
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                self.disconnect(connection)


ws_manager = ConnectionManager()

# Referencia al bucle de eventos principal de FastAPI para llamadas desde otros hilos
main_loop: asyncio.AbstractEventLoop = None

# Anti-rebote para eventos de hardware ESP32 (evita doble registro por ruido ultrasónico)
_ultimo_evento_ts = {"entrada": 0.0, "salida": 0.0}
DEBOUNCE_ESP32_SEGUNDOS = 3.5
_esp32_ultimo_contacto: float = 0.0


# Conectar el callback del lector serial al broadcast de WebSockets
def on_arduino_telemetria(datos: dict):
    global main_loop
    if main_loop and main_loop.is_running():
        try:
            asyncio.run_coroutine_threadsafe(ws_manager.broadcast(datos), main_loop)
        except Exception as e:
            print(f"[WS ERROR] No se pudo enviar telemetria: {e}")


arduino_listener.broadcast_callback = on_arduino_telemetria


@app.on_event("startup")
async def startup_event():
    global main_loop
    main_loop = asyncio.get_running_loop()
    arduino_listener.iniciar()
    # Precargar modelo de IA en segundo plano para evitar arranque frío en la primera captura
    asyncio.create_task(asyncio.to_thread(plate_detector.precargar_modelo))
    print("[SISTEMA] Servidor iniciado. Monitor Serial de Arduino activo y modelo IA precargando.")


@app.on_event("shutdown")
def shutdown_event():
    arduino_listener.detener()


# --- RUTAS DE CONFIGURACIÓN DINÁMICA DE IPS ---
@app.get("/api/config")
def obtener_config():
    return config_mgr.load()


@app.post("/api/config")
async def guardar_config(payload: dict = Body(...)):
    nueva_config = config_mgr.save(payload)
    await ws_manager.broadcast({
        "tipo": "config_actualizada",
        "datos": nueva_config
    })
    return {"status": "ok", "config": nueva_config}


@app.get("/api/puertos_com")
def listar_puertos():
    return {"puertos": arduino_listener.listar_puertos()}


@app.get("/api/ia/estado")
def estado_ia():
    return plate_detector.obtener_estado_ia()


# --- PROXY DE STREAMING DE VIDEO EN VIVO (SIN FUGAS DE CONEXIONES) ---
@app.get("/api/camara/stream")
def stream_camara_en_vivo():
    cfg = config_mgr.load()
    cam_url = cfg.get("camera_url", "")
    stream_url = cam_url.replace("/photo.jpg", "/video") if "/photo.jpg" in cam_url else cam_url

    def iterar_stream():
        if not stream_url or stream_url.startswith("test"):
            return
        try:
            with requests.get(stream_url, stream=True, timeout=(3, 10)) as r:
                r.raise_for_status()
                for chunk in r.iter_content(chunk_size=4096):
                    if chunk:
                        yield chunk
        except GeneratorExit:
            return
        except Exception as e:
            print(f"[CAM PROXY] Error transmitiendo desde {stream_url}: {e}")

    return StreamingResponse(
        iterar_stream(),
        media_type="multipart/x-mixed-replace; boundary=--boundarydonotcross"
    )


# --- AUTO-DESCUBRIMIENTO DEL ESP32 ---
@app.post("/api/esp32/anunciar")
async def esp32_anunciar(request: Request, payload: dict = Body(default={})):
    global _esp32_ultimo_contacto
    _esp32_ultimo_contacto = time.time()
    ip_detectada = payload.get("ip") or (request.client.host if request.client else "")
    cfg = config_mgr.load()
    if ip_detectada and cfg.get("esp32_ip") != ip_detectada:
        cfg["esp32_ip"] = ip_detectada
        config_mgr.save(cfg)

    await ws_manager.broadcast({
        "tipo": "esp32_detectado",
        "ip": ip_detectada
    })
    print(f"[ESP32 AUTO-REGISTRO] ESP32 conectado con IP: {ip_detectada}")
    return {"status": "ok", "ip": ip_detectada}


# --- CONTROL DEL HARDWARE ESP32 ---
async def enviar_orden_esp32(endpoint: str) -> bool:
    global _esp32_ultimo_contacto
    cfg = config_mgr.load()
    esp32_ip = cfg.get("esp32_ip", "")
    esp32_port = cfg.get("esp32_port", 80)

    if not esp32_ip:
        return False

    url = f"http://{esp32_ip}:{esp32_port}{endpoint}"
    try:
        resp = await asyncio.to_thread(lambda: requests.post(url, timeout=2.0))
        if resp.status_code == 200:
            _esp32_ultimo_contacto = time.time()
            return True
        return False
    except Exception as e:
        print(f"[ESP32] No se pudo comunicar con {url}: {e}")
        return False


# --- PRUEBA DIRECTA DE IA / ENFOQUE SIN AFECTAR BD NI BARRERAS ---
@app.post("/api/ocr/probar")
async def probar_ocr_sin_registro():
    cfg = config_mgr.load()
    cam_url = cfg.get("camera_url", "")

    await ws_manager.broadcast({
        "tipo": "alerta_proceso",
        "etapa": "detectado",
        "mensaje": "🔍 Escaneo de prueba IA en curso..."
    })

    reconocimiento = await plate_detector.procesar_reconocimiento_placa(cam_url, tipo_evento="prueba")

    await ws_manager.broadcast({
        "tipo": "ocr_prueba",
        "datos": reconocimiento
    })
    return {"status": "ok", "reconocimiento": reconocimiento}


# --- EVENTOS DE ENTRADA Y SALIDA ---
@app.post("/api/vehiculo/llegada_entrada")
async def evento_llegada_entrada(payload: dict = Body(default={})):
    global _esp32_ultimo_contacto
    es_esp32 = isinstance(payload, dict) and payload.get("nodo") == "ESP32"
    ahora_mono = time.monotonic()

    if es_esp32:
        _esp32_ultimo_contacto = time.time()
        if ahora_mono - _ultimo_evento_ts["entrada"] < DEBOUNCE_ESP32_SEGUNDOS:
            return {"status": "ignorado_debounce", "mensaje": "Evento repetido en ventana de espera"}
        _ultimo_evento_ts["entrada"] = ahora_mono

    cfg = config_mgr.load()
    cam_url = cfg.get("camera_url", "")

    # Notificar inicio de proceso en pantalla
    await ws_manager.broadcast({
        "tipo": "alerta_proceso",
        "etapa": "detectado",
        "mensaje": "🚨 ¡Vehículo detectado en sensor! Activando cámara..."
    })

    # 1. Capturar foto y reconocer placa
    reconocimiento = await plate_detector.procesar_reconocimiento_placa(cam_url, tipo_evento="entrada")
    placa = reconocimiento["placa"]
    foto_url = reconocimiento["foto_url"]

    await ws_manager.broadcast({
        "tipo": "alerta_proceso",
        "etapa": "procesando_ia",
        "mensaje": f"🧠 Placa: {placa} ({reconocimiento['confianza']}%) | Registrando..."
    })

    # 2. Registrar en la base de datos
    registro = database.registrar_ingreso(placa, foto_url)

    # 3. Notificar al frontend inmediatamente (mantiene compatibilidad exacta + métricas IA)
    evento_ws = {
        "tipo": "vehiculo_entrada",
        "datos": {
            "placa": placa,
            "foto_url": foto_url,
            "registro": registro,
            "origen": reconocimiento["origen"],
            "confianza": reconocimiento["confianza"],
            "tiempo_ms": reconocimiento["tiempo_ms"],
            "motor_ia": reconocimiento["motor_ia"],
            "texto_crudo": reconocimiento["texto_crudo"]
        }
    }
    await ws_manager.broadcast(evento_ws)

    # 4. Abrir la barrera del ESP32, esperar tiempo de paso y cerrar
    asyncio.create_task(secuencia_apertura_barrera("entrada", cfg.get("tiempo_barrera_segundos", 4)))

    return {"status": "ok", "placa": placa, "registro": registro, "reconocimiento": reconocimiento}


@app.post("/api/vehiculo/llegada_salida")
async def evento_llegada_salida(payload: dict = Body(default={})):
    global _esp32_ultimo_contacto
    es_esp32 = isinstance(payload, dict) and payload.get("nodo") == "ESP32"
    ahora_mono = time.monotonic()

    if es_esp32:
        _esp32_ultimo_contacto = time.time()
        if ahora_mono - _ultimo_evento_ts["salida"] < DEBOUNCE_ESP32_SEGUNDOS:
            return {"status": "ignorado_debounce", "mensaje": "Evento repetido en ventana de espera"}
        _ultimo_evento_ts["salida"] = ahora_mono

    cfg = config_mgr.load()
    cam_url = cfg.get("camera_url", "")
    tarifa = cfg.get("tarifa_minuto", 0.50)

    # Notificar inicio de proceso de salida
    await ws_manager.broadcast({
        "tipo": "alerta_proceso",
        "etapa": "detectado",
        "mensaje": "🚙 ¡Vehículo en carril de salida! Leyendo placa..."
    })

    # 1. Capturar foto y reconocer placa
    reconocimiento = await plate_detector.procesar_reconocimiento_placa(cam_url, tipo_evento="salida")
    placa = reconocimiento["placa"]
    foto_url = reconocimiento["foto_url"]

    # 2. Registrar salida y calcular cobro
    liquidacion = database.registrar_salida(placa, tarifa_minuto=tarifa, foto_path=foto_url)

    # 3. Notificar al frontend
    evento_ws = {
        "tipo": "vehiculo_salida",
        "datos": {
            "placa": liquidacion["placa"] if liquidacion else placa,
            "foto_url": foto_url,
            "liquidacion": liquidacion,
            "origen": reconocimiento["origen"],
            "confianza": reconocimiento["confianza"],
            "tiempo_ms": reconocimiento["tiempo_ms"],
            "motor_ia": reconocimiento["motor_ia"],
            "texto_crudo": reconocimiento["texto_crudo"]
        }
    }
    await ws_manager.broadcast(evento_ws)

    # 4. Abrir la barrera de salida
    asyncio.create_task(secuencia_apertura_barrera("salida", cfg.get("tiempo_barrera_segundos", 4)))

    return {"status": "ok", "liquidacion": liquidacion, "reconocimiento": reconocimiento}


async def secuencia_apertura_barrera(tipo: str, segundos: int):
    print(f"[BARRERA] Abriendo barrera de {tipo}...")
    await enviar_orden_esp32(f"/api/barrera/{tipo}")
    await ws_manager.broadcast({"tipo": "estado_barrera", "barrera": tipo, "estado": "abierta"})

    await asyncio.sleep(segundos)

    print(f"[BARRERA] Cerrando barrera de {tipo}...")
    await enviar_orden_esp32(f"/api/barrera/{tipo}/cerrar")
    await ws_manager.broadcast({"tipo": "estado_barrera", "barrera": tipo, "estado": "cerrada"})


# --- CONTROL MANUAL DE BARRERAS Y BUZZER ---
@app.post("/api/barrera/manual")
async def control_manual_barrera(payload: dict = Body(...)):
    barrera = str(payload.get("barrera", "entrada")).strip().lower()
    accion = str(payload.get("accion", "abrir")).strip().lower()
    if barrera not in {"entrada", "salida"} or accion not in {"abrir", "cerrar"}:
        raise HTTPException(status_code=400, detail="Parámetros de barrera o acción inválidos")

    endpoint = f"/api/barrera/{barrera}" if accion == "abrir" else f"/api/barrera/{barrera}/cerrar"
    exito = await enviar_orden_esp32(endpoint)

    await ws_manager.broadcast({
        "tipo": "estado_barrera",
        "barrera": barrera,
        "estado": "abierta" if accion == "abrir" else "cerrada"
    })
    return {"status": "ok", "enviado_a_esp32": exito}


@app.post("/api/alarma/buzzer")
async def control_buzzer(payload: dict = Body(...)):
    estado = payload.get("estado", False)
    comando = "BUZZER:ON" if estado else "BUZZER:OFF"
    enviado = arduino_listener.enviar_comando(comando)
    await ws_manager.broadcast({
        "tipo": "estado_alarma",
        "buzzer_activo": estado
    })
    return {"status": "ok", "comando": comando, "enviado": enviado}


# --- GESTIÓN DE REGISTROS (EDICIÓN DE PLACA Y LIMPIEZA PRE-EXAMEN) ---
@app.patch("/api/registros/{registro_id}/placa")
async def corregir_placa(registro_id: int, payload: dict = Body(...)):
    nueva_placa = payload.get("placa", "")
    actualizado = database.corregir_placa_registro(registro_id, nueva_placa)
    if not actualizado:
        raise HTTPException(status_code=404, detail="Registro no encontrado o placa inválida")
    await ws_manager.broadcast({"tipo": "historial_actualizado"})
    return {"status": "ok", "registro": actualizado}


@app.delete("/api/registros")
async def limpiar_registros():
    res = database.limpiar_datos_prueba()
    await ws_manager.broadcast({"tipo": "historial_actualizado"})
    return res


# --- ESTADO GENERAL DEL DASHBOARD ---
@app.get("/api/dashboard")
def obtener_dashboard():
    estado_bd = database.obtener_estado_general()
    estado_bd["arduino"] = arduino_listener.ultimo_estado
    estado_bd["config"] = config_mgr.load()
    estado_bd["ia"] = plate_detector.obtener_estado_ia()
    estado_bd["esp32_ultimo_contacto"] = _esp32_ultimo_contacto
    return estado_bd


# --- SIMULACIÓN DIRECTA PARA PRUEBAS SIN HARDWARE ---
@app.post("/api/simular/arduino")
async def simular_arduino(payload: dict = Body(...)):
    """Permite cambiar estados de cajones y humo desde el panel web de pruebas sin hardware"""
    c1 = payload.get("c1", 0)
    c2 = payload.get("c2", 0)
    humo = payload.get("humo", 120)
    temp = payload.get("temp", 24.5)
    alarma = payload.get("alarma", 0)

    database.actualizar_cajon_arduino(1, c1 == 1, 5.0 if c1 else 30.0)
    database.actualizar_cajon_arduino(2, c2 == 1, 5.0 if c2 else 30.0)

    arduino_listener.ultimo_estado.update({
        "conectado": True,
        "puerto": "SIMULADO",
        "c1": c1,
        "c2": c2,
        "humo": humo,
        "temp": temp,
        "alarma": alarma
    })

    await ws_manager.broadcast({
        "tipo": "telemetria_arduino",
        "datos": arduino_listener.ultimo_estado
    })
    return {"status": "simulado", "datos": arduino_listener.ultimo_estado}


# --- WEBSOCKET REAL-TIME ---
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    estado_bd = database.obtener_estado_general()
    await websocket.send_json({
        "tipo": "init_state",
        "datos": {
            "cajones": estado_bd["cajones"],
            "estadisticas": estado_bd["estadisticas"],
            "arduino": arduino_listener.ultimo_estado,
            "config": config_mgr.load(),
            "ia": plate_detector.obtener_estado_ia()
        }
    })
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)


# --- ARCHIVOS ESTÁTICOS, API V2 RBAC Y FRONTEND ---
@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "smartpark-vision-api", "version": "2.1.0"}


@app.get("/api/v2/public/kiosko")
def kiosko_publico():
    return database.obtener_kiosko_publico()


@app.post("/api/v2/auth/login")
def login_v2(payload: dict = Body(...)):
    username = str(payload.get("username", "")).strip()
    password = str(payload.get("password", ""))
    user = database.autenticar_usuario(username, password)
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    token = create_jwt(user)
    return {"token": token, "user": user}


@app.get("/api/v2/shifts")
def listar_turnos_v2(_user: dict = Depends(require_permission("shifts:read"))):
    return {"turnos": database.listar_turnos()}


@app.post("/api/v2/shifts/open")
def abrir_turno_v2(payload: dict = Body(...), user: dict = Depends(require_permission("shifts:manage"))):
    try:
        monto = float(payload.get("monto_inicial", 0))
        turno = database.abrir_turno(user["username"], user["name"], monto)
        return {"status": "ok", "turno": turno}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v2/shifts/close")
def cerrar_turno_v2(payload: dict = Body(...), user: dict = Depends(require_permission("shifts:manage"))):
    try:
        turno_id = int(payload.get("turno_id"))
        declarado = float(payload.get("efectivo_declarado"))
        turno = database.cerrar_turno(turno_id, declarado, user["username"], user["role"])
        return {"status": "ok", "turno": turno}
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/v2/ingresos")
async def registrar_ingreso_v2(payload: dict = Body(...), user: dict = Depends(require_permission("entries:write"))):
    placa = str(payload.get("placa", "")).strip().upper()
    if len(placa) < 4:
        raise HTTPException(status_code=400, detail="Placa inválida")
    res = database.registrar_ingreso(placa)
    database.registrar_auditoria(user["username"], user["role"], "ENTRY_RECORDED", f"Ingreso {placa} ({res.get('ticket_code')})")
    await ws_manager.broadcast({"tipo": "vehiculo_entro", "datos": res})
    return {"status": "ok", "ingreso": res}


@app.post("/api/v2/salidas/placa")
async def salida_por_placa_v2(payload: dict = Body(...), user: dict = Depends(require_permission("exits:write"))):
    try:
        liq = database.registrar_salida_v2(
            identificador=str(payload.get("placa", "")),
            por_qr=False,
            metodo_pago=str(payload.get("metodo_pago", "Efectivo")),
            actor=user["username"],
            role=user["role"],
            turno_id=payload.get("turno_id"),
        )
        await ws_manager.broadcast({"tipo": "vehiculo_salio", "datos": liq})
        return {"status": "ok", "liquidacion": liq}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/v2/salidas/qr")
async def salida_por_qr_v2(payload: dict = Body(...), user: dict = Depends(require_permission("exits:write"))):
    try:
        liq = database.registrar_salida_v2(
            identificador=str(payload.get("ticket_code", "")),
            por_qr=True,
            metodo_pago=str(payload.get("metodo_pago", "Efectivo")),
            actor=user["username"],
            role=user["role"],
            turno_id=payload.get("turno_id"),
        )
        await ws_manager.broadcast({"tipo": "vehiculo_salio", "datos": liq})
        return {"status": "ok", "liquidacion": liq}
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.post("/api/v2/barrera/manual")
async def barrera_manual_v2(payload: dict = Body(...), user: dict = Depends(require_permission("gates:manual"))):
    reason = str(payload.get("reason", "")).strip()
    if len(reason) < 5:
        raise HTTPException(status_code=400, detail="Motivo obligatorio (mínimo 5 caracteres)")
    res = await control_manual_barrera(payload)
    database.registrar_auditoria(
        user["username"],
        user["role"],
        "MANUAL_BARRIER",
        f"Barrera {payload.get('barrera')} -> {payload.get('accion')} | Motivo: {reason}",
    )
    return res


@app.get("/api/v2/tarifas")
def obtener_tarifas_v2(_user: dict = Depends(require_permission("admin:tariffs"))):
    return {"tarifas": database.obtener_tarifas()}


@app.patch("/api/v2/tarifas")
def actualizar_tarifas_v2(payload: dict = Body(...), user: dict = Depends(require_permission("admin:tariffs"))):
    tarifas = database.actualizar_tarifas(payload, actor=user["username"])
    return {"status": "ok", "tarifas": tarifas}


@app.get("/api/v2/vip")
def listar_vip_v2(_user: dict = Depends(require_permission("admin:vip"))):
    return {"abonados": database.listar_vip()}


@app.post("/api/v2/vip")
def agregar_vip_v2(payload: dict = Body(...), user: dict = Depends(require_permission("admin:vip"))):
    try:
        vip = database.agregar_vip(
            placa=str(payload.get("placa", "")),
            titular=str(payload.get("titular", "")),
            plan=str(payload.get("plan", "Mensual 24/7")),
            actor=user["username"],
        )
        return {"status": "ok", "abonado": vip}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.delete("/api/v2/vip/{placa}")
def eliminar_vip_v2(placa: str, user: dict = Depends(require_permission("admin:vip"))):
    ok = database.eliminar_vip(placa, actor=user["username"])
    if not ok:
        raise HTTPException(status_code=404, detail="Abonado VIP no encontrado")
    return {"status": "ok"}


@app.get("/api/v2/finanzas/resumen")
def resumen_finanzas_v2(_user: dict = Depends(require_permission("finance:read"))):
    return database.obtener_resumen_finanzas()


@app.get("/api/v2/admin/audit")
def obtener_auditoria_v2(_user: dict = Depends(require_permission("admin:audit"))):
    return {"audit_logs": database.obtener_auditoria()}


app.mount("/capturas", StaticFiles(directory=str(CAPTURAS_DIR)), name="capturas")

if WEB_DIST_DIR.exists() and (WEB_DIST_DIR / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(WEB_DIST_DIR / "assets")), name="web_assets")

if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")


@app.get("/{full_path:path}")
def spa_fallback(full_path: str = ""):
    if full_path.startswith("api/") or full_path == "ws":
        raise HTTPException(status_code=404, detail="Endpoint no encontrado")
    if WEB_DIST_DIR.exists():
        candidate = WEB_DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        dist_index = WEB_DIST_DIR / "index.html"
        if dist_index.exists():
            return FileResponse(dist_index)
    index_path = FRONTEND_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return {"mensaje": "Backend activo. Frontend en construcción."}
