# SmartPark RealTime IoT — Estacionamiento Inteligente en Tiempo Real

Sistema distribuido de estacionamiento inteligente con **reconocimiento automático de placas vehiculares (RapidOCR PP-OCRv4 ONNX)**, control físico de barreras 360° mediante **ESP32**, monitoreo ultrasónico de cajones y detección de humo/temperatura con **Arduino Uno**, persistencia **SQLite WAL** con emparejamiento difuso (Levenshtein), y panel web en tiempo real con **FastAPI + WebSockets**.

---

## Arquitectura del Sistema

```text
  [Cámara IP / Móvil] ──► [RapidOCR PP-OCRv4 (ONNX)] ──┐
                                                       ▼
  [ESP32 Barreras 360°] ◄══ HTTP JSON + Anti-Rebote ══► [FastAPI + WebSockets + SQLite WAL] ◄══ WebSocket /ws ══► [Dashboard Web Glassmorphism]
                                                       ▲
  [Arduino Uno (HC-SR04 x2 + MQ-2 + LM35/NTC)] ────────┘ Serial USB JSON (9600 bps)
```

## Características Técnicas

* **Visión Artificial & OCR Tolerante a Fallos:** Precarga **RapidOCR PP-OCRv4 (ONNX)** en hilo secundario (con respaldo Windows Media OCR en Windows) y aplica distancia de edición de **Levenshtein** (`<= 1` carácter) para reconciliar placas de entrada/salida y calcular cobros automáticamente.
* **Backend Reactivo (`backend/main.py`):** WebSockets bidireccionales (`/ws`), proxy MJPEG sin fugas de conexión (`/api/camara/stream`), debounce en eventos ESP32 (`3.5 s`), validación estricta de comandos de barrera y CORS configurable (`CORS_ORIGINS`).
* **Firmware ESP32 No Bloqueante (`hardware/esp32_parking/esp32_parking.ino`):** Servos 360° controlados por máquina de estados con `millis()`, timeouts HTTP (`2000 ms`), persistencia en flash **NVS (`Preferences`)** y portal cautivo seguro (escape HTML y sin exposición de contraseña Wi-Fi).
* **Firmware Arduino Uno (`hardware/arduino_parking/arduino_parking.ino`):** Doble ultrasónico `HC-SR04`, sensor de humo `MQ-2` calibrado (`UMBRAL_HUMO_PELIGRO = 400`), sensor térmico compatible LM35/NTC 10K y buzzer bidireccional (`BUZZER:ON`/`BUZZER:OFF`).
* **Modo Simulación Completo sin Hardware:** Simuladores independientes para ESP32, Arduino y generador de placas sintéticas de prueba.

---

## Estructura del Repositorio

```text
smartpark-realtime-iot/
├── main.py                              # Lanzador Uvicorn raíz
├── INICIAR_SISTEMA.bat / CREAR_ENTORNO.bat
├── backend/
│   ├── main.py                          # Servidor FastAPI, WebSockets y proxy de cámara
│   ├── database.py                      # SQLite WAL, tarifas y matching Levenshtein
│   ├── plate_detector.py                # RapidOCR PP-OCRv4 (ONNX) + normalización de placas
│   ├── serial_reader.py                 # Lector USB Serial automático para Arduino
│   ├── config_manager.py                # Persistencia dinámica en config.json
│   ├── requirements.txt
│   └── data/config.example.json         # Plantilla de configuración limpia
├── frontend/                            # Dashboard Dark Glassmorphism (HTML/CSS/JS sin XSS)
├── hardware/
│   ├── arduino_parking/arduino_parking.ino
│   ├── esp32_parking/esp32_parking.ino
│   ├── CONEXIONES_ARDUINO.md
│   ├── CONEXIONES_ESP32.md
│   ├── MAPA_GENERAL_PROTOBOARD.md
│   ├── GUIA_EXACTA_HOYO_POR_HOYO_PROTOBOARD.md
│   ├── ESQUEMA_MAQUETA_Y_FUNCIONAMIENTO.md
│   └── INSTRUCCIONES_TEST_HARDWARE.md
├── pruebas/
│   ├── generar_placas_demo.py           # Generador TrueType de placas sintéticas Bolivia
│   ├── imagenes_placas/                 # 5 placas de prueba de alta nitidez
│   ├── simulador_esp32.py
│   ├── simulador_arduino.py
│   └── test_camara_ip.py
└── tests/
    └── test_parking_core.py             # Pruebas unitarias de SQLite, OCR difuso y API
```

---

## Puesta en Marcha y Pruebas

### 1. Instalación y configuración
```bash
pip install -r backend/requirements.txt
cp backend/data/config.example.json backend/data/config.json
```

### 2. Pruebas automatizadas y placas demo
```bash
# Regenerar las 5 placas de prueba nítidas
python pruebas/generar_placas_demo.py

# Ejecutar suite de pruebas unitarias
python -m unittest tests/test_parking_core.py -v
```

### 3. Ejecutar servidor y simuladores (sin hardware físico)
```bash
cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
Abre `http://localhost:8000` en tu navegador. Puedes disparar eventos desde el Dashboard o con `python pruebas/simulador_esp32.py` y `python pruebas/simulador_arduino.py`.

### 4. Hardware Físico
1. Consulta [CONEXIONES_ARDUINO.md](hardware/CONEXIONES_ARDUINO.md), [CONEXIONES_ESP32.md](hardware/CONEXIONES_ESP32.md) y [MAPA_GENERAL_PROTOBOARD.md](hardware/MAPA_GENERAL_PROTOBOARD.md).
2. Carga `hardware/arduino_parking/arduino_parking.ino` al Arduino Uno y `hardware/esp32_parking/esp32_parking.ino` al ESP32.
3. Si el ESP32 inicia sin red o con **BOOT** presionado, crea el AP `ESP32_PARKING_SETUP` (`http://192.168.4.1`) para configurar Wi-Fi e IP del servidor.
