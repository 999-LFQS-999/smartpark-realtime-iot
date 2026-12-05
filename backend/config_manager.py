import json
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
CONFIG_FILE = DATA_DIR / "config.json"

DEFAULT_CONFIG = {
    "camera_url": "http://192.168.1.50:8080/photo.jpg",
    "esp32_ip": "192.168.1.120",
    "esp32_port": 80,
    "arduino_port": "COM3",
    "arduino_baud": 9600,
    "tarifa_minuto": 0.50,
    "simulacion_activa": False,
    "tiempo_barrera_segundos": 4
}

class ConfigManager:
    def __init__(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        (DATA_DIR / "capturas").mkdir(parents=True, exist_ok=True)
        if not CONFIG_FILE.exists():
            self.save(DEFAULT_CONFIG)

    def load(self) -> dict:
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                # Asegurar claves por defecto
                for k, v in DEFAULT_CONFIG.items():
                    if k not in data:
                        data[k] = v
                return data
        except Exception:
            return DEFAULT_CONFIG.copy()

    def save(self, config_data: dict) -> dict:
        current = self.load()
        current.update(config_data)
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(current, f, indent=4, ensure_ascii=False)
        return current

config_mgr = ConfigManager()
