<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0F172A,50:0369A1,100:06B6D4&height=200&section=header&text=SmartPark%20RealTime%20IoT&fontSize=44&fontColor=F8FAFC&desc=Control%20de%20Parqueo%20con%20RapidOCR%20PP-OCRv4%2C%20ESP32%2C%20Arduino%20Uno%20%2B%20WebSockets&descSize=16&descColor=CFFAFE" width="100%" />

# 🅿️ SmartPark RealTime IoT — Estacionamiento Inteligente en Tiempo Real

[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white&style=for-the-badge)](https://www.python.org/) [![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%2B%20WebSockets-009688?logo=fastapi&logoColor=white&style=for-the-badge)](https://fastapi.tiangolo.com/) [![RapidOCR](https://img.shields.io/badge/Visi%C3%B3n-RapidOCR%20PP--OCRv4%20%28ONNX%29-8B5CF6?style=for-the-badge)](https://github.com/RapidAI/RapidOCR) [![ESP32](https://img.shields.io/badge/IoT-ESP32%20%2B%20Arduino%20Uno-00979D?logo=arduino&logoColor=white&style=for-the-badge)](hardware/) [![SQLite](https://img.shields.io/badge/Database-SQLite%20WAL-003B57?logo=sqlite&logoColor=white&style=for-the-badge)](backend/database.py)

</div>

---

### 🌟 Resumen Ejecutivo & Problema que Resuelve

El control manual de estacionamientos sufre congestión en accesos, errores al transcribir matrículas y falta de visibilidad inmediata sobre disponibilidad de cajones o alertas ambientales.

**SmartPark RealTime IoT** integra **hardware físico no bloqueante (`ESP32` + `Arduino Uno`)**, **visión artificial (`RapidOCR PP-OCRv4` sobre ONNX)** y una **arquitectura reactiva (`FastAPI` + `WebSockets` + `SQLite WAL`)** capaz de detectar vehículos por ultrasonido, leer la placa vehicular desde una cámara IP móvil, emparejar variaciones de lectura mediante **distancia de Levenshtein (`<= 1` carácter)** al momento del cobro, accionar barreras 360° y monitorear riesgo de incendio (`MQ-2` + temperatura) en tiempo real.

---

## 🏛️ Arquitectura Distribuida Hardware-to-Cloud

```mermaid
flowchart TD
    subgraph Hardware["CAPA FÍSICA IOT"]
        A["Arduino Uno (HC-SR04 x2 + MQ-2 + LM35/NTC + Buzzer)"]
        B["ESP32 30p (HC-SR04 Entrada/Salida + Servos 360 Non-Blocking)"]
        C["Cámara IP Móvil (:8080/photo.jpg o /video)"]
    end

    subgraph Backend["SERVIDOR CENTRAL - FASTAPI (:8000)"]
        D["SerialReader Thread (9600 bps JSON)"]
        E["API REST + Debounce ESP32 (3.5s) + Proxy MJPEG"]
        F["PlateDetector (RapidOCR PP-OCRv4 ONNX + WinOCR)"]
        G["Database SQLite WAL (Levenshtein + Tarifas)"]
    end

    subgraph Frontend["PANEL DE CONTROL"]
        H["Dashboard Web Glassmorphism (WebSocket /ws)"]
    end

    A -->|USB Serial JSON| D
    B -->|HTTP POST JSON| E
    E -->|Orden Apertura/Cierre Timeout 2s| B
    C -->|Captura / Stream| F
    D -->|Telemetría Live| H
    E <--> F
    E <--> G
    E -->|Eventos en Vivo| H

    classDef hw fill:#311042,stroke:#EC4899,stroke-width:2px,color:#F1F5F9;
    classDef be fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#F1F5F9;
    classDef ui fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#F1F5F9;

    class A,B,C hw;
    class D,E,F,G be;
    class H ui;
```

---

## 🔀 Flujo de Acceso, Reconocimiento OCR y Cobro

```mermaid
sequenceDiagram
    autonumber
    actor Auto as Vehículo en Acceso
    participant ESP as ESP32 (Ultrasónico + Servo millis)
    participant API as FastAPI Backend (:8000)
    participant OCR as RapidOCR PP-OCRv4
    participant DB as SQLite WAL (Levenshtein)
    participant UI as Dashboard Web (/ws)

    Auto->>ESP: Distancia <= 2 cm detectada en Entrada/Salida
    ESP->>API: POST /api/vehiculo/llegada_entrada (HTTP timeout 2000ms)
    API->>API: Debounce anti-rebote (3.5 s)
    API->>OCR: Captura frame desde cámara IP y normaliza placa
    OCR-->>API: Placa + confianza (%) + evidencia JPG
    API->>DB: Registra ingreso en cajón libre o liquida salida (Levenshtein <= 1)
    DB-->>API: Tarifa por minuto y actualización de cajón
    API->>ESP: POST /api/barrera/entrada (Servo no bloqueante millis)
    API-->>UI: Broadcast WebSocket en vivo + tabla saneada anti-XSS
```

---

## 🛠️ Ingeniería y Mejoras Clave Implementadas

| Capa | Mejora / Característica Técnica | Archivo |
| :--- | :--- | :--- |
| **Firmware ESP32** | Máquina de estados no bloqueante con `millis()` (`ServoTask`), `http.setTimeout(2000)`, portal cautivo `NVS Preferences` con `escapeHtml()` y sin exponer `wifi_pass`. | [`hardware/esp32_parking/esp32_parking.ino`](hardware/esp32_parking/esp32_parking.ino) |
| **Firmware Arduino** | Lectura dual `HC-SR04`, soporte híbrido `LM35` / `NTC 10K` (Steinhart-Hart), umbral de humo `UMBRAL_HUMO_PELIGRO = 400` y comando `BUZZER:ON/OFF`. | [`hardware/arduino_parking/arduino_parking.ino`](hardware/arduino_parking/arduino_parking.ino) |
| **Backend & Seguridad** | Validación estricta de `barrera` y `accion` en `/api/barrera/manual` (HTTP `400`), CORS configurable (`CORS_ORIGINS`) y creación automática de `capturas/`. | [`backend/main.py`](backend/main.py) |
| **Base de Datos & OCR** | Modo `SQLite WAL`, tolerancia difusa Levenshtein `<= 1` carácter ante errores OCR y limpieza controlada para demos. | [`backend/database.py`](backend/database.py) · [`backend/plate_detector.py`](backend/plate_detector.py) |
| **Frontend sin XSS** | Escape HTML (`escapeHtml`), listeners delegados (`0` `onclick=` inline) y modo simulación completo sin hardware físico. | [`frontend/app.js`](frontend/app.js) |

---

## 📂 Estructura del Repositorio

```text
smartpark-realtime-iot/
├── main.py                                  # Lanzador raíz Uvicorn
├── backend/
│   ├── main.py                              # FastAPI, WebSockets y proxy MJPEG sin fugas
│   ├── database.py                          # SQLite WAL, tarifas y distancia de Levenshtein
│   ├── plate_detector.py                    # RapidOCR PP-OCRv4 (ONNX) + respaldo WinOCR
│   ├── serial_reader.py                     # Lector USB Serial automático Arduino
│   ├── config_manager.py                    # Persistencia en tiempo real
│   ├── data/config.example.json             # Plantilla limpia de IPs y tarifa
│   └── requirements.txt
├── frontend/                                # Dashboard Dark Glassmorphism (HTML/CSS/JS)
├── hardware/
│   ├── arduino_parking/arduino_parking.ino  # Firmware Arduino Uno
│   ├── esp32_parking/esp32_parking.ino      # Firmware ESP32 (servos 360 + AP setup)
│   └── CONEXIONES_*.md / MAPA_*.md          # 6 guías completas de cableado y protoboard
├── pruebas/
│   ├── generar_placas_demo.py               # Generador TrueType de placas sintéticas
│   ├── imagenes_placas/                     # 5 placas demo de alta nitidez
│   ├── simulador_esp32.py / simulador_arduino.py / test_camara_ip.py
└── tests/
    └── test_parking_core.py                 # Suite unittest (BD, Levenshtein y validación API)
```

---

## 🚀 Puesta en Marcha y Verificación

```bash
# 1. Instalar dependencias y copiar configuración base
pip install -r backend/requirements.txt
cp backend/data/config.example.json backend/data/config.json

# 2. Regenerar banco de placas demo y correr pruebas unitarias
python pruebas/generar_placas_demo.py
python -m unittest tests/test_parking_core.py -v

# 3. Iniciar servidor FastAPI (:8000)
cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

*Abre `http://localhost:8000`. Para probar sin maqueta física utiliza los botones de simulación del dashboard o ejecuta `python pruebas/simulador_esp32.py` y `python pruebas/simulador_arduino.py`.*
