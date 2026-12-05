import sqlite3
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any

BASE_DIR = Path(__file__).resolve().parent
DB_FILE = BASE_DIR / "data" / "parking.db"

PLACAS_INVALIDAS = {"", "NO-DETECTADA", "SIN-CAMARA", "DESCONOCIDO"}


def get_connection():
    DB_FILE.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_FILE, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    return conn


def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    # Tabla de Cajones de Estacionamiento
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS cajones (
            id INTEGER PRIMARY KEY,
            nombre TEXT NOT NULL,
            estado TEXT DEFAULT 'libre', -- libre, ocupado, reservado
            placa_actual TEXT,
            hora_ocupacion TEXT,
            distancia_cm REAL DEFAULT 999.0
        );
    """)

    # Tabla de Registros de Acceso
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS registros (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            placa TEXT NOT NULL,
            cajon_id INTEGER,
            hora_entrada TEXT NOT NULL,
            hora_salida TEXT,
            duracion_minutos REAL DEFAULT 0,
            costo_total REAL DEFAULT 0,
            pagado INTEGER DEFAULT 0,
            foto_entrada TEXT,
            foto_salida TEXT
        );
    """)

    # Tabla de Telemetría Ambiental y Alertas
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS alertas_seguridad (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo TEXT NOT NULL, -- humo, temperatura, manual
            valor REAL NOT NULL,
            mensaje TEXT NOT NULL,
            timestamp TEXT NOT NULL
        );
    """)

    # Inicializar cajón 1 y 2 si no existen
    cursor.execute("SELECT COUNT(*) FROM cajones;")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO cajones (id, nombre, estado) VALUES (1, 'Cajón 01 (A)', 'libre');")
        cursor.execute("INSERT INTO cajones (id, nombre, estado) VALUES (2, 'Cajón 02 (B)', 'libre');")

    conn.commit()
    conn.close()


def _normalizar_comparacion(placa: str) -> str:
    return "".join(ch for ch in (placa or "").upper() if ch.isalnum())


def _distancia_edicion(a: str, b: str) -> int:
    """Distancia de Levenshtein compacta para emparejar pequeñas variaciones de OCR."""
    if a == b:
        return 0
    if len(a) < len(b):
        a, b = b, a
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a):
        curr = [i + 1]
        for j, cb in enumerate(b):
            cost = 0 if ca == cb else 1
            curr.append(min(curr[j] + 1, prev[j + 1] + 1, prev[j] + cost))
        prev = curr
    return prev[-1]


# Funciones de Operación
def registrar_ingreso(placa: str, foto_path: str = "") -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    ahora = datetime.now().isoformat()

    # Asignar primer cajón libre sin sobrescribir uno ya ocupado
    cursor.execute("SELECT id FROM cajones WHERE estado = 'libre' ORDER BY id ASC LIMIT 1;")
    row = cursor.fetchone()
    cajon_id = row["id"] if row else None
    parqueo_lleno = cajon_id is None

    cursor.execute("""
        INSERT INTO registros (placa, cajon_id, hora_entrada, foto_entrada)
        VALUES (?, ?, ?, ?);
    """, (placa, cajon_id, ahora, foto_path))
    registro_id = cursor.lastrowid

    # Actualizar estado de cajón solo si había un cajón libre
    if cajon_id is not None:
        cursor.execute("""
            UPDATE cajones
            SET estado = 'ocupado', placa_actual = ?, hora_ocupacion = ?
            WHERE id = ?;
        """, (placa, ahora, cajon_id))

    conn.commit()
    conn.close()

    return {
        "registro_id": registro_id,
        "placa": placa,
        "cajon_id": cajon_id,
        "hora_entrada": ahora,
        "parqueo_lleno": parqueo_lleno
    }


def registrar_salida(placa: str, tarifa_minuto: float = 0.50, foto_path: str = "") -> Optional[Dict[str, Any]]:
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT * FROM registros
        WHERE hora_salida IS NULL
        ORDER BY id DESC;
    """)
    abiertos = cursor.fetchall()

    registro = None
    placa_norm = _normalizar_comparacion(placa)
    es_placa_valida = placa not in PLACAS_INVALIDAS and len(placa_norm) >= 4

    if abiertos and es_placa_valida:
        # 1. Coincidencia exacta o normalizada
        for row in abiertos:
            if row["placa"] == placa or _normalizar_comparacion(row["placa"]) == placa_norm:
                registro = row
                break

        # 2. Coincidencia difusa (<= 1 caracter de diferencia OCR entre entrada y salida)
        if registro is None:
            for row in abiertos:
                if row["placa"] in PLACAS_INVALIDAS:
                    continue
                cand_norm = _normalizar_comparacion(row["placa"])
                if cand_norm and _distancia_edicion(placa_norm, cand_norm) <= 1:
                    registro = row
                    break

    # 3. Si la cámara de salida falló o no hubo match exacto, cerrar el ingreso abierto más reciente
    if registro is None and abiertos:
        registro = abiertos[0]

    ahora = datetime.now()
    ahora_iso = ahora.isoformat()

    if not registro:
        # Si no hay ningún ingreso abierto en toda la BD, crear salida exprés mínima
        costo_expres = round(1.0 * tarifa_minuto, 2)
        cursor.execute("""
            INSERT INTO registros (placa, hora_entrada, hora_salida, duracion_minutos, costo_total, pagado, foto_salida)
            VALUES (?, ?, ?, 1.0, ?, 1, ?);
        """, (placa, ahora_iso, ahora_iso, costo_expres, foto_path))
        reg_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return {
            "registro_id": reg_id,
            "placa": placa,
            "cajon_id": None,
            "duracion_minutos": 1.0,
            "costo": costo_expres,
            "hora_salida": ahora_iso
        }

    # Conservar la placa válida reconocida en entrada si la salida no se leyó
    placa_final = registro["placa"]
    if placa_final in PLACAS_INVALIDAS and es_placa_valida:
        placa_final = placa

    entrada = datetime.fromisoformat(registro["hora_entrada"])
    duracion = max(1.0, round((ahora - entrada).total_seconds() / 60.0, 1))
    costo = round(duracion * tarifa_minuto, 2)

    cursor.execute("""
        UPDATE registros
        SET placa = ?, hora_salida = ?, duracion_minutos = ?, costo_total = ?, pagado = 1, foto_salida = ?
        WHERE id = ?;
    """, (placa_final, ahora_iso, duracion, costo, foto_path, registro["id"]))

    if registro["cajon_id"]:
        cursor.execute("""
            UPDATE cajones
            SET estado = 'libre', placa_actual = NULL, hora_ocupacion = NULL
            WHERE id = ?;
        """, (registro["cajon_id"],))

    conn.commit()
    conn.close()

    return {
        "registro_id": registro["id"],
        "placa": placa_final,
        "cajon_id": registro["cajon_id"],
        "hora_entrada": registro["hora_entrada"],
        "hora_salida": ahora_iso,
        "duracion_minutos": duracion,
        "costo": costo
    }


def actualizar_cajon_arduino(cajon_id: int, ocupado: bool, distancia: float):
    conn = get_connection()
    cursor = conn.cursor()
    estado = "ocupado" if ocupado else "libre"

    if ocupado:
        cursor.execute("""
            UPDATE cajones
            SET estado = ?, distancia_cm = ?
            WHERE id = ?;
        """, (estado, distancia, cajon_id))
    else:
        cursor.execute("SELECT placa_actual, hora_ocupacion FROM cajones WHERE id = ?;", (cajon_id,))
        row = cursor.fetchone()
        limpiar_placa = False
        if row and row["placa_actual"]:
            if not row["hora_ocupacion"]:
                limpiar_placa = True
            else:
                try:
                    antiguedad = (datetime.now() - datetime.fromisoformat(row["hora_ocupacion"])).total_seconds()
                    if antiguedad > 20.0:
                        limpiar_placa = True
                except Exception:
                    limpiar_placa = True

        if limpiar_placa:
            cursor.execute("""
                UPDATE cajones
                SET estado = 'libre', distancia_cm = ?, placa_actual = NULL, hora_ocupacion = NULL
                WHERE id = ?;
            """, (distancia, cajon_id))
        else:
            cursor.execute("""
                UPDATE cajones
                SET estado = 'libre', distancia_cm = ?
                WHERE id = ?;
            """, (distancia, cajon_id))

    conn.commit()
    conn.close()


def guardar_alerta(tipo: str, valor: float, mensaje: str):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO alertas_seguridad (tipo, valor, mensaje, timestamp)
        VALUES (?, ?, ?, ?);
    """, (tipo, valor, mensaje, datetime.now().isoformat()))
    conn.commit()
    conn.close()


def obtener_estadisticas() -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    hoy = datetime.now().strftime("%Y-%m-%d")

    cursor.execute("SELECT COUNT(*) FROM registros WHERE hora_entrada LIKE ?;", (f"{hoy}%",))
    entradas_hoy = cursor.fetchone()[0]

    cursor.execute("SELECT COALESCE(SUM(costo_total), 0.0) FROM registros WHERE pagado = 1 AND hora_salida LIKE ?;", (f"{hoy}%",))
    recaudacion_hoy = round(float(cursor.fetchone()[0] or 0.0), 2)

    cursor.execute("SELECT COALESCE(SUM(costo_total), 0.0) FROM registros WHERE pagado = 1;")
    recaudacion_total = round(float(cursor.fetchone()[0] or 0.0), 2)

    cursor.execute("SELECT COUNT(*) FROM registros WHERE hora_salida IS NULL;")
    vehiculos_activos = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM alertas_seguridad WHERE timestamp LIKE ?;", (f"{hoy}%",))
    alertas_hoy = cursor.fetchone()[0]

    conn.close()
    return {
        "entradas_hoy": entradas_hoy,
        "recaudacion_hoy": recaudacion_hoy,
        "recaudacion_total": recaudacion_total,
        "vehiculos_activos": vehiculos_activos,
        "alertas_hoy": alertas_hoy
    }


def corregir_placa_registro(registro_id: int, nueva_placa: str) -> Optional[Dict[str, Any]]:
    placa_limpia = (nueva_placa or "").strip().upper()
    if not placa_limpia:
        return None

    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM registros WHERE id = ?;", (registro_id,))
    row = cursor.fetchone()
    if not row:
        conn.close()
        return None

    cursor.execute("UPDATE registros SET placa = ? WHERE id = ?;", (placa_limpia, registro_id))
    if row["hora_salida"] is None and row["cajon_id"] is not None:
        cursor.execute("UPDATE cajones SET placa_actual = ? WHERE id = ?;", (placa_limpia, row["cajon_id"]))

    conn.commit()
    cursor.execute("SELECT * FROM registros WHERE id = ?;", (registro_id,))
    actualizado = dict(cursor.fetchone())
    conn.close()
    return actualizado


def limpiar_datos_prueba() -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM registros;")
    cursor.execute("DELETE FROM alertas_seguridad;")
    cursor.execute("""
        UPDATE cajones
        SET estado = 'libre', placa_actual = NULL, hora_ocupacion = NULL, distancia_cm = 999.0;
    """)
    conn.commit()
    conn.close()
    return {"status": "ok", "limpiado": True}


def obtener_estado_general():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM cajones ORDER BY id ASC;")
    cajones = [dict(row) for row in cursor.fetchall()]

    cursor.execute("SELECT * FROM registros ORDER BY id DESC LIMIT 25;")
    ultimos_registros = [dict(row) for row in cursor.fetchall()]

    cursor.execute("SELECT * FROM alertas_seguridad ORDER BY id DESC LIMIT 5;")
    ultimas_alertas = [dict(row) for row in cursor.fetchall()]

    conn.close()
    return {
        "cajones": cajones,
        "registros": ultimos_registros,
        "alertas": ultimas_alertas,
        "estadisticas": obtener_estadisticas()
    }


# Inicializar BD al importar
init_db()
