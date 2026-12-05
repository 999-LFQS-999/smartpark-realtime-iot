"""
=====================================================================
TEST RÁPIDO DE CÁMARA IP (IP WEBCAM / DROIDCAM)
=====================================================================
Prueba la conexión con la app de tu celular descargando una foto real
y mostrándote el tamaño y estado de respuesta.
"""

import io
import time
from pathlib import Path
import requests
from PIL import Image

OUTPUT_DIR = Path(__file__).resolve().parent / "capturas_test"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

def probar_camara(url: str):
    print(f"\n[TEST] Intentando conectar a: {url} ...")
    t0 = time.time()
    try:
        resp = requests.get(url, timeout=4.0)
        duracion = round(time.time() - t0, 3)
        if resp.status_code == 200:
            print(f"✅ ¡Éxito! Foto recibida en {duracion} segundos.")
            img = Image.open(io.BytesIO(resp.content))
            print(f"📐 Dimensiones de la imagen: {img.width}x{img.height} píxeles.")
            
            archivo = OUTPUT_DIR / "prueba_camara.jpg"
            img.save(archivo)
            print(f"💾 Guardada para verificación en: {archivo}")
            return True
        else:
            print(f"❌ Error HTTP {resp.status_code}: {resp.text[:100]}")
    except requests.exceptions.ConnectTimeout:
        print("❌ Error de Timeout: El celular no respondió a tiempo. Verifica que la app IP Webcam esté iniciada y que la laptop y el celular estén en la misma red Wi-Fi.")
    except Exception as e:
        print(f"❌ Error al conectar: {e}")
    return False

if __name__ == "__main__":
    print("="*50)
    print("📸 VERIFICADOR DE CÁMARA IP DEL CELULAR")
    print("="*50)
    url_input = input("Ingresa la URL del celular (ej: http://192.168.1.50:8080/photo.jpg): ").strip()
    if not url_input:
        url_input = "http://192.168.1.50:8080/photo.jpg"
    probar_camara(url_input)
