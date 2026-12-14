import sqlite3
import secrets
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any

from auth_rbac import hash_password, verify_password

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
            foto_salida TEXT,
            ticket_code TEXT,
            metodo_pago TEXT DEFAULT 'Efectivo',
            es_vip INTEGER DEFAULT 0,
            turno_id INTEGER
        );
    """)

    # Migracion segura si la BD ya existia sin columnas v2
    cursor.execute("PRAGMA table_info(registros);")
    existing_cols = {r["name"] for r in cursor.fetchall()}
    for col_name, col_def in [
        ("ticket_code", "TEXT"),
        ("metodo_pago", "TEXT DEFAULT 'Efectivo'"),
        ("es_vip", "INTEGER DEFAULT 0"),
        ("turno_id", "INTEGER"),
    ]:
        if col_name not in existing_cols:
            cursor.execute(f"ALTER TABLE registros ADD COLUMN {col_name} {col_def};")

    # Usuarios y RBAC v2
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'operador', 'finanzas')),
            active INTEGER DEFAULT 1
        );
    """)

    # Configuracion de tarifas flexibles y canal WhatsApp
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS tarifas_config (
            id INTEGER PRIMARY KEY CHECK(id = 1),
            tarifa_minuto REAL DEFAULT 1.5,
            tarifa_minima REAL DEFAULT 3.0,
            minutos_gracia INTEGER DEFAULT 5,
            tarifa_nocturna REAL DEFAULT 15.0,
            moneda TEXT DEFAULT 'Bs.',
            nombre_parqueo TEXT DEFAULT 'SmartPark Vision Central',
            whatsapp_phone TEXT DEFAULT '59170000000'
        );
    """)

    # Abonados VIP mensuales
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS abonados_vip (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            placa TEXT UNIQUE NOT NULL,
            titular TEXT NOT NULL,
            plan TEXT DEFAULT 'Mensual 24/7',
            activo INTEGER DEFAULT 1,
            created_at TEXT NOT NULL
        );
    """)

    # Turnos de caja por operador
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS turnos_caja (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            usuario TEXT NOT NULL,
            operador_nombre TEXT NOT NULL,
            monto_inicial REAL DEFAULT 0,
            efectivo_esperado REAL DEFAULT 0,
            efectivo_declarado REAL,
            total_qr REAL DEFAULT 0,
            total_tarjeta REAL DEFAULT 0,
            diferencia REAL,
            estado TEXT DEFAULT 'ABIERTO',
            opened_at TEXT NOT NULL,
            closed_at TEXT
        );
    """)

    # Bitacora inmutable de auditoria
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor TEXT NOT NULL,
            role TEXT NOT NULL,
            action TEXT NOT NULL,
            detail TEXT NOT NULL,
            created_at TEXT NOT NULL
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

    # Seed tarifa inicial
    cursor.execute("SELECT COUNT(*) FROM tarifas_config;")
    if cursor.fetchone()[0] == 0:
        cursor.execute("INSERT INTO tarifas_config (id) VALUES (1);")

    # Seed usuarios dev si tabla vacia
    cursor.execute("SELECT COUNT(*) FROM users;")
    if cursor.fetchone()[0] == 0:
        dev_hash = hash_password("SmartPark2026!")
        cursor.executemany(
            "INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?);",
            [
                ("admin", dev_hash, "Luis Fernando Quispe", "admin"),
                ("operador", dev_hash, "Carlos Mendoza (Caseta)", "operador"),
                ("finanzas", dev_hash, "Mónica Vaca (Auditoría)", "finanzas"),
            ],
        )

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
    ticket_code = f"SP-{registro_id:04d}-{secrets.token_hex(2).upper()}"
    cursor.execute("UPDATE registros SET ticket_code = ? WHERE id = ?;", (ticket_code, registro_id))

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
        "ticket_code": ticket_code,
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


# ============================================================
# EXTENSIONES SMARTPARK VISION v2.0 (RBAC, TARIFAS, VIP, TURNOS)
# ============================================================
def registrar_auditoria(actor: str, role: str, action: str, detail: str):
    conn = get_connection()
    conn.execute(
        "INSERT INTO audit_logs (actor, role, action, detail, created_at) VALUES (?, ?, ?, ?, ?);",
        (actor, role, action, detail, datetime.now().isoformat()),
    )
    conn.commit()
    conn.close()


def obtener_auditoria(limit: int = 80) -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?;", (limit,)).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def autenticar_usuario(username: str, password: str) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    row = conn.execute(
        "SELECT * FROM users WHERE LOWER(username) = LOWER(?) AND active = 1;",
        ((username or "").strip(),),
    ).fetchone()
    conn.close()
    if not row or not verify_password(password, row["password_hash"]):
        return None
    return {
        "id": row["id"],
        "username": row["username"],
        "name": row["full_name"],
        "role": row["role"],
    }


def obtener_tarifas() -> Dict[str, Any]:
    conn = get_connection()
    row = conn.execute("SELECT * FROM tarifas_config WHERE id = 1;").fetchone()
    conn.close()
    return dict(row) if row else {}


def actualizar_tarifas(patch: Dict[str, Any], actor: str = "admin") -> Dict[str, Any]:
    allowed = {"tarifa_minuto", "tarifa_minima", "minutos_gracia", "tarifa_nocturna", "nombre_parqueo", "whatsapp_phone"}
    updates = {k: v for k, v in patch.items() if k in allowed and v is not None}
    if updates:
        conn = get_connection()
        set_clause = ", ".join(f"{k} = ?" for k in updates.keys())
        conn.execute(f"UPDATE tarifas_config SET {set_clause} WHERE id = 1;", list(updates.values()))
        conn.commit()
        conn.close()
        registrar_auditoria(actor, "admin", "TARIFFS_UPDATED", f"Actualización tarifas: {list(updates.keys())}")
    return obtener_tarifas()


def es_placa_vip(placa: str) -> bool:
    norm = _normalizar_comparacion(placa)
    if not norm:
        return False
    conn = get_connection()
    rows = conn.execute("SELECT placa FROM abonados_vip WHERE activo = 1;").fetchall()
    conn.close()
    return any(_normalizar_comparacion(r["placa"]) == norm for r in rows)


def listar_vip() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM abonados_vip ORDER BY id DESC;").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def agregar_vip(placa: str, titular: str, plan: str = "Mensual 24/7", actor: str = "admin") -> Dict[str, Any]:
    placa_clean = (placa or "").strip().upper()
    if not placa_clean or not titular.strip():
        raise ValueError("Placa y titular son requeridos")
    conn = get_connection()
    conn.execute(
        """
        INSERT INTO abonados_vip (placa, titular, plan, activo, created_at)
        VALUES (?, ?, ?, 1, ?)
        ON CONFLICT(placa) DO UPDATE SET titular=excluded.titular, plan=excluded.plan, activo=1;
        """,
        (placa_clean, titular.strip(), plan.strip(), datetime.now().isoformat()),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM abonados_vip WHERE placa = ?;", (placa_clean,)).fetchone()
    conn.close()
    registrar_auditoria(actor, "admin", "VIP_ADDED", f"Alta abonado VIP {placa_clean} ({titular.strip()})")
    return dict(row)


def eliminar_vip(placa: str, actor: str = "admin") -> bool:
    placa_clean = (placa or "").strip().upper()
    conn = get_connection()
    cur = conn.execute("DELETE FROM abonados_vip WHERE UPPER(placa) = ?;", (placa_clean,))
    conn.commit()
    conn.close()
    if cur.rowcount > 0:
        registrar_auditoria(actor, "admin", "VIP_REMOVED", f"Baja abonado VIP {placa_clean}")
        return True
    return False


def calcular_tarifa_flexible(minutos: float, is_vip: bool, tarifas: Optional[Dict[str, Any]] = None) -> float:
    if is_vip:
        return 0.0
    cfg = tarifas or obtener_tarifas()
    gracia = int(cfg.get("minutos_gracia", 5))
    if minutos <= gracia:
        return 0.0
    minima = float(cfg.get("tarifa_minima", 3.0))
    por_min = float(cfg.get("tarifa_minuto", 1.5))
    return round(max(minima, minutos * por_min), 2)


def abrir_turno(usuario: str, nombre: str, monto_inicial: float) -> Dict[str, Any]:
    if monto_inicial < 0:
        raise ValueError("El monto inicial debe ser >= 0")
    conn = get_connection()
    abierto = conn.execute(
        "SELECT * FROM turnos_caja WHERE usuario = ? AND estado = 'ABIERTO';", (usuario,)
    ).fetchone()
    if abierto:
        conn.close()
        raise ValueError("Ya existe un turno abierto para este operador")
    cur = conn.execute(
        """
        INSERT INTO turnos_caja (usuario, operador_nombre, monto_inicial, efectivo_esperado, estado, opened_at)
        VALUES (?, ?, ?, ?, 'ABIERTO', ?);
        """,
        (usuario, nombre, float(monto_inicial), float(monto_inicial), datetime.now().isoformat()),
    )
    turno_id = cur.lastrowid
    conn.commit()
    row = conn.execute("SELECT * FROM turnos_caja WHERE id = ?;", (turno_id,)).fetchone()
    conn.close()
    registrar_auditoria(usuario, "operador", "SHIFT_OPENED", f"Apertura turno #{turno_id} con {monto_inicial:.2f}")
    return dict(row)


def cerrar_turno(turno_id: int, efectivo_declarado: float, actor: str, role: str = "operador") -> Dict[str, Any]:
    if efectivo_declarado < 0:
        raise ValueError("El efectivo declarado es inválido")
    conn = get_connection()
    turno = conn.execute("SELECT * FROM turnos_caja WHERE id = ? AND estado = 'ABIERTO';", (turno_id,)).fetchone()
    if not turno:
        conn.close()
        raise ValueError("Turno abierto no encontrado")
    diff = round(float(efectivo_declarado) - float(turno["efectivo_esperado"]), 2)
    conn.execute(
        """
        UPDATE turnos_caja
        SET efectivo_declarado = ?, diferencia = ?, estado = 'CERRADO', closed_at = ?
        WHERE id = ?;
        """,
        (float(efectivo_declarado), diff, datetime.now().isoformat(), turno_id),
    )
    conn.commit()
    row = conn.execute("SELECT * FROM turnos_caja WHERE id = ?;", (turno_id,)).fetchone()
    conn.close()
    registrar_auditoria(actor, role, "SHIFT_CLOSED", f"Cierre turno #{turno_id}: dif {diff:.2f}")
    return dict(row)


def listar_turnos() -> List[Dict[str, Any]]:
    conn = get_connection()
    rows = conn.execute("SELECT * FROM turnos_caja ORDER BY id DESC LIMIT 30;").fetchall()
    conn.close()
    return [dict(r) for r in rows]


def registrar_salida_v2(
    identificador: str,
    por_qr: bool = False,
    metodo_pago: str = "Efectivo",
    actor: str = "operador",
    role: str = "operador",
    turno_id: Optional[int] = None,
) -> Dict[str, Any]:
    conn = get_connection()
    cursor = conn.cursor()

    if por_qr:
        row = cursor.execute(
            "SELECT * FROM registros WHERE UPPER(ticket_code) = UPPER(?) AND hora_salida IS NULL;",
            ((identificador or "").strip(),),
        ).fetchone()
    else:
        abiertos = cursor.execute("SELECT * FROM registros WHERE hora_salida IS NULL ORDER BY id DESC;").fetchall()
        norm = _normalizar_comparacion(identificador)
        row = None
        for r in abiertos:
            if _normalizar_comparacion(r["placa"]) == norm:
                row = r
                break
        if row is None and norm:
            for r in abiertos:
                cand = _normalizar_comparacion(r["placa"])
                if cand and _distancia_edicion(norm, cand) <= 1:
                    row = r
                    break

    if not row:
        conn.close()
        raise ValueError("Vehículo o ticket activo no encontrado")

    ahora = datetime.now()
    entrada = datetime.fromisoformat(row["hora_entrada"])
    duracion = max(1.0, round((ahora - entrada).total_seconds() / 60.0, 1))
    vip = es_placa_vip(row["placa"])
    tarifas = obtener_tarifas()
    costo = calcular_tarifa_flexible(duracion, vip, tarifas)
    ahora_iso = ahora.isoformat()

    cursor.execute(
        """
        UPDATE registros
        SET hora_salida = ?, duracion_minutos = ?, costo_total = ?, pagado = 1, metodo_pago = ?, es_vip = ?, turno_id = ?
        WHERE id = ?;
        """,
        (ahora_iso, duracion, costo, metodo_pago, 1 if vip else 0, turno_id, row["id"]),
    )
    if row["cajon_id"]:
        cursor.execute(
            "UPDATE cajones SET estado = 'libre', placa_actual = NULL, hora_ocupacion = NULL WHERE id = ?;",
            (row["cajon_id"],),
        )

    if turno_id is not None and costo > 0:
        if metodo_pago == "Efectivo":
            cursor.execute("UPDATE turnos_caja SET efectivo_esperado = efectivo_esperado + ? WHERE id = ?;", (costo, turno_id))
        elif metodo_pago == "QR":
            cursor.execute("UPDATE turnos_caja SET total_qr = total_qr + ? WHERE id = ?;", (costo, turno_id))
        else:
            cursor.execute("UPDATE turnos_caja SET total_tarjeta = total_tarjeta + ? WHERE id = ?;", (costo, turno_id))

    conn.commit()
    conn.close()
    registrar_auditoria(actor, role, "EXIT_SETTLED", f"Salida {row['placa']} ({row['ticket_code']}): {costo:.2f} [{metodo_pago}]")
    return {
        "registro_id": row["id"],
        "ticket_code": row["ticket_code"],
        "placa": row["placa"],
        "cajon_id": row["cajon_id"],
        "hora_entrada": row["hora_entrada"],
        "hora_salida": ahora_iso,
        "duracion_minutos": duracion,
        "costo": costo,
        "es_vip": vip,
        "metodo_pago": metodo_pago,
    }


def obtener_resumen_finanzas() -> Dict[str, Any]:
    conn = get_connection()
    rows = conn.execute("SELECT metodo_pago, COALESCE(SUM(costo_total), 0.0) AS total, COUNT(*) AS cnt FROM registros WHERE pagado = 1 GROUP BY metodo_pago;").fetchall()
    vip_cnt = conn.execute("SELECT COUNT(*) FROM abonados_vip WHERE activo = 1;").fetchone()[0]
    por_metodo = {r["metodo_pago"] or "Efectivo": round(float(r["total"]), 2) for r in rows}
    conn.close()
    return {
        "estadisticas": obtener_estadisticas(),
        "por_metodo": por_metodo,
        "vip_activos": vip_cnt,
        "turnos": listar_turnos(),
    }


def obtener_kiosko_publico() -> Dict[str, Any]:
    conn = get_connection()
    cajones = [dict(r) for r in conn.execute("SELECT id, nombre, estado FROM cajones ORDER BY id ASC;").fetchall()]
    alertas = [dict(r) for r in conn.execute("SELECT tipo, mensaje, timestamp FROM alertas_seguridad ORDER BY id DESC LIMIT 3;").fetchall()]
    conn.close()
    libres = sum(1 for c in cajones if c["estado"] == "libre")
    tarifas = obtener_tarifas()
    return {
        "libres": libres,
        "totales": len(cajones),
        "cajones": cajones,
        "tarifas": tarifas,
        "alertas": alertas,
    }
