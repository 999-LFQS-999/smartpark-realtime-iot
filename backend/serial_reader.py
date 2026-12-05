import json
import time
import threading
from typing import Callable, Optional
import serial
import serial.tools.list_ports
from config_manager import config_mgr
import database


class ArduinoSerialReader:
    def __init__(self, websocket_broadcast_callback: Optional[Callable] = None):
        self.broadcast_callback = websocket_broadcast_callback
        self.serial_conn: Optional[serial.Serial] = None
        self.running = False
        self.thread: Optional[threading.Thread] = None
        self._last_db_c1: Optional[int] = None
        self._last_db_c2: Optional[int] = None
        self._last_db_write_ts: float = 0.0
        self.ultimo_estado = {
            "conectado": False,
            "puerto": "",
            "c1": 0,
            "c2": 0,
            "humo": 0,
            "temp": 24.0,
            "alarma": 0
        }

    def listar_puertos(self) -> list:
        puertos = serial.tools.list_ports.comports()
        return [{"device": p.device, "description": p.description} for p in puertos]

    def iniciar(self):
        if not self.running:
            self.running = True
            self.thread = threading.Thread(target=self._loop_lectura, daemon=True)
            self.thread.start()

    def detener(self):
        self.running = False
        if self.serial_conn and self.serial_conn.is_open:
            try:
                self.serial_conn.close()
            except Exception:
                pass

    def enviar_comando(self, comando: str) -> bool:
        if self.serial_conn and self.serial_conn.is_open:
            try:
                self.serial_conn.write(f"{comando}\n".encode('utf-8'))
                return True
            except Exception as e:
                print(f"[ARDUINO SERIAL] Error enviando comando: {e}")
        return False

    def _loop_lectura(self):
        while self.running:
            cfg = config_mgr.load()
            puerto = cfg.get("arduino_port", "COM8")
            baud = cfg.get("arduino_baud", 9600)

            # Si cambió el puerto o velocidad en caliente, reiniciar conexión
            if self.serial_conn and (self.serial_conn.port != puerto or self.serial_conn.baudrate != baud):
                try:
                    self.serial_conn.close()
                except Exception:
                    pass
                self.serial_conn = None

            if not self.serial_conn or not self.serial_conn.is_open:
                try:
                    self.serial_conn = serial.Serial(puerto, baud, timeout=1.0)
                    time.sleep(1.8)  # Esperar reseteo automático del Arduino
                    print(f"[ARDUINO SERIAL] Conectado exitosamente en {puerto} a {baud} baudios.")
                    self.ultimo_estado["conectado"] = True
                    self.ultimo_estado["puerto"] = puerto
                    if self.broadcast_callback:
                        self.broadcast_callback({
                            "tipo": "telemetria_arduino",
                            "datos": self.ultimo_estado
                        })
                except Exception:
                    self.ultimo_estado["conectado"] = False
                    self.ultimo_estado["puerto"] = puerto
                    if self.broadcast_callback:
                        self.broadcast_callback({
                            "tipo": "telemetria_arduino",
                            "datos": self.ultimo_estado
                        })
                    time.sleep(2.5)
                    continue

            try:
                linea = self.serial_conn.readline().decode('utf-8', errors='ignore').strip()
                if not linea:
                    continue

                if linea.startswith("{") and linea.endswith("}"):
                    datos = json.loads(linea)
                    c1 = int(datos.get("c1", 0))
                    c2 = int(datos.get("c2", 0))
                    d1 = float(datos.get("d1", 999.0))
                    d2 = float(datos.get("d2", 999.0))
                    humo = int(datos.get("humo", 0))
                    temp = float(datos.get("temp", 24.0))
                    alarma = int(datos.get("alarma", 0))

                    # Persistir en SQLite cuando cambia estado o cada 2s para no saturar disco
                    ahora_ts = time.monotonic()
                    cambio_estado = (c1 != self._last_db_c1) or (c2 != self._last_db_c2)
                    if cambio_estado or (ahora_ts - self._last_db_write_ts >= 2.0):
                        database.actualizar_cajon_arduino(1, c1 == 1, d1)
                        database.actualizar_cajon_arduino(2, c2 == 1, d2)
                        self._last_db_c1 = c1
                        self._last_db_c2 = c2
                        self._last_db_write_ts = ahora_ts

                    if alarma == 1 and self.ultimo_estado.get("alarma", 0) == 0:
                        database.guardar_alerta("humo", humo, f"¡Alerta de humo detectada! Nivel: {humo}")

                    self.ultimo_estado.update({
                        "conectado": True,
                        "puerto": puerto,
                        "c1": c1,
                        "c2": c2,
                        "d1": d1,
                        "d2": d2,
                        "humo": humo,
                        "temp": temp,
                        "alarma": alarma
                    })

                    # Notificar al frontend vía WebSocket si hay callback
                    if self.broadcast_callback:
                        self.broadcast_callback({
                            "tipo": "telemetria_arduino",
                            "datos": self.ultimo_estado
                        })

            except serial.SerialException as se:
                print(f"[ARDUINO SERIAL] Conexión perdida: {se}")
                self.ultimo_estado["conectado"] = False
                if self.serial_conn:
                    try:
                        self.serial_conn.close()
                    except Exception:
                        pass
                self.serial_conn = None
                time.sleep(2.0)
            except Exception:
                pass


arduino_listener = ArduinoSerialReader()
