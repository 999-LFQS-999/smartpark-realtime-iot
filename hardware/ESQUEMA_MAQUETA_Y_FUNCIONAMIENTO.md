# 📐 Esquema de Funcionamiento y Guía de Maqueta Física

Este documento actualiza por completo el diagrama antiguo de funcionamiento para reflejar la **arquitectura real distribuida (Arduino + ESP32 + Celular IA + Laptop)** e incluye el plano de diseño para construir la maqueta de cartón con doble fondo.

---

## 1. 🔄 Aclaración Definitiva sobre tus Servomotores

> **Duda:** *"No sé si los servos eran de 180° o no, porque dieron vueltas completas de 360° continuamente una y otra vez..."*

* **RESPUESTA TÉCNICA:** **¡Tus servos SÍ son de 360 grados (rotación continua)!**
* **¿Por qué?** Un servo de 180° estándar tiene un tope mecánico interno (un plástico/diente físico) que le **impide físicamente** girar más de media vuelta.
* Como tus servos giraron vueltas completas continuas, son 100% servos de 360°.
* **¿Por qué funcionaron perfecto con el código de test?**
  Porque el código que te di usa el principio exacto de los servos 360:
  * `s.write(65);` ➔ Gira hacia adelante a velocidad controlada.
  * `delay(350);` ➔ Espera 350 milisegundos (el tiempo justo para levantar la barrera).
  * `s.write(90);` ➔ **FRENO TOTAL.** Se detiene quieto en el aire.
  * Para cerrar: `s.write(115); delay(350); s.write(90);` (gira en reversa y frena).

---

## 2. 🗺️ Comparativa: Diagrama Antiguo vs Arquitectura Actual

| Aspecto | Esquema Antiguo (Boceto inicial) | Arquitectura Real Implementada |
| :--- | :--- | :--- |
| **Control de Cajones** | ESP32 controlaba todo (saturaba pines y memoria) | **Arduino Uno por USB:** Monitorea los 2 cajones, cambia LEDs verde/rojo en milisegundos. |
| **Seguridad Ambiental** | No contemplada | **Arduino Uno:** Sensor de Humo (MQ-2) + Temp + Buzzer de Alarma sonora. |
| **Acceso y Barreras** | Mixto | **ESP32 por Wi-Fi:** 2 Ultrasónicos de entrada/salida y 2 Servos de barrera. |
| **Cámara** | 2 cámaras web cableadas | **1 Celular (IP Webcam):** Foto instantánea en alta resolución vía Wi-Fi. |
| **Cerebro / IA** | Script básico | **Laptop (FastAPI + WebSockets + SQLite):** Panel web futurista con cobro por minuto, fotos de evidencia y control manual. |

---

## 3. 🔄 Diagrama de Flujo del Sistema Completo

```mermaid
graph TD
    subgraph ENTORNO_FISICO [Maqueta Física de Cartón]
        AutoEntra[🚗 Auto se acerca a Entrada] --> US_Entrada[Sensor Ultrasónico Entrada]
        AutoSale[🚙 Auto se acerca a Salida] --> US_Salida[Sensor Ultrasónico Salida]
        Cajon1[🅿️ Cajón 1 Ocupado] --> US_C1[Ultrasónico C1 + LEDs V1/R1]
        Cajon2[🅿️ Cajón 2 Ocupado] --> US_C2[Ultrasónico C2 + LEDs V2/R2]
        Humo[🔥 Presencia de Humo] --> SensorMQ2[Sensor MQ-2 + Buzzer]
    end

    subgraph NODOS_BORDE [Microcontroladores en Caja Oculta]
        US_Entrada -->|D5 / TX2| ESP32[ESP32 NodeMCU]
        US_Salida -->|RX2 / D4| ESP32
        ServoEntrada[Servo Barrera Entrada] <--|D18 PWM| ESP32
        ServoSalida[Servo Barrera Salida] <--|D19 PWM| ESP32

        US_C1 -->|D2 / D3| Arduino[Arduino Uno]
        US_C2 -->|D6 / D7| Arduino
        SensorMQ2 -->|A0 / D11| Arduino
    end

    subgraph CEREBRO_CENTRAL [Laptop & Servidor Local]
        ESP32 -->|Wi-Fi HTTP POST /llegada| Servidor[Servidor FastAPI :8000]
        Arduino -->|Cable USB Serial JSON| Servidor
        Celular[📱 Celular IP Webcam] -->|HTTP Snapshot /photo.jpg| Servidor

        Servidor --> IA[Reconocimiento OCR Placa]
        Servidor --> BD[(Base de Datos SQLite)]
        Servidor --> Web[Dashboard WebSockets en Tiempo Real]
    end

    Servidor -->|Orden Wi-Fi Abrir/Cerrar| ESP32
```

---

## 4. 📦 Diseño y Fachada para Construir la Maqueta en Cartón

Para que tu maqueta se vea como un proyecto de ingeniería profesional y no se vean cables desordenados, la clave es el **Falso Piso (Caja Inferior Oculta)**:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        NIVEL SUPERIOR (FACHADA VISIBLE)                │
│                                                                        │
│   [CARRIL ENTRADA]                                [CARRIL SALIDA]      │
│     ┌─────────┐                                      ┌─────────┐       │
│     │ Talanq. │◄── Servo 1                            │ Talanq. │◄──S2  │
│     │ Entrada │                                      │ Salida  │       │
│     └─────────┘                                      └─────────┘       │
│      (Sensor Entrada)                                 (Sensor Salida)  │
│                                                                        │
│          ┌──────────────────────┐  ┌──────────────────────┐            │
│          │     CAJÓN 1 (A)      │  │     CAJÓN 2 (B)      │            │
│          │                      │  │                      │            │
│          │  [LED V1]  [LED R1]  │  │  [LED V2]  [LED R2]  │            │
│          │                      │  │                      │            │
│          │   [Sensor US C1]     │  │   [Sensor US C2]     │            │
│          └──────────────────────┘  └──────────────────────┘            │
│                                                                        │
│                    [Sensor Humo MQ-2 + Buzzer]                         │
└────────────────────────────────────────────────────────────────────────┘
══════════════════════════════════════════════════════════════════════════
┌────────────────────────────────────────────────────────────────────────┐
│                NIVEL INFERIOR (CAJÓN SUBTERRÁNEO DE 6 CM)              │
│                                                                        │
│   [ Protoboard Arduino ]                 [ Protoboard ESP32 ]          │
│   • Arduino Uno USB                      • ESP32 USB-C                 │
│   • Cable USB a Laptop                   • Entrada Cargador Tecno 5V   │
│                                                                        │
│   (Todos los cables bajan por pequeños orificios discretos del cartón) │
└────────────────────────────────────────────────────────────────────────┘
```

### ✂️ Consejos de Construcción con Cartón:
1. **La Base Elevada:**
   * Haz una caja rectangular de cartón de unos **40 cm de ancho × 30 cm de fondo y 6 cm de alto**.
   * La tapa superior será la pista de estacionamiento.
2. **Pasacables:**
   * Haz un pequeño agujerito con un lápiz debajo de cada servomotor y debajo de cada sensor ultrasónico para que los cables caigan directos a la caja inferior.
3. **Postes de las Barreras:**
   * Enrolla un pedazo de cartón formando un pilar cuadrado o caseta de cobro de 5 cm de alto.
   * Pega el servo con silicona caliente adentro del pilar, dejando salir el rotor por un costado.
   * La barra de la talanquera puede ser un sorbete (pajilla) o un palito de brocheta pintado con franjas rojas y blancas.
4. **Cámara del Celular:**
   * Coloca tu celular en un soporte (o cajita de cartón inclinada) apuntando hacia el carril de entrada donde se detendrá el coche para leer la patente.
