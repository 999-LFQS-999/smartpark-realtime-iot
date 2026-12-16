<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:070B14,45:0F172A,80:064E3B,100:00E5FF&height=210&section=header&text=SmartPark%20Vision%20v2.0&fontSize=44&fontColor=F8FAFC&desc=Arquitectura%20H%C3%ADbrida%20IoT%20Edge%20%2B%20LPR%20%2B%20RBAC%20Dual-Mode&descSize=16&descColor=BAE6FD&animation=fadeIn" width="100%" alt="SmartPark Vision Header" />

<br />

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Render%20Online-00E5FF?logo=render&logoColor=black&style=for-the-badge)](https://smartpark-vision-showcase.onrender.com) [![Python](https://img.shields.io/badge/Backend-FastAPI%20%2B%20JWT%20RBAC-009688?logo=fastapi&logoColor=white&style=for-the-badge)](backend/main.py) [![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Router%20Lazy-61DAFB?logo=react&logoColor=black&style=for-the-badge)](web/src/App.jsx) [![Vision](https://img.shields.io/badge/Vision-RapidOCR%20PP--OCRv4%20%2B%20Levenshtein-8B5CF6?style=for-the-badge)](backend/plate_detector.py) [![IoT](https://img.shields.io/badge/Edge%20IoT-ESP32%20%2B%20Arduino%20Uno-00979D?logo=arduino&logoColor=white&style=for-the-badge)](hardware/esp32_parking/esp32_parking.ino) [![SQLite](https://img.shields.io/badge/Database-SQLite%20WAL%20%2B%20Turnos-003B57?logo=sqlite&logoColor=white&style=for-the-badge)](backend/database.py) [![Deploy](https://img.shields.io/badge/Deploy-Render%20%2B%20Docker-2496ED?logo=docker&logoColor=white&style=for-the-badge)](docker-compose.yml)

</div>

---

## 🎯 Resumen Ejecutivo

🌐 **Demo Interactiva en Vivo:** [https://smartpark-vision-showcase.onrender.com](https://smartpark-vision-showcase.onrender.com)

**SmartPark Vision v2.0** evoluciona a una arquitectura **Híbrida Edge + Centralizada** con enfoque **Dual-Mode**:

1. **Vitrina Interactiva (`VITE_APP_MODE=showcase` · Render.com Static Site):** Portada comercial (`/`), **Kiosko Público LED (`/kiosko`)** con disponibilidad y consulta de pases VIP por WhatsApp, vista técnica (`/arquitectura`) y acceso en **1 clic** a cada workspace operativo con simulador LPR, tickets QR y telemetría IoT sin hardware físico.
2. **Núcleo Completo de Producción (`VITE_APP_MODE=production` · FastAPI + Docker):** Servidores físicos ESP32/Arduino en las barreras junto a un backend centralizado con **JWT HS256**, **RBAC en servidor**, **tarifas flexibles (gracia/mínima/minuto)**, **abonados VIP**, **tickets QR de respaldo (`SP-...`)**, **arqueo de turnos** y **bitácora `audit_logs`**.

---

## 🏗️ Arquitectura Híbrida Edge + Centralizada

```mermaid
flowchart TD
    subgraph Edge["Capa Edge (Autonomia Fisica en Caseta)"]
        ESP["ESP32 Servos 360 millis + Portal Cautivo NVS"]
        ARD["Arduino Uno HC-SR04 + Humo MQ-2 + Temp LM35"]
    end

    subgraph Core["Nucleo Central FastAPI + SQLite WAL"]
        API["FastAPI + WebSockets + JWT RBAC (/api/v2/*)"]
        LPR["RapidOCR PP-OCRv4 + Levenshtein <= 1 + Tickets QR"]
        DB["SQLite WAL: cajones, registros, turnos_caja, abonados_vip, audit_logs"]
        API --> LPR --> DB
    end

    subgraph Web["Frontend Desacoplado (React.lazy)"]
        Kiosk["/kiosko Pantalla LED Publica + WhatsApp VIP"]
        WOp["/operador Caseta LPR, QR, Turnos y Barrera"]
        WAdm["/admin Sensores IoT, Tarifas, VIP y Audit Logs"]
        WFin["/finanzas Solo Lectura Arqueos y CSV"]
    end

    Edge -->|HTTP JSON + Serial 9600bps| API
    Web --> API

    classDef edge fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#F8FAFC;
    classDef core fill:#311042,stroke:#A855F7,stroke-width:2px,color:#F8FAFC;
    classDef web fill:#1E293B,stroke:#00E5FF,stroke-width:2px,color:#F8FAFC;

    class ESP,ARD edge;
    class API,LPR,DB core;
    class Kiosk,WOp,WAdm,WFin web;
```

```mermaid
sequenceDiagram
    autonumber
    actor Operador
    participant Cam as LPR / Simulador QR
    participant API as FastAPI RBAC (/api/v2)
    participant DB as SQLite WAL + Turnos
    participant Gate as ESP32 Barrera

    Operador->>API: POST /api/v2/shifts/open (Bearer JWT)
    Cam->>API: POST /api/v2/ingresos (placa 4021-XRT)
    API->>DB: Asigna Cajon libre + Genera SP-0001-XXXX
    API-->>Operador: Imprime Ticket QR 80mm
    Cam->>API: POST /api/v2/salidas/qr o placa (Levenshtein <= 1)
    API->>DB: Verifica Abonado VIP / Minutos gracia + Suma a turno activo
    API->>Gate: Orden apertura barrera salida
    API-->>Operador: Emite liquidacion y registra en audit_logs
```

---

## 🔐 Matriz RBAC de Ventanas Independientes

| Rol / Ruta | Acceso | Qué Puede Hacer | Qué Tiene Bloqueado |
| :--- | :--- | :--- | :--- |
| **`/kiosko`** | Público | Cupos libres LED, tarifario, alertas ambientales y WhatsApp VIP | Cero acceso administrativo ni operativo |
| **`admin` (`/admin`)** | Privado | Telemetría MQ-2/LM35, tarifas flexibles, alta/baja VIP, WhatsApp y `audit_logs` | Control total auditable |
| **`operador` (`/operador`)** | Privado | Turnos de caja, ingresos LPR, salidas por placa/QR, ticket `80mm` y barrera manual auditada | Sin edición de tarifas, VIP ni auditoría admin |
| **`finanzas` (`/finanzas`)** | Privado | Arqueos por turno, ingresos por Efectivo/QR/Tarjeta y exportación CSV | **Solo lectura** (sin control de barreras ni tarifas) |

---

## 🧪 Pruebas Verificadas

* `python tests/test_parking_core.py` — Asignación de cajones, parqueo lleno, Levenshtein OCR `<= 1`, edición y validación de barrera (**4/4 OK**).
* `python tests/test_v2_rbac_and_shifts.py` — Login JWT, bloqueos HTTP `401`/`403` entre roles, ciclo completo turno + ticket QR + salida VIP `Bs. 0.00` + barrera manual auditada (**3/3 OK**).
* `node --test web/tests/core.test.js` — RBAC frontend, distancia Levenshtein, reglas de tarifa flexible/gracia/VIP (**3/3 OK**).
* `npm --prefix web run lint` (`0` errores) y `npm --prefix web run build` con separación automática de chunks por rol.

---

## 🚀 Despliegue y Ejecución

### 1. Vitrina Interactiva en Render.com (`render.yaml`)
1. Conecta el repositorio en Render como **Blueprint** usando [`render.yaml`](render.yaml).
2. Render publicará la vitrina estática desde `web/` (`VITE_APP_MODE=showcase`) lista para probar el Kiosko LED y los 3 workspaces.

### 2. Producción Completa con Docker (`FastAPI + SPA + Persistencia`)
```bash
cp .env.example .env
docker compose up --build -d
```
* Sistema unificado en `http://localhost:8000` (API `/api/v2/*` + WebSockets `/ws` + Frontend compilado).
* Credenciales iniciales de desarrollo: `admin`, `operador`, `finanzas` / `SmartPark2026!` (rotar antes de instalar en sitio).
