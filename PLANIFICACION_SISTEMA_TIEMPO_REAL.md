# 🅿️ PLANIFICACIÓN DE UN SISTEMA DE TIEMPO REAL (STR)
## Sistema Distribuido de Control de Acceso, Monitoreo de Parqueo y Seguridad Ambiental con Reconocimiento de Placas por Visión Artificial
### Maqueta Física: ESP32 NodeMCU, Arduino Uno SMD, Servomotores 360°, Sensores Ultrasónicos HC-SR04, MQ-2, LM35, Cámaras IP Móviles y Servidor Central Asíncrono (FastAPI + WebSockets + SQLite)

---

**Asignatura:** Sistemas de Tiempo Real  
**Fecha:** Octubre de 2026  
**Documento Definitivo de Planificación de Ingeniería y Modelado Formal**  
**Versión:** 3.0 (Definitiva - Adaptada a Hardware Físico Real y Arquitectura Distribuida)

---

## 📑 ÍNDICE GENERAL

1. [Objetivo y Alcance del Proyecto](#1-objetivo-y-alcance-del-proyecto)
   - 1.1 Objetivo General
   - 1.2 Alcance del Prototipo Físico y Delimitación
   - 1.3 Elementos Fuera del Alcance
2. [Decisiones de Diseño y Arquitectura Distribución de Responsabilidades](#2-decisiones-de-diseño-y-arquitectura-distribución-de-responsabilidades)
   - 2.1 Clasificación de Tiempos Reales (Hard, Soft y Firm RT)
   - 2.2 Segmentación Jerárquica de 3 Capas
   - 2.3 Matriz Comparativa de Cambios y Mejoras respecto al Modelo Base
3. [Arquitectura de Hardware, Interconexión y Mapa de Pines](#3-arquitectura-de-hardware-interconexión-y-mapa-de-pines)
   - 3.1 Módulo ESP32 NodeMCU (30 Pines CP2102 USB-C)
   - 3.2 Módulo Arduino Uno R3 (SMD)
   - 3.3 Conexión y Mapa de Protoboard (400 Puntos)
   - 3.4 Consideraciones Eléctricas Críticas (Tierra Común y Divisores de Voltaje)
4. [Componentes, Sensores, Actuadores y Parámetros Base](#4-componentes-sensores-actuadores-y-parámetros-base)
   - 4.1 Inventario de Hardware
   - 4.2 Parámetros Operativos de Dispositivos y Actuadores
   - 4.3 Calibración Temporal y Cinemática de Servomotores de 360°
   - 4.4 Parámetros Temporales y Constantes del Sistema
5. [Flujos de Operación y Máquinas de Estados Finitos (FSM)](#5-flujos-de-operación-y-máquinas-de-estados-finitos-fsm)
   - 5.1 Ciclo Continuo de Cajones y Telemetría Ambiental (Arduino Uno)
   - 5.2 Flujo Transaccional de Ingreso Vehicular
   - 5.3 Flujo Transaccional de Salida y Cobro Automatizado / Simulado QR
   - 5.4 Protocolo de Alarma de Humo / Gas y Evacuación de Emergencia
   - 5.5 Apertura Manual y Modos de Degeneración Failsafe
6. [Planificación Formal del Sistema de Tiempo Real (RTS Scheduling)](#6-planificación-formal-del-sistema-de-tiempo-real-rts-scheduling)
   - 6.1 Definición Rigurosa de Parámetros: $N, P_i, C_i, D_i, R_i, Pr_i, S_i$
   - 6.2 Conjunto de Tareas del ESP32 (Hard Real-Time - Control de Acceso)
   - 6.3 Conjunto de Tareas del Arduino Uno (Hard Real-Time - Cajones y Seguridad)
   - 6.4 Conjunto de Tareas del Servidor Central Laptop (Soft Real-Time)
7. [Análisis Matemático de Planificabilidad y Tiempos de Respuesta](#7-análisis-matemático-de-planificabilidad-y-tiempos-de-respuesta)
   - 7.1 Evaluación de Carga de CPU (Liu & Layland Bound) para ESP32 y Arduino Uno
   - 7.2 Cálculo Exacto del Tiempo de Respuesta en Peor Caso (WCRT - Joseph & Pandya)
   - 7.3 Tabla Maestra de Holguras ($Slack_i$) y Garantías Temporales
   - 7.4 Distribución Estratégica de Desfases ($S_i$) y Eliminación de Crosstalk Acústico
8. [Tiempos de Respuesta Extremo a Extremo (End-to-End Latency)](#8-tiempos-de-respuesta-extremo-a-extremo-end-to-end-latency)
   - 8.1 Cadena Crítica de Ingreso: Sensor $\rightarrow$ Cámara $\rightarrow$ OCR $\rightarrow$ DB $\rightarrow$ Barrera
   - 8.2 Cadena Crítica de Salida y Liquidación
   - 8.3 Latencia Crítica de Alarma Ambiental y Despeje
9. [Protocolos de Comunicación, Tramas y Modelo de Datos](#9-protocolos-de-comunicación-tramas-y-modelo-de-datos)
   - 9.1 Protocolo REST JSON (ESP32 $\leftrightarrow$ Servidor Laptop)
   - 9.2 Protocolo Serial Asíncrono 9600 Baud (Arduino Uno $\rightarrow$ Servidor)
   - 9.3 Protocolo WebSockets Full-Duplex (Servidor $\leftrightarrow$ Frontend Dashboard)
   - 9.4 Esquema de Base de Datos Relacional SQLite (Modelo ACID)
10. [Manejo de Situaciones Excepcionales y Tolerancia a Fallos](#10-manejo-de-situaciones-excepcionales-y-tolerancia-a-fallos)
11. [Recomendaciones de Montaje Físico y Buenas Prácticas Eléctricas](#11-recomendaciones-de-montaje-físico-y-buenas-prácticas-eléctricas)
12. [Plan de Pruebas y Validación Experimental de Plazos](#12-plan-de-pruebas-y-validación-experimental-de-plazos)

---

## 1. OBJETIVO Y ALCANCE DEL PROYECTO

### 1.1 Objetivo General
Diseñar, modelar formalmente e implementar la planificación temporal determinista de un **Sistema de Tiempo Real (STR) Distribuido** aplicado a una maqueta física de estacionamiento inteligente ("SmartPark RealTime IoT"). El sistema integra detección perimetral, reconocimiento automático de matrículas vehiculares (ALPR/OCR) de ultra-baja latencia, cobro automatizado, monitoreo continuo de disponibilidad de cajones en tiempo real mediante telemetría acústica, y seguridad preventiva contra incendios con sensores de gases y temperatura.

### 1.2 Alcance del Prototipo Físico y Delimitación
El prototipo físico funcional y su gemelo digital se delimitan en los siguientes nodos de procesamiento interconectados:

1. **Nodo Periférico de Control de Acceso (ESP32 NodeMCU 30 Pines):**
   - 2 barreras vehiculares automatizadas mediante servomotores de rotación continua de 360° (SG90 modificados/calibrados).
   - 2 sensores ultrasónicos HC-SR04 dedicados al control de presencia perimetral vehicular (Entrada y Salida).
   - 1 pulsador físico de configuración de red (GPIO 0 / BOOT) con soporte de portal cautivo Wi-Fi autónomo.
   - Servidor HTTP embebido y cliente REST para emisión de solicitudes asíncronas hacia la laptop.

2. **Nodo de Monitoreo de Cajones y Seguridad Ambiental (Arduino Uno R3 SMD):**
   - 2 cajones de parqueo físicos instrumentados individualmente con sensores ultrasónicos HC-SR04.
   - Indicadores ópticos locales por cajón: 2 LEDs verdes (Libre) y 2 LEDs rojos (Ocupado), con resistencias limitadoras de $5.1\text{ k}\Omega$.
   - 1 sensor de humo y gases combustibles MQ-2 para prevención y detección temprana de incendios en cabina.
   - 1 sensor de temperatura ambiente (LM35 lineal de precisión o Termistor NTC de 10k calibrado con algoritmo Steinhart-Hart).
   - 1 actuador acústico (Buzzer activo de 5V) para alertas inmediatas ante umbrales críticos de gas o comandos remotos.
   - Enlace serie determinista USB a 9600 baudios con telemetría JSON cada 300 ms.

3. **Nodo Central de Servidor, Visión Artificial y Gestión (Laptop Central):**
   - Servidor asíncrono implementado en **FastAPI (Python 3.10+)** con gestión de concurrencia mediante `asyncio`.
   - Motor de Visión Artificial para reconocimiento de placas vehiculares: OCR nativo acelerado por hardware (*Windows Media OCR / winocr*) con parsing heurístico especializado en placas estándar de Bolivia (formatos `1234-ABC`, `529-TBD`, etc.) y tiempo de inferencia instantáneo subsegundo (80 ms a 250 ms).
   - Enlace con cámaras IP móviles (celulares mediante cliente HTTP/MJPEG proxy).
   - Base de datos relacional local en **SQLite 3** transaccional con soporte ACID.
   - Interfaz de usuario (HMI / Dashboard) web en tiempo real con diseño Glassmorphism, conectada bidireccionalmente vía **WebSockets**.
   - Gestión dinámica de configuración de IPs en caliente sin necesidad de recompilación de firmwares.

### 1.3 Elementos Fuera del Alcance
- Integración con pasarelas de pago bancarias reales (se utiliza un módulo de liquidación automática con simulación de QR dinámico y tarifa por minuto).
- Entrenamiento de redes neuronales desde cero (se emplea la inferencia del motor OCR de alta optimización de Windows con procesamiento morfométrico en OpenCV/PIL).
- Barreras de peaje de alta inercia industrial (se emplean maquetas con micro-servomotores SG90 de 360° con calibración por pulsos de tiempo).

---

## 2. DECISIONES DE DISEÑO Y ARQUITECTURA DISTRIBUCIÓN DE RESPONSABILIDADES

### 2.1 Clasificación de Tiempos Reales (Hard, Soft y Firm RT)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                    CLASIFICACIÓN DE TIEMPOS REALES (STR)                    │
└──────────────────────────────────────────────────────────────────────────────┘
         │
         ├───► HARD REAL-TIME (Tiempo Real Duro)
         │     • Servomotores de barrera (apertura/cierre sin colisión mecánica)
         │     • Detección perimetral HC-SR04 de entrada/salida (ESP32)
         │     • Disparo de Buzzer y lectura de Humo MQ-2 (Arduino Uno)
         │     • Detección de presencia en cajón con actualización de LEDs (Arduino)
         │     └─► Consecuencia de falla: Colisión vehicular, falso atrapamiento,
         │         accidente físico en barrera o retardo crítico ante conato de fuego.
         │
         ├───► SOFT REAL-TIME (Tiempo Real Blando)
         │     • Inferencia del modelo OCR / Reconocimiento de placa en Laptop
         │     • Transmisión y renderizado de telemetría vía WebSockets al Dashboard
         │     • Registro de auditoría y almacenamiento de imágenes en disco
         │     └─► Consecuencia de falla: Retardo perceptible de 0.2s a 0.5s en la
         │         pantalla, sin degradación catastrófica ni riesgo físico.
         │
         └───► FIRM REAL-TIME (Tiempo Real Firme)
               • Transmisión periódica de telemetría Serial (Arduino 300 ms)
               • Fotograma instantáneo de cámara IP del celular
               └─► Consecuencia de falla: Si un fotograma o frame serial llega tarde,
                   carece de valor y se descarta; el siguiente ciclo refresca el estado.
```

### 2.2 Segmentación Jerárquica de 3 Capas

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      CAPA 3: GESTIÓN, IA Y SUPERVISIÓN                      │
│            Laptop Central (FastAPI + WebSockets + WinOCR + SQLite)          │
│         [Tiempo Real Blando / Firm: Inferencia subsegundo 80-250 ms]        │
└──────────────────────▲───────────────────────────────▲──────────────────────┘
                       │ WiFi (HTTP REST / JSON)       │ USB Serial (9600 Baud)
                       │ Bidireccional                 │ JSON continuo 300 ms
┌──────────────────────▼──────────────────────┐ ┌──────▼───────────────────────┐
│     CAPA 1: ACCESO PERIMETRAL FÍSICO        │ │ CAPA 2: CAJONES Y SEGURIDAD │
│             ESP32 NodeMCU                   │ │         Arduino Uno R3      │
│      [Tiempo Real Duro: 2 x HC-SR04,        │ │  [Tiempo Real Duro: 2 Cajones,│
│       2 x Servos 360°, Portal Web NVS]      │ │   4 LEDs, MQ-2, Temp, Buzzer]│
└─────────────────────────────────────────────┘ └─────────────────────────────┘
```

1. **El ESP32 no procesa imágenes ni cálculos de cobro:** El microcontrolador se enfoca exclusivamente en la captura de pulsos ultrasónicos (con timeout estricto de 25 ms), máquina de estados de barreras continuas y despacho de eventos HTTP.
2. **El Arduino Uno opera como módulo de seguridad industrial:** Muestrea los cajones de forma intercalada (separación de 20 ms para extinguir ecos acústicos residuales), lee los transductores analógicos de gas y temperatura, comanda los LEDs locales y gobierna el buzzer ante fuego con latencia local casi nula ($< 1\text{ ms}$).
3. **La Laptop actúa como orquestador inteligente:** Centraliza la lógica de negocio, liquidación de minutos, base de datos ACID y procesamiento OCR. A diferencia del planteamiento teórico clásico donde los modelos pesados demoran 15 segundos, en este sistema se implementa un motor OCR nativo de Windows acoplado a FastAPI que realiza la captura, preprocesamiento y extracción en **80 a 250 ms**, brindando una sensación operativa instantánea y profesional.

### 2.3 Matriz Comparativa de Cambios y Mejoras respecto al Modelo Base

| Elemento / Característica | Modelo Académico Base (Teórico) | Arquitectura Implementada "SmartPark RealTime" | Justificación Técnica de Ingeniería |
| :--- | :--- | :--- | :--- |
| **Controlador Microelectrónico** | 1 solo ESP32 sobrecargado con 14 tareas. | **Arquitectura Híbrida Distribuida:** ESP32 + Arduino Uno R3. | Desacopla el control perimetral crítico de la telemetría de cajones y seguridad de gases. Evita saturación de pines e interferencia en buses. |
| **Monitoreo de Humo y Gas** | Descartado / Fuera de alcance. | **Integrado en Arduino Uno** (MQ-2 analógico + Alarma local por hardware en Pin D11). | Cumplimiento de normas de seguridad de recintos cerrados contra incendios vehiculares. |
| **Monitoreo Térmico** | Descartado / Fuera de alcance. | **Integrado en Arduino Uno** (Sensor de temperatura analógico con curva Steinhart-Hart). | Detección precoz de sobrecalentamiento en el área de estacionamiento. |
| **Barreras Vehiculares** | Servos estándar 0°-90° teóricos. | **Servomotores de Rotación Continua 360°** con calibración cinemática por milisegundos y freno. | Mayor torque mecánico y posibilidad de maniobra continua bidireccional; parada electrónica en 90 unidades de pulso. |
| **Cajones de Parqueo** | 4 cajones virtuales solo con LED verde. | **2 Cajones Instrumentados Completos** con doble señalización LED (Verde = Libre, Rojo = Ocupado) y lógica de histeresis. | Permite validar físicamente la transición de estado libre/ocupado con discriminación luminosa real. |
| **Tiempo de Inferencia IA / OCR** | 10 a 15 segundos (cuello de botella extremo). | **Subsegundo (80 ms a 250 ms)** con Windows Media OCR nativo optimizado y expresiones regulares para Bolivia. | Elimina la espera inaceptable para un sistema vehicular en marcha y garantiza fluidez en el control perimetral. |
| **Protocolo de Enlace Periférico** | UDP crudo sin confirmación. | **HTTP REST estructurado con JSON + Serial USB a 9600 Baud + WebSockets.** | Confiabilidad en capa de aplicación, tolerancia a pérdida de tramas y telemetría reactiva en pantalla. |
| **Configuración de Red** | Direcciones IP fijas cableadas en código. | **Configurador Dinámico de IPs:** Portal cautivo AP (`ESP32_PARKING_SETUP`), Monitor Serie interactivo y panel Web en caliente. | Adaptabilidad inmediata a cualquier router o punto de acceso celular sin necesidad de recompilar firmwares. |

---

## 3. ARQUITECTURA DE HARDWARE, INTERCONEXIÓN Y MAPA DE PINES

### 3.1 Módulo ESP32 NodeMCU (30 Pines CP2102 USB-C)
El módulo ESP32 se encarga del acceso vehicular. Todos los pines críticos de control se ubicaron en el lateral derecho de la placa para optimizar las rutas de conexión:

| Función del Sistema | Pin Físico (GPIO) | Etiqueta Serigrafiada | Tipo de Señal | Nivel de Voltaje | Detalle de Conexión / Acondicionamiento |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sensor Entrada - Trigger** | GPIO 5 | `D5` | Salida Digital | 3.3V | Conexión directa a pin Trig de HC-SR04 de Entrada. |
| **Sensor Entrada - Echo** | GPIO 17 | `TX2` | Entrada Digital | 3.3V (Protegido) | **Pasa por divisor de voltaje resistivo ($5.1\text{ k}\Omega / 5.1\text{ k}\Omega$)** para reducir los 5V del Echo a 2.5V seguros. |
| **Sensor Salida - Trigger** | GPIO 16 | `RX2` | Salida Digital | 3.3V | Conexión directa a pin Trig de HC-SR04 de Salida. |
| **Sensor Salida - Echo** | GPIO 4 | `D4` | Entrada Digital | 3.3V (Protegido) | **Pasa por divisor de voltaje resistivo ($5.1\text{ k}\Omega / 5.1\text{ k}\Omega$)** para proteger el pin. |
| **Servo Barrera Entrada** | GPIO 18 | `D18` | Salida PWM | Señal 3.3V | Cable naranja/amarillo de señal de control. Alimentación tomada de fuente externa 5V. |
| **Servo Barrera Salida** | GPIO 19 | `D19` | Salida PWM | Señal 3.3V | Cable naranja/amarillo de señal de control. Alimentación de fuente externa 5V. |
| **LED Estado / Enlace** | GPIO 2 | `D2` | Salida Digital | 3.3V | LED azul montado en placa (parpadeo en AP, fijo en Wi-Fi conectado). |
| **Pulsador Setup Wi-Fi** | GPIO 0 | `BOOT` | Entrada Digital | Pull-Up int. | Pulsador integrado para forzar entrada al portal web o serial. |
| **Alimentación ESP32** | Vin | `VIN` | Entrada Potencia | 5V DC | Alimentado desde riel común de 5V o cable USB-C. |
| **Referencia Común** | GND | `GND` | Referencia | 0V | **Unido al riel negativo común de todo el circuito.** |

### 3.2 Módulo Arduino Uno R3 (SMD)
El Arduino Uno monitorea las plazas físicas y los riesgos del entorno, comunicándose con la laptop mediante USB:

| Función del Sistema | Pin en Arduino Uno | Tipo de Señal | Nivel Eléctrico | Detalle del Circuito Asociado |
| :--- | :--- | :--- | :--- | :--- |
| **Ultrasónico Cajón 1 - Trig** | Pin Digital 2 | Salida Digital | 5V TTL | Conexión directa al pin Trig de HC-SR04 Cajón 1. |
| **Ultrasónico Cajón 1 - Echo** | Pin Digital 3 | Entrada Digital | 5V TTL | Conexión directa (Arduino Uno es tolerante a 5V nativos). |
| **LED Verde Cajón 1 (Libre)** | Pin Digital 4 | Salida Digital | 5V TTL | Resistencia en serie de $5.1\text{ k}\Omega$ hacia el ánodo. |
| **LED Rojo Cajón 1 (Ocupado)**| Pin Digital 5 | Salida Digital | 5V TTL | Resistencia en serie de $5.1\text{ k}\Omega$ hacia el ánodo. |
| **Ultrasónico Cajón 2 - Trig** | Pin Digital 6 | Salida Digital | 5V TTL | Conexión directa al pin Trig de HC-SR04 Cajón 2. |
| **Ultrasónico Cajón 2 - Echo** | Pin Digital 7 | Entrada Digital | 5V TTL | Conexión directa a Echo de HC-SR04 Cajón 2. |
| **LED Verde Cajón 2 (Libre)** | Pin Digital 8 | Salida Digital | 5V TTL | Resistencia en serie de $5.1\text{ k}\Omega$ hacia el ánodo. |
| **LED Rojo Cajón 2 (Ocupado)**| Pin Digital 9 | Salida Digital | 5V TTL | Resistencia en serie de $5.1\text{ k}\Omega$ hacia el ánodo. |
| **Sensor de Humo (MQ-2)** | Pin Analógico A0 | Entrada Analógica | 0 a 5V (ADC 10-bit) | Salida analógica directa del sensor de gas MQ-2. |
| **Sensor Temperatura** | Pin Analógico A1 | Entrada Analógica | 0 a 5V (ADC 10-bit) | LM35 lineal (10 mV/°C) o Termistor NTC 10k. |
| **Buzzer Activo de Alarma** | Pin Digital 11 | Salida Digital | 5V TTL | Conectado a terminal positivo del buzzer; negativo a GND. |
| **Alimentación y Tierra** | 5V y GND | Potencia | 5V y 0V | Alimentado por cable USB desde la laptop. |

### 3.3 Conexión y Mapa de Protoboard (400 Puntos)
Para garantizar la estabilidad del montaje, las placas de microcontroladores se sitúan en los extremos de la superficie de trabajo, y la protoboard de 400 puntos se organiza de forma segregada:

```text
       RIEL IZQUIERDO                                                   RIEL DERECHO
   [ + (5V Cargador Tecno) ]                                         [ + (5V Arduino Uno) ]
   [ - (GND Común)        ]                                         [ - (GND Común)      ]
              │                                                                 │
              ▼                                                                 ▼
      Columnas a-b-c-d-e                CANAL CENTRAL                  Columnas f-g-h-i-j
   ┌───────────────────────┐                                   ┌───────────────────────┐
 1 │ Divisor Voltaje 1     │ (R1 5.1k de Echo Entrada)         │ Divisor Voltaje 2     │ 1  (R1 5.1k Echo Salida)
 2 │ Punto medio a TX2     │ (Pin TX2 del ESP32)               │ Punto medio a D4      │ 2  (Pin D4 del ESP32)
 3 │ R2 5.1k hacia GND (-) │                                   │ R2 5.1k hacia GND (-) │ 3
 4 │                       │                                   │                       │ 4
───┼───────────────────────┼───────────────────────────────────┼───────────────────────┼───
 8 │ Conector Servo Entrada│ (Pin naranja a D18)               │ Conector Servo Salida │ 8  (Pin naranja a D19)
 9 │ Rojo a 5V Tecno (+)   │                                   │ Rojo a 5V Tecno (+)   │ 9
10 │ Café a GND Común (-)  │                                   │ Café a GND Común (-)  │ 10
───┼───────────────────────┼───────────────────────────────────┼───────────────────────┼───
14 │ LED Verde Cajón 1     │ (con R 5.1k a Pin 4 Arduino)      │ LED Verde Cajón 2     │ 14 (con R 5.1k a Pin 8 Arduino)
15 │ LED Rojo Cajón 1      │ (con R 5.1k a Pin 5 Arduino)      │ LED Rojo Cajón 2      │ 15 (con R 5.1k a Pin 9 Arduino)
16 │ Cátodos a GND (-)     │                                   │ Cátodos a GND (-)     │ 16
───┼───────────────────────┼───────────────────────────────────┼───────────────────────┼───
20 │ Cabezal Sensor C1     │ VCC / Trig(D2) / Echo(D3) / GND   │ Cabezal Sensor C2     │ 20 VCC / Trig(D6) / Echo(D7) / GND
───┼───────────────────────┼───────────────────────────────────┼───────────────────────┼───
25 │ Sensor Humo (MQ-2)    │ VCC (5V) / GND / A0 (a Pin A0)    │ Sensor Temp (LM35)    │ 25 VCC (5V) / GND / Salida a Pin A1
28 │ Buzzer Activo         │ (+) a Pin D11 Arduino / (-) a GND │                       │ 28
30 └───────────────────────┘                                   └───────────────────────┘ 30
              ▲                                                                 ▲
              │                                                                 │
    [ ══ PUENTE DE TIERRA COMÚN: Cable negro uniendo Riel Azul Izq con Riel Azul Der y GND ESP32 ══ ]
```

### 3.4 Consideraciones Eléctricas Críticas (Tierra Común y Divisores de Voltaje)

1. **Topología de Tierra Común Unificada (Star GND):**
   Los servomotores consumen transitorios de corriente de hasta $600\text{ mA}$ al arrancar su inercia. Si esa corriente retorna por la línea lógica del ESP32 o Arduino, genera caídas de voltaje óhmicas (*ground bounce*) que provocan reseteos espontáneos por caída de tensión (*brownout reset*). Por ello, el cargador externo de 5V alimenta directamente los servomotores y su terminal GND se une en un único punto firme con el GND del ESP32 y el GND del Arduino.

2. **Acondicionamiento de Señal de Echo de 5V a 3.3V (Divisor Simétrico):**
   El sensor HC-SR04 alimentado a 5V emite un pulso TTL de 5V en su pin Echo. Los GPIOs del ESP32 toleran hasta 3.6V máximo. Al emplear dos resistencias de $R_1 = 5.1\text{ k}\Omega$ y $R_2 = 5.1\text{ k}\Omega$:
   $$V_{\text{out}} = V_{\text{in}} \cdot \frac{R_2}{R_1 + R_2} = 5.0\text{ V} \cdot \frac{5.1\text{ k}\Omega}{5.1\text{ k}\Omega + 5.1\text{ k}\Omega} = 2.50\text{ V}$$
   El nivel de $2.50\text{ V}$ supera holgadamente el umbral $V_{IH}$ (voltaje mínimo de reconocimiento de alto lógico del ESP32, que es de $0.75 \times V_{DD} \approx 2.475\text{ V}$ o típicamente $2.0\text{ V}$), garantizando detección de flanco sin riesgo de sobretensión.

---

## 4. COMPONENTES, SENSORES, ACTUADORES Y PARÁMETROS BASE

### 4.1 Inventario de Hardware

| Dispositivo | Cantidad | Función Principal en el Sistema | Protocolo / Interfaz |
| :--- | :--- | :--- | :--- |
| **ESP32 NodeMCU (30P CP2102)** | 1 | Controlador perimetral de barreras y acceso Wi-Fi | GPIO, PWM, Wi-Fi 802.11 b/g/n, HTTP |
| **Arduino Uno R3 (SMD)** | 1 | Controlador de cajones de parqueo y seguridad ambiental | GPIO, ADC 10-bit, UART Serial 9600 bps |
| **Sensor Ultrasónico HC-SR04** | 4 | Medición de distancias (Entrada, Salida, Cajón 1, Cajón 2) | Disparo digital $10\,\mu\text{s}$ y retorno de pulso |
| **Servomotor 360° (SG90 mod.)** | 2 | Actuador mecánico de barreras (Entrada y Salida) | Pulso servo calibrado por ancho/tiempo |
| **LED Verde Difuso ($5\text{ mm}$)** | 2 | Indicación óptica local de "Cajón Disponible" | Digital On/Off con resistencia $5.1\text{ k}\Omega$ |
| **LED Rojo Difuso ($5\text{ mm}$)** | 2 | Indicación óptica local de "Cajón Ocupado" | Digital On/Off con resistencia $5.1\text{ k}\Omega$ |
| **Sensor de Humo MQ-2** | 1 | Monitoreo analógico de gases combustibles y humo | Tensión analógica (0 - 1023) |
| **Sensor Temperatura (LM35/NTC)** | 1 | Monitoreo ambiental térmico de la cabina | Tensión analógica procesada |
| **Buzzer Activo 5V** | 1 | Emisión de alerta acústica local ante emergencia | Señal digital directa activa en nivel HIGH |
| **Cámara IP Celular (Android)** | 1 o 2 | Captura de fotogramas vehiculares en alta definición | Transmisión HTTP / MJPEG snapshot |
| **Laptop Host / Servidor** | 1 | Motor OCR, Base de datos SQLite, Dashboard WebSockets | HTTP REST, WebSockets, USB Serial |
| **Fuente de Alimentación 5V** | 1 | Suministro externo de corriente para actuadores (Tecno 5V) | Corriente continua 5V / 2A |

### 4.2 Parámetros Operativos de Dispositivos y Actuadores

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 PARÁMETROS OPERATIVOS DE SENSORES Y ACTUADORES              │
└─────────────────────────────────────────────────────────────────────────────┘
```

- **Sensores Ultrasónicos HC-SR04:**
  - Alcance teórico: $2\text{ cm}$ a $400\text{ cm}$.
  - Ángulo cónico de emisión: $\approx 15^\circ$.
  - Pulso de disparo (*Trigger*): Pulso en alto de $10\,\mu\text{s}$.
  - Constante de conversión de tiempo a distancia:
    $$\text{Distancia (cm)} = \frac{T_{\text{echo}}\,(\mu\text{s}) \times 0.0343}{2}$$
  - *Time-out* programado en software: $25\,000\,\mu\text{s}$ en ESP32 ($\approx 4.25\text{ m}$) y $30\,000\,\mu\text{s}$ en Arduino Uno ($\approx 5.1\text{ m}$).

- **Sensor de Gas y Humo MQ-2:**
  - Rango de cuantificación: 0 a 1023 (ADC de 10 bits del ATmega328P).
  - Umbral de alarma crítica establecido: $\ge 400\text{ unidades analógicas}$.
  - Acción asociada: Activación inmediata del Buzzer local ($D11 = \text{HIGH}$) y emisión de bandera `alarma: 1` por trama serial.

- **Sensor de Temperatura:**
  - Rango normal de trabajo de maqueta: $15^\circ\text{C}$ a $45^\circ\text{C}$.
  - Algoritmo de filtrado: Compensación para LM35 lineal ($10\text{ mV}/^\circ\text{C}$) o ecuación de Steinhart-Hart para termistor NTC $10\text{ k}\Omega$ con constante $B = 3950$:
    $$\frac{1}{T} = \frac{1}{T_0} + \frac{1}{B} \ln\left(\frac{R}{R_0}\right)$$

### 4.3 Calibración Temporal y Cinemática de Servomotores de 360°

A diferencia de los servomotores de posición angular limitada ($0^\circ - 180^\circ$) donde el ángulo se fija por ancho de pulso estático, los servomotores de $360^\circ$ de rotación continua toman el valor de comando como **velocidad y sentido de giro**:

- **Punto Muerto / Parada Efectiva (`PARADA`):**
  - Valor calibrado en firmware: `90` unidades angulares (equivalente a un pulso de $1500\,\mu\text{s}$). A este valor, el tren de engranajes permanece completamente inmóvil con frenado dinámico por lazo interno.
- **Maniobra de Apertura (Levantamiento de Barrera a $90^\circ$):**
  - Velocidad configurada: `SERVO_ABRIR_VEL = 65` (Giro antihorario a velocidad controlada).
  - Duración del pulso activo: `TIEMPO_ABRIR_MS = 350 ms`.
  - Acción posterior: Inmediatamente se escribe `PARADA (90)` para fijar la posición vertical en $90^\circ$.
- **Maniobra de Cierre (Descenso de Barrera a $0^\circ$):**
  - Velocidad configurada: `SERVO_CERRAR_VEL = 115` (Giro horario).
  - Duración del pulso activo: `TIEMPO_CERRAR_MS = 385 ms` (se agregan $35\text{ ms}$ adicionales para vencer la inercia del peso de la varilla plástica de la barrera).
  - Acción posterior: Se escribe `PARADA (90)` para dejar la barrera horizontal asegurada.

### 4.4 Parámetros Temporales y Constantes del Sistema

| Parámetro | Valor de Calibración | Justificación Técnica |
| :--- | :--- | :--- |
| **Umbral Detección Acceso (ESP32)** | $\le 2\text{ cm}$ | Garantiza que el vehículo está situado exactamente sobre el punto de registro perimetral. |
| **Umbral Despeje Acceso (ESP32)** | $\ge 4\text{ cm}$ | Histeresis de $2\text{ cm}$ para prevenir rebotes de lectura o falsas re-aperturas. |
| **Umbral Ocupación Cajones (Arduino)** | $\le 12\text{ cm}$ | Altura calibrada en la maqueta para detectar techo o chasis de vehículos de prueba. |
| **Intervalo Muestreo Cajones (Arduino)** | $300\text{ ms}$ | Frecuencia de refresco óptima ($3.33\text{ Hz}$) sin saturar el canal serie a 9600 baudios. |
| **Pausa Antieco entre Ultrasónicos** | $20\text{ ms}$ | Tiempo necesario para disipar ondas acústicas reflejadas de $40\text{ kHz}$ en la protoboard. |
| **Tiempo de Paso de Barrera Abierta** | $4\text{ segundos}$ | Ventana temporal segura para permitir el tránsito completo del móvil. |
| **Timeout de Conexión HTTP ESP32** | $2.0\text{ segundos}$ | Previene que el loop del ESP32 quede congelado si la laptop no responde. |
| **Tarifa de Estacionamiento** | $0.50\text{ Bs./min}$ | Parametrización en base de datos para cálculo en tiempo real. |

---

## 5. FLUJOS DE OPERACIÓN Y MÁQUINAS DE ESTADOS FINITOS (FSM)

### 5.1 Ciclo Continuo de Cajones y Telemetría Ambiental (Arduino Uno)
El Arduino Uno ejecuta de forma ininterrumpida una máquina de estados temporalmente no bloqueante:

```
[ INICIO ] ──► Lectura US Cajón 1 (Trigger 10us) ──► Retardo 20ms (Supresión Eco)
     ▲                                                          │
     │                                                          ▼
Actualización LEDs locales ◄── Lectura ADC Humo (A0) ◄── Lectura US Cajón 2
(Verde/Rojo según distancia)    y Temperatura (A1)
     │
     ▼
¿Humo >= 400? ──SÍ──► Activar Buzzer (D11 = HIGH) ──┐
     │                                              │
     NO ──► Buzzer según comando remoto             │
     │                                              ▼
     └───────────────────────────────► Despacho Serial JSON a Laptop (300 ms)
```

### 5.2 Flujo Transaccional de Ingreso Vehicular
1. **Detección Perimetral:** El vehículo se posiciona frente a la barrera de entrada ($d \le 2\text{ cm}$).
2. **Petición REST:** El ESP32 envía una solicitud `HTTP POST /api/vehiculo/llegada_entrada` hacia la laptop.
3. **Alerta Temprana en UI:** La laptop emite un mensaje por WebSocket: `alerta_proceso: Detectado`.
4. **Adquisición Fotográfica:** El backend descarga el fotograma instantáneo desde la cámara IP móvil vía HTTP en $\approx 120\text{ ms}$.
5. **Reconocimiento Óptico (OCR Windows Media):** La imagen se acondiciona y procesa con el motor nativo; se aplica el algoritmo heurístico de extracción de patrones para placas bolivianas (extracción en $\approx 90\text{ ms}$).
6. **Persistencia Transaccional:** Se registra en SQLite la placa, marca temporal `hora_ingreso`, ruta de la foto de evidencia y estado `DENTRO`.
7. **Notificación al Dashboard:** Se transmite el evento `vehiculo_entrada` con imagen y datos para actualización visual inmediata.
8. **Maniobra de Apertura:** La laptop comanda `HTTP POST /api/barrera/entrada` al ESP32. El servomotor gira durante $350\text{ ms}$ a velocidad de apertura y se detiene verticalmente.
9. **Temporización de Tránsito:** La barrera permanece levantada durante $4\text{ segundos}$.
10. **Maniobra de Cierre:** El ESP32 acciona el servomotor de entrada durante $385\text{ ms}$ en sentido inverso y frena en posición de reposo.

### 5.3 Flujo Transaccional de Salida y Cobro Automatizado / Simulado QR
1. **Detección en Salida:** El móvil se coloca frente a la barrera de salida ($d \le 2\text{ cm}$).
2. **Petición REST:** El ESP32 despacha `HTTP POST /api/vehiculo/llegada_salida`.
3. **Captura y OCR:** La laptop captura el fotograma y extrae la matrícula vehicular.
4. **Verificación y Liquidación:**
   - Se consulta en `parking.db` si la matrícula posee un registro activo con estado `DENTRO`.
   - Se calcula el tiempo de estancia transcurrido: $\Delta t = t_{\text{salida}} - t_{\text{entrada}}$.
   - Se calcula el monto total a pagar:
     $$\text{Monto} = \max\left(1.00,\; \lceil\Delta t_{\text{minutos}}\rceil \times 0.50\text{ Bs.}\right)$$
   - Se actualiza el registro con `hora_salida`, monto cancelado y estado `SALIÓ`.
5. **Despliegue de Cobro y QR:** En el frontend se proyecta el comprobante de pago con el código QR de liquidación simulada y se emite la orden de apertura de la barrera de salida.
6. **Actuación de Barrera:** El ESP32 abre la barrera de salida ($350\text{ ms}$), aguarda $4\text{ s}$ y ejecuta el cierre seguro ($385\text{ ms}$).

### 5.4 Protocolo de Alarma de Humo / Gas y Evacuación de Emergencia
1. **Detección Local:** Si el sensor MQ-2 supera el umbral de 400 unidades, el microcontrolador Arduino conmuta el Buzzer a nivel HIGH en menos de $1\text{ ms}$, sin depender de la laptop ni del enlace Wi-Fi (seguridad de tiempo real duro por hardware).
2. **Propagación a Servidor:** En la siguiente trama serial de 300 ms viaja el campo `"alarma": 1`.
3. **Alerta Masiva en Dashboard:** FastAPI dispara un broadcast WebSocket a todas las consolas web conectadas, activando un banner de advertencia visual en rojo parpadeante y sonido de cabina.
4. **Despeje y Restablecimiento:** Cuando la concentración de gas disminuye por debajo de 400 y se envía el comando `BUZZER:OFF` desde la consola, el sistema retorna a supervisión ordinaria.

### 5.5 Apertura Manual y Modos de Degeneración Failsafe
- **Override desde Software:** A través del Dashboard web, el operador puede forzar la apertura o cierre de cualquiera de las dos barreras mediante `POST /api/barrera/manual`, accionando los servos vía Wi-Fi.
- **Acceso por Monitor Serie:** Si se pierde la conectividad Wi-Fi, el operador puede conectar la laptop al puerto USB del ESP32 y digitar comandos directos o presionar el botón `BOOT` (GPIO 0) para reconfigurar la red en caliente sin pérdida de estado.

---

## 6. PLANIFICACIÓN FORMAL DEL SISTEMA DE TIEMPO REAL (RTS SCHEDULING)

### 6.1 Definición Rigurosa de Parámetros: $N, P_i, C_i, D_i, R_i, Pr_i, S_i$
Siguiendo la metodología clásica de modelado de Sistemas de Tiempo Real basada en Burns & Wellings y Liu & Layland:

- **$N$:** Identificador unívoco de la tarea.
  - Prefijo **$E$**: Tarea ejecutada en el microcontrolador ESP32.
  - Prefijo **$A$**: Tarea ejecutada en el microcontrolador Arduino Uno.
  - Prefijo **$S$**: Tarea ejecutada en el Servidor Central Host (Laptop).
- **$P_i$ (Periodo / Tiempo Mínimo de Inter-llegada):** Intervalo de tiempo entre activaciones consecutivas. Para tareas aperiódicas o esporádicas se toma el tiempo mínimo físicamente posible entre dos eventos sucesivos ($T_{\text{min}}$).
- **$C_i$ (Worst-Case Execution Time - WCET):** Tiempo máximo de cómputo que requiere la tarea en el procesador correspondiente, asumiendo peores condiciones de ejecución.
- **$D_i$ (Deadline / Plazo Máximo):** Tiempo máximo admisible desde la activación de la tarea hasta la entrega completa de su resultado o actuación.
- **$R_i$ (Worst-Case Response Time - WCRT):** Tiempo de respuesta en el peor caso calculado matemáticamente, considerando interferencias de tareas de mayor prioridad.
- **$Pr_i$ (Prioridad Asignada):** Prioridad bajo esquema expulsivo de prioridades fijas. Se adopta el convenio académico estándar del curso: **menor valor numérico representa mayor prioridad de ejecución (0 es la máxima prioridad)**.
- **$S_i$ (Phase / Offset / Desfase Temporal):** Retardo deliberado aplicado al instante inicial de la tarea para evitar colisiones de arranque simultáneo y eliminar fenómenos de interferencia acústica.

---

### 6.2 Conjunto de Tareas del ESP32 (Hard Real-Time - Control de Acceso)

El microcontrolador ESP32 opera a $240\text{ MHz}$ (Dual-Core Xtensa LX6). Las tareas se programan bajo un bucle no bloqueante temporizado y planificador FreeRTOS nativo:

| $N$ | Tarea del ESP32 | Tipo / Activación | $P_i$ (ms) | $C_i$ (ms) | $D_i$ (ms) | $R_i$ (ms) | $Pr_i$ | $S_i$ (ms) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **E01** | Sondeo de Pulsador BOOT / Configuración Wi-Fi (GPIO 0) | Periódica | 50 | 0.5 | 20 | 0.50 | 0 | 0 |
| **E02** | Actuación Mecánica Servo Barrera Entrada (PWM GPIO 18) | Aperiódica ($T_{\text{min}} = 4000$) | 4000 | 1.2 | 100 | 1.70 | 1 | - |
| **E03** | Actuación Mecánica Servo Barrera Salida (PWM GPIO 19) | Aperiódica ($T_{\text{min}} = 4000$) | 4000 | 1.2 | 100 | 2.90 | 1 | - |
| **E04** | Medición Acústica Sensor Entrada US-E (GPIO 5/17) | Periódica | 150 | 4.0 | 50 | 6.90 | 2 | 5 |
| **E05** | Medición Acústica Sensor Salida US-S (GPIO 16/4) | Periódica | 150 | 4.0 | 50 | 10.90 | 2 | 25 |
| **E06** | Atención de Solicitudes WebServer Entrantes (Puerto 80) | Periódica | 50 | 3.5 | 45 | 14.40 | 3 | 10 |
| **E07** | Emisión de Petición HTTP Client hacia Servidor Laptop | Aperiódica ($T_{\text{min}} = 3000$) | 3000 | 8.0 | 80 | 22.40 | 3 | - |
| **E08** | Parpadeo y Actualización de LED Estado (GPIO 2) | Periódica | 200 | 0.2 | 100 | 22.60 | 4 | 40 |

> [!NOTE]
> Para las tareas **E02** y **E03**, el cómputo de CPU ($C_i = 1.2\text{ ms}$) corresponde al despacho del tren de pulsos y cambio de registros de temporizador. La maniobra mecánica asociada de $350\text{ ms}$ es ejecutada por el hardware autónomo del servo sin ocupar ciclos de CPU del microprocesador.

---

### 6.3 Conjunto de Tareas del Arduino Uno (Hard Real-Time - Cajones y Seguridad)

El microcontrolador ATmega328P opera a $16\text{ MHz}$ (Single-Core). Todas las tareas críticas de tiempo real duro se ejecutan con sincronización determinista:

| $N$ | Tarea del Arduino Uno | Tipo / Activación | $P_i$ (ms) | $C_i$ (ms) | $D_i$ (ms) | $R_i$ (ms) | $Pr_i$ | $S_i$ (ms) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A01** | Protección Crítica: Monitoreo Gas MQ-2 y Disparo Buzzer | Periódica | 100 | 0.4 | 10 | 0.40 | 0 | 0 |
| **A02** | Medición Ultrasónica Cajón 1 (HC-SR04 Pines D2/D3) | Periódica | 300 | 4.5 | 60 | 4.90 | 1 | 5 |
| **A03** | Medición Ultrasónica Cajón 2 (HC-SR04 Pines D6/D7) | Periódica | 300 | 4.5 | 60 | 9.40 | 1 | 30 |
| **A04** | Adquisición ADC Temperatura y Algoritmo Térmico (Pin A1) | Periódica | 300 | 0.8 | 100 | 10.20 | 2 | 60 |
| **A05** | Actualización de Salidas Ópticas LEDs Cajón 1 y 2 (D4,D5,D8,D9) | Periódica | 300 | 0.2 | 100 | 10.40 | 2 | 65 |
| **A06** | Lectura y Decodificación de Comandos Serial Entrantes | Periódica | 100 | 1.0 | 50 | 11.40 | 3 | 10 |
| **A07** | Serialización y Envío de Trama JSON a Laptop (9600 bps) | Periódica | 300 | 5.0 | 150 | 16.40 | 4 | 70 |

> [!IMPORTANT]
> Obsérvese el desfase $S_i$ entre **A02** ($5\text{ ms}$) y **A03** ($30\text{ ms}$). Esta separación temporal deliberada de $25\text{ ms}$ garantiza que el eco acústico del sensor 1 se extinga por completo en el aire antes de que el sensor 2 emita su ráfaga ultrasónica de $40\text{ kHz}$, eliminando el efecto de falso positivo cruzado (*Acoustic Cross-talk*).

---

### 6.4 Conjunto de Tareas del Servidor Central Laptop (Soft Real-Time)

El servidor corre bajo Windows/Linux con arquitectura multihilo asíncrona (FastAPI / `asyncio` loop + ThreadPoolExecutor):

| $N$ | Tarea del Servidor Laptop | Tipo / Activación | $P_i$ (s) | $C_i$ (s) | $D_i$ (s) | $R_i$ (s) | $Pr_i$ |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **S01** | Recepción de Telemetría Serial de Arduino y Parsing JSON | Periódica | 0.30 | 0.005 | 0.10 | 0.005 | 0 |
| **S02** | Captura de Fotograma desde Cámara IP Móvil (HTTP GET) | Aperiódica | 3.00 | 0.150 | 0.60 | 0.155 | 1 |
| **S03** | Preprocesamiento y Extracción OCR Nativo (Windows Media) | Aperiódica | 3.00 | 0.120 | 0.50 | 0.275 | 1 |
| **S04** | Transacción SQLite de Registro de Entrada (ACID) | Aperiódica | 3.00 | 0.015 | 0.10 | 0.290 | 1 |
| **S05** | Transacción SQLite de Verificación y Liquidación de Salida | Aperiódica | 3.00 | 0.020 | 0.10 | 0.310 | 1 |
| **S06** | Envío de Comando HTTP POST de Apertura/Cierre a ESP32 | Aperiódica | 3.00 | 0.035 | 0.15 | 0.345 | 1 |
| **S07** | Difusión Multicast de Eventos a Dashboard (WebSockets) | Aperiódica | 0.30 | 0.008 | 0.05 | 0.353 | 2 |
| **S08** | Emisión de Alarma Ambiental y Activación de Buzzer Remoto | Aperiódica | 1.00 | 0.010 | 0.10 | 0.363 | 0 |
| **S09** | Gestión de Configuración de IPs en Caliente (`config.json`) | Aperiódica | 5.00 | 0.005 | 0.50 | 0.368 | 3 |

---

## 7. ANÁLISIS MATEMÁTICO DE PLANIFICABILIDAD Y TIEMPOS DE RESPUESTA

### 7.1 Evaluación de Carga de CPU (Liu & Layland Bound) para ESP32 y Arduino Uno

La teoría fundamental de Rate Monotonic Scheduling (RMS) postulada por Liu & Layland establece que un conjunto de $n$ tareas periódicas independientes es planificable de forma garantizada si el factor de utilización total de la CPU ($U$) satisface:
$$U = \sum_{i=1}^{n} \frac{C_i}{P_i} \le U_{\text{cota}} = n \cdot \left(2^{1/n} - 1\right)$$

#### A. Evaluación en el ESP32:
Considerando las tareas periódicas del ESP32 (**E01**, **E04**, **E05**, **E06**, **E08**) y el aporte de peor caso de las tareas esporádicas (**E02**, **E03**, **E07**):
$$U_{\text{ESP32}} = \frac{0.5}{50} + \frac{1.2}{4000} + \frac{1.2}{4000} + \frac{4.0}{150} + \frac{4.0}{150} + \frac{3.5}{50} + \frac{8.0}{3000} + \frac{0.2}{200}$$
$$U_{\text{ESP32}} = 0.0100 + 0.0003 + 0.0003 + 0.0267 + 0.0267 + 0.0700 + 0.0027 + 0.0010 = \mathbf{0.1377}\; (13.77\%)$$

Para $n = 8$ tareas, la cota de Liu & Layland es:
$$U_{\text{cota}} = 8 \cdot \left(2^{1/8} - 1\right) = 8 \cdot (1.090507 - 1) = \mathbf{0.7241}\; (72.41\%)$$

$$\mathbf{U_{\text{ESP32}} = 13.77\% \ll 72.41\%}$$
**Conclusión:** El conjunto de tareas del ESP32 es holgadamente planificable. El microprocesador dispone de más del $86\%$ de capacidad ociosa para gestión de la pila Wi-Fi y protocolos de red.

---

#### B. Evaluación en el Arduino Uno (ATmega328P):
Calculando el factor de utilización para las 7 tareas del Arduino Uno:
$$U_{\text{Arduino}} = \frac{0.4}{100} + \frac{4.5}{300} + \frac{4.5}{300} + \frac{0.8}{300} + \frac{0.2}{300} + \frac{1.0}{100} + \frac{5.0}{300}$$
$$U_{\text{Arduino}} = 0.0040 + 0.0150 + 0.0150 + 0.00267 + 0.00067 + 0.0100 + 0.01667 = \mathbf{0.0640}\; (6.40\%)$$

Para $n = 7$ tareas, la cota teórica es:
$$U_{\text{cota}} = 7 \cdot \left(2^{1/7} - 1\right) = 7 \cdot (1.104089 - 1) = \mathbf{0.7286}\; (72.86\%)$$

$$\mathbf{U_{\text{Arduino}} = 6.40\% \ll 72.86\%}$$
**Conclusión:** El Arduino Uno opera con un régimen de carga sumamente seguro ($6.4\%$), lo cual elimina cualquier riesgo de colapso de temporizadores o retardo en el muestreo de seguridad.

---

### 7.2 Cálculo Exacto del Tiempo de Respuesta en Peor Caso (WCRT - Joseph & Pandya)

Dado que la cota de Liu & Layland es suficiente pero pesimista, se aplica la **Ecuación Recurrente de Joseph y Pandya** para determinar el tiempo de respuesta exacto en el peor caso ($R_i$), asumiendo el instante crítico donde todas las tareas coinciden en su activación:
$$R_i^{(0)} = C_i$$
$$R_i^{(k+1)} = C_i + \sum_{j \in hp(i)} \left\lceil \frac{R_i^{(k)}}{P_j} \right\rceil C_j$$
Donde $hp(i)$ denota el conjunto de tareas con mayor o igual prioridad que la tarea analizada. La iteración converge cuando $R_i^{(k+1)} = R_i^{(k)}$.

#### Demostración Detallada para el Arduino Uno:

1. **Tarea A01 (Monitoreo Gas y Buzzer - Prioridad 0):**
   - $hp(\text{A01}) = \emptyset$
   - $R_{\text{A01}} = C_{\text{A01}} = \mathbf{0.40\text{ ms}} \le 10\text{ ms}$ (Cumple holgadamente).

2. **Tarea A02 (Ultrasónico Cajón 1 - Prioridad 1):**
   - $hp(\text{A02}) = \{\text{A01}\}$
   - $R_{\text{A02}}^{(0)} = 4.5\text{ ms}$
   - $R_{\text{A02}}^{(1)} = 4.5 + \lceil 4.5 / 100 \rceil \cdot 0.4 = 4.5 + 1 \cdot 0.4 = \mathbf{4.90\text{ ms}}$
   - $R_{\text{A02}}^{(2)} = 4.5 + \lceil 4.9 / 100 \rceil \cdot 0.4 = 4.90\text{ ms}$ (Convergió).
   - $R_{\text{A02}} = \mathbf{4.90\text{ ms}} \le 60\text{ ms}$ (Cumple).

3. **Tarea A03 (Ultrasónico Cajón 2 - Prioridad 1):**
   - $hp(\text{A03}) = \{\text{A01}, \text{A02}\}$
   - $R_{\text{A03}}^{(0)} = 4.5\text{ ms}$
   - $R_{\text{A03}}^{(1)} = 4.5 + \lceil 4.5/100 \rceil \cdot 0.4 + \lceil 4.5/300 \rceil \cdot 4.5 = 4.5 + 0.4 + 4.5 = \mathbf{9.40\text{ ms}}$
   - $R_{\text{A03}}^{(2)} = 4.5 + \lceil 9.4/100 \rceil \cdot 0.4 + \lceil 9.4/300 \rceil \cdot 4.5 = 4.5 + 0.4 + 4.5 = \mathbf{9.40\text{ ms}}$ (Convergió).
   - $R_{\text{A03}} = \mathbf{9.40\text{ ms}} \le 60\text{ ms}$ (Cumple).

4. **Tarea A07 (Serialización y Envío JSON - Prioridad 4):**
   - $hp(\text{A07}) = \{\text{A01}, \text{A02}, \text{A03}, \text{A04}, \text{A05}, \text{A06}\}$
   - $R_{\text{A07}}^{(0)} = 5.0\text{ ms}$
   - $R_{\text{A07}}^{(1)} = 5.0 + (1 \cdot 0.4) + (1 \cdot 4.5) + (1 \cdot 4.5) + (1 \cdot 0.8) + (1 \cdot 0.2) + (1 \cdot 1.0) = 5.0 + 11.4 = \mathbf{16.40\text{ ms}}$
   - $R_{\text{A07}}^{(2)} = 5.0 + \lceil 16.4/100 \rceil \cdot 0.4 + \lceil 16.4/300 \rceil \cdot (4.5+4.5+0.8+0.2) + \lceil 16.4/100 \rceil \cdot 1.0 = 5.0 + 0.4 + 10.0 + 1.0 = \mathbf{16.40\text{ ms}}$ (Convergió).
   - $R_{\text{A07}} = \mathbf{16.40\text{ ms}} \le 150\text{ ms}$ (Cumple).

---

### 7.3 Tabla Maestra de Holguras ($Slack_i$) y Garantías Temporales

La holgura o margen temporal se define como:
$$Slack_i = D_i - R_i$$

```
┌─────────────────────────────────────────────────────────────────────────────┐
│              TABLA COMPARATIVA DE TIEMPOS Y HOLGURAS (SLACK)                │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Nodo | Código | Nombre Resumido | $C_i$ (ms) | $R_i$ (ms) | $D_i$ (ms) | $Slack_i$ (ms) | Estado de Cumplimiento |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ESP32** | **E01** | Sondeo Pulsador BOOT | 0.5 | 0.50 | 20 | **+19.50** | **SATISFECHO (Determinista)** |
| **ESP32** | **E02** | Servo Entrada (Software) | 1.2 | 1.70 | 100 | **+98.30** | **SATISFECHO (Holgado)** |
| **ESP32** | **E03** | Servo Salida (Software) | 1.2 | 2.90 | 100 | **+97.10** | **SATISFECHO (Holgado)** |
| **ESP32** | **E04** | Ultrasónico Entrada | 4.0 | 6.90 | 50 | **+43.10** | **SATISFECHO (Seguro)** |
| **ESP32** | **E05** | Ultrasónico Salida | 4.0 | 10.90 | 50 | **+39.10** | **SATISFECHO (Seguro)** |
| **ESP32** | **E06** | WebServer Local | 3.5 | 14.40 | 45 | **+30.60** | **SATISFECHO (Estable)** |
| **ESP32** | **E07** | Envío Petición HTTP | 8.0 | 22.40 | 80 | **+57.60** | **SATISFECHO (Estable)** |
| **ESP32** | **E08** | LED Estado | 0.2 | 22.60 | 100 | **+77.40** | **SATISFECHO (Holgado)** |
| **Arduino** | **A01** | Gas MQ-2 y Alarma Buzzer | 0.4 | 0.40 | 10 | **+9.60** | **CRÍTICO SATISFECHO** |
| **Arduino** | **A02** | Ultrasónico Cajón 1 | 4.5 | 4.90 | 60 | **+55.10** | **SATISFECHO (Seguro)** |
| **Arduino** | **A03** | Ultrasónico Cajón 2 | 4.5 | 9.40 | 60 | **+50.60** | **SATISFECHO (Seguro)** |
| **Arduino** | **A04** | Temperatura LM35/NTC | 0.8 | 10.20 | 100 | **+89.80** | **SATISFECHO (Holgado)** |
| **Arduino** | **A05** | LEDs Cajones | 0.2 | 10.40 | 100 | **+89.60** | **SATISFECHO (Holgado)** |
| **Arduino** | **A06** | Recepción Serial Comandos | 1.0 | 11.40 | 50 | **+38.60** | **SATISFECHO (Seguro)** |
| **Arduino** | **A07** | Envío Trama Serial JSON | 5.0 | 16.40 | 150 | **+133.60** | **SATISFECHO (Muy Holgado)** |

---

### 7.4 Distribución Estratégica de Desfases ($S_i$) y Eliminación de Crosstalk Acústico

Para optimizar el uso del bus de alimentación y neutralizar el acoplamiento cruzado acústico entre transductores ultrasónicos cercanos, se distribuyen los offsets de activación ($S_i$) a lo largo del hiperperiodo:

```text
Eje Temporal del Ciclo de 300 ms del Arduino Uno:
0 ms        5 ms          30 ms         60 ms       65 ms       70 ms                      300 ms
┌───────────┬─────────────┬─────────────┬───────────┬───────────┬───────────────┬────────────────┐
│ A01 (Gas) │ A02 (US C1) │ A03 (US C2) │ A04 (ADC) │ A05(LEDs) │ A07(JSON TX)  │  CPU en reposo │
│ 0.4 ms    │ 4.5 ms      │ 4.5 ms      │ 0.8 ms    │ 0.2 ms    │ 5.0 ms        │  (Ocioso)      │
└───────────┴─────────────┴─────────────┴───────────┴───────────┴───────────────┴────────────────┘
            │◄── 25 ms ──►│
             Separación
             Acústica
```

1. **Aislamiento Acústico ($25\text{ ms}$):** El pulso del Cajón 1 se lanza en $t = 5\text{ ms}$ y finaliza su ventana de recepción antes de $t = 20\text{ ms}$. La activación del Cajón 2 en $t = 30\text{ ms}$ encuentra el entorno físico completamente en silencio.
2. **Suavizado de Consumo Eléctrico:** Al desfasar las lecturas y la transmisión serie, los picos de corriente del transductor piezoeléctrico ($15\text{ mA}$) no se suman al consumo del puerto serie ni al encendido simultáneo de los LEDs.

---

## 8. TIEMPOS DE RESPUESTA EXTREMO A EXTREMO (END-TO-END LATENCY)

### 8.1 Cadena Crítica de Ingreso: Sensor $\rightarrow$ Cámara $\rightarrow$ OCR $\rightarrow$ DB $\rightarrow$ Barrera

Se desglosa la latencia total medida desde el instante en que el neumático o parachoques activa el sensor de entrada hasta que la barra se levanta por completo:

```
[ VEHÍCULO LLEGA ]
       │
       ▼ (1) Detección y confirmación US-E: 10 a 25 ms
[ ESP32 DISPARA EVENTO ]
       │
       ▼ (2) Envío HTTP POST ESP32 -> Laptop: 8 a 22 ms
[ LAPTOP INICIA CAPTURA ]
       │
       ▼ (3) Snapshot HTTP desde IP Webcam: 90 a 140 ms
[ IMAGEN EN MEMORIA ]
       │
       ▼ (4) Extracción OCR Windows Media + Regex: 85 a 160 ms
[ PLACA RECONOCIDA ]
       │
       ▼ (5) Registro transaccional SQLite: 5 a 15 ms
[ GUARDADO EN BD ]
       │
       ▼ (6) Orden HTTP Laptop -> ESP32: 6 a 18 ms
[ ESP32 RECIBE ORDEN ]
       │
       ▼ (7) Despacho pulso servo (E02): 1.7 ms
[ BARRERA INICIA GIRO ]
       │
       ▼ (8) Desplazamiento mecánico servo 360°: 350 ms
[ BARRERA EN 90° - PASO LIBRE ]
```

| Etapa de la Cadena de Ingreso | Latencia Típica (Medida) | Latencia Peor Caso (WCET) |
| :--- | :--- | :--- |
| **1. Detección Ultrasónica y Filtrado (ESP32)** | $12\text{ ms}$ | $25\text{ ms}$ |
| **2. Transmisión HTTP REST (ESP32 $\rightarrow$ Laptop)** | $10\text{ ms}$ | $22\text{ ms}$ |
| **3. Descarga Snapshot Cámara IP (HTTP GET)** | $110\text{ ms}$ | $160\text{ ms}$ |
| **4. Motor OCR Nativo + Filtrado Heurístico Bolivia** | $95\text{ ms}$ | $180\text{ ms}$ |
| **5. Persistencia SQLite y Creación de Registro** | $8\text{ ms}$ | $15\text{ ms}$ |
| **6. Notificación WebSocket al Dashboard** | $5\text{ ms}$ | $12\text{ ms}$ |
| **7. Comando de Apertura (Laptop $\rightarrow$ ESP32)** | $12\text{ ms}$ | $25\text{ ms}$ |
| **8. Despacho PWM Servo en ESP32** | $1.2\text{ ms}$ | $2.5\text{ ms}$ |
| **Subtotal Lógico / Cómputo** | **$253.2\text{ ms}$** | **$441.5\text{ ms}$** |
| **9. Desplazamiento Cinemático Barrera 360°** | $350\text{ ms}$ | $350\text{ ms}$ |
| **TIEMPO TOTAL END-TO-END (Ingreso Completo)** | $\mathbf{\approx 603\text{ ms}}\; (0.60\text{ s})$ | $\mathbf{\approx 791\text{ ms}}\; (0.79\text{ s})$ |

> [!TIP]
> **Comparativa de Rendimiento:** En contraposición a los 11.2 a 17.1 segundos del modelo teórico base que sufría de OCRs no optimizados, el presente sistema ejecuta la secuencia completa en **menos de 0.8 segundos**, brindando una respuesta percibida como instantánea.

---

### 8.2 Cadena Crítica de Salida y Liquidación

| Etapa de la Cadena de Salida | Latencia Típica | Latencia Peor Caso |
| :--- | :--- | :--- |
| **1. Detección en Sensor de Salida US-S** | $12\text{ ms}$ | $25\text{ ms}$ |
| **2. Petición HTTP al Backend de Salida** | $10\text{ ms}$ | $22\text{ ms}$ |
| **3. Captura Cámara IP y OCR de Matrícula** | $205\text{ ms}$ | $340\text{ ms}$ |
| **4. Consulta SQLite, Cálculo de Minutos y Monto** | $6\text{ ms}$ | $15\text{ ms}$ |
| **5. Generación de Payload de Cobro / QR para UI** | $4\text{ ms}$ | $10\text{ ms}$ |
| **6. Envío de Orden de Apertura a Barrera Salida** | $12\text{ ms}$ | $25\text{ ms}$ |
| **7. Despliegue Mecánico Servo Salida (360°)** | $350\text{ ms}$ | $350\text{ ms}$ |
| **TIEMPO TOTAL END-TO-END (Salida con Cobro)** | $\mathbf{\approx 599\text{ ms}}\; (0.60\text{ s})$ | $\mathbf{\approx 787\text{ ms}}\; (0.79\text{ s})$ |

---

### 8.3 Latencia Crítica de Alarma Ambiental y Despeje

- **Alarma Local por Hardware (Arduino Uno):**
  - Detección de gas $\ge 400 \rightarrow$ Conmutación de pin $D11 = \text{HIGH}$: **$\mathbf{\le 0.40\text{ ms}}$** (Respuesta inmediata de TIEMPO REAL DURO).
- **Alarma Remota en Dashboard (Propagación Serial + WebSocket):**
  - Ciclo de envío JSON ($300\text{ ms}$) + broadcast WebSocket ($8\text{ ms}$) $\rightarrow$ Alerta visual en pantalla: **$\mathbf{\le 308\text{ ms}}$**.

---

## 9. PROTOCOLOS DE COMUNICACIÓN, TRAMAS Y MODELO DE DATOS

### 9.1 Protocolo REST JSON (ESP32 $\leftrightarrow$ Servidor Laptop)

#### Petición 1: Notificación de Llegada de Vehículo (ESP32 $\rightarrow$ Servidor)
- **Método:** `POST`
- **Rutas:** `/api/vehiculo/llegada_entrada` o `/api/vehiculo/llegada_salida`
- **Headers:** `Content-Type: application/json`
- **Payload:**
```json
{
  "distancia": 1.8,
  "nodo": "ESP32",
  "ip": "192.168.1.120"
}
```
- **Respuesta Servidor (200 OK):**
```json
{
  "status": "ok",
  "placa": "1825-BOL",
  "registro": {
    "id": 42,
    "placa": "1825-BOL",
    "hora_ingreso": "2026-10-19 12:15:30",
    "estado": "DENTRO"
  }
}
```

#### Petición 2: Comando Directo de Barrera (Servidor $\rightarrow$ ESP32)
- **Método:** `POST`
- **Rutas:**
  - `/api/barrera/entrada` (Abrir entrada)
  - `/api/barrera/entrada/cerrar` (Cerrar entrada)
  - `/api/barrera/salida` (Abrir salida)
  - `/api/barrera/salida/cerrar` (Cerrar salida)
- **Respuesta ESP32 (200 OK):**
```json
{
  "status": "ok",
  "accion": "entrada_abierta"
}
```

---

### 9.2 Protocolo Serial Asíncrono 9600 Baud (Arduino Uno $\rightarrow$ Servidor)

El Arduino Uno transmite continuamente cada $300\text{ ms}$ una trama JSON compacta terminada en salto de línea (`\n`):

```json
{"c1":1,"c2":0,"d1":6,"d2":28,"humo":132,"temp":24.5,"alarma":0}
```

**Diccionario de Campos:**
- `c1` *(int: 0 o 1)*: Estado binario del Cajón 1 ($1 = \text{Ocupado}, 0 = \text{Libre}$).
- `c2` *(int: 0 o 1)*: Estado binario del Cajón 2 ($1 = \text{Ocupado}, 0 = \text{Libre}$).
- `d1` *(long)*: Distancia en cm medida por el sensor del Cajón 1.
- `d2` *(long)*: Distancia en cm medida por el sensor del Cajón 2.
- `humo` *(int: 0 - 1023)*: Valor analógico crudo de concentración de gas MQ-2.
- `temp` *(float)*: Temperatura ambiental calculada en grados Celsius.
- `alarma` *(int: 0 o 1)*: Bandera de emergencia activa ($1 = \text{Peligro activado}$).

**Comando en Sentido Inverso (Laptop $\rightarrow$ Arduino Uno):**
- Encender Buzzer: `BUZZER:ON\n`
- Silenciar Buzzer: `BUZZER:OFF\n`

---

### 9.3 Protocolo WebSockets Full-Duplex (Servidor $\leftrightarrow$ Frontend Dashboard)

El endpoint `/ws` difunde en tiempo real eventos tipificados hacia la interfaz web:

1. **Evento de Telemetría Periódica:**
```json
{
  "tipo": "telemetria_arduino",
  "datos": {
    "conectado": true,
    "c1": 1,
    "c2": 0,
    "d1": 6,
    "d2": 28,
    "humo": 132,
    "temp": 24.5,
    "alarma": 0
  }
}
```

2. **Evento de Acceso Vehicular:**
```json
{
  "tipo": "vehiculo_entrada",
  "datos": {
    "placa": "529-TBD",
    "foto_url": "/capturas/entrada_20261019_121530.jpg",
    "origen": "camara_ip",
    "registro": {"id": 15, "estado": "DENTRO"}
  }
}
```

3. **Evento de Salida y Cobro:**
```json
{
  "tipo": "vehiculo_salida",
  "datos": {
    "placa": "529-TBD",
    "foto_url": "/capturas/salida_20261019_124530.jpg",
    "liquidacion": {
      "minutos": 30,
      "tarifa_minuto": 0.50,
      "monto_total": 15.00,
      "estado": "SALIÓ"
    }
  }
}
```

---

### 9.4 Esquema de Base de Datos Relacional SQLite (Modelo ACID)

El archivo `backend/data/parking.db` implementa la estructura formal de persistencia:

```sql
-- Tabla 1: Registro histórico y activo de vehículos
CREATE TABLE IF NOT EXISTS registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    placa TEXT NOT NULL,
    hora_ingreso TEXT NOT NULL,
    hora_salida TEXT,
    duracion_minutos INTEGER DEFAULT 0,
    monto_cobrado REAL DEFAULT 0.0,
    foto_entrada TEXT,
    foto_salida TEXT,
    estado TEXT CHECK(estado IN ('DENTRO', 'SALIÓ', 'MANUAL')) NOT NULL DEFAULT 'DENTRO'
);

-- Tabla 2: Estado instantáneo de los cajones físicos
CREATE TABLE IF NOT EXISTS cajones (
    id INTEGER PRIMARY KEY,
    nombre TEXT NOT NULL,
    ocupado INTEGER CHECK(ocupado IN (0, 1)) DEFAULT 0,
    distancia_cm REAL DEFAULT 999.0,
    ultima_actualizacion TEXT
);

-- Tabla 3: Bitácora de telemetría y seguridad ambiental
CREATE TABLE IF NOT EXISTS telemetria_ambiental (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    marca_tiempo TEXT NOT NULL,
    nivel_humo INTEGER NOT NULL,
    temperatura REAL NOT NULL,
    alarma_activa INTEGER NOT NULL
);

-- Inserción inicial de cajones físicos
INSERT OR IGNORE INTO cajones (id, nombre, ocupado, distancia_cm) VALUES 
(1, 'Cajón 1 (A-01)', 0, 999.0),
(2, 'Cajón 2 (A-02)', 0, 999.0);
```

---

## 10. MANEJO DE SITUACIONES EXCEPCIONALES Y TOLERANCIA A FALLOS

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                 MATRIZ DE FALLOS Y MECANISMOS DE RESILIENCIA                │
└─────────────────────────────────────────────────────────────────────────────┘
```

| Evento de Falla | Detección / Síntoma | Respuesta y Mitigación Automática del Sistema |
| :--- | :--- | :--- |
| **Cámara IP Offline o Caída de Batería** | `requests.exceptions.ConnectTimeout` ($> 3\text{ s}$) | El sistema conmuta automáticamente a la carpeta de reserva `pruebas/imagenes_placas/` o asigna placa de contingencia `BOL-TEST`, garantizando la apertura sin bloquear el tránsito. |
| **Desconexión Wi-Fi del ESP32** | `WiFi.status() != WL_CONNECTED` | El ESP32 reintenta 25 veces. Si falla, levanta su propio punto de acceso `ESP32_PARKING_SETUP` ($192.168.4.1$) y activa el modo de configuración por Monitor Serie para recuperar la red en caliente. |
| **Pérdida de Comunicación Laptop $\leftrightarrow$ ESP32** | Timeout de solicitud HTTP ($2\text{ s}$) | El ESP32 mantiene las barreras cerradas por seguridad física y permite la operación de emergencia vía el Monitor Serie USB o pulsador físico. |
| **Vehículo se Retira sin Ingresar** | El sensor de entrada retorna $d \ge 4\text{ cm}$ antes del comando de barrera | Se anula el ciclo de apertura del servo, evitando aperturas en vacío de la barrera. |
| **Obstáculo en Descenso de Barrera** | Vehículo detenido bajo el pórtico | El sensor de despeje detecta presencia y re-ejecuta la maniobra de apertura para evitar colisión mecánica con el techo del automóvil. |
| **Lectura Ultrasónica Fuera de Rango ($0\,\mu\text{s}$)** | `pulseIn()` retorna 0 por rebote acústico ciego | La función `medirDistancia()` asigna un valor seguro de $999\text{ cm}$ para prevenir falsas detecciones por ruido. |
| **Falla en el Cable Serial del Arduino** | `serial.SerialException` en `serial_reader.py` | El hilo de recepción en FastAPI intenta la auto-reconexión cíclica cada 2 segundos y el dashboard muestra el indicador de desconexión del Arduino. |
| **Concentración Peligrosa de Humo / Gas** | Lectura analógica MQ-2 $\ge 400$ | Activación autónoma instantánea del Buzzer local en el Arduino Uno ($< 1\text{ ms}$) y alarma general en Dashboard. |

---

## 11. RECOMENDACIONES DE MONTAJE FÍSICO Y BUENAS PRÁCTICAS ELÉCTRICAS

1. **Uso de Servomotores de 360°:**
   Al ser servomotores de rotación continua, el ajuste de la constante `PARADA = 90` debe verificarse físicamente sin carga. Si el servo exhibe un leve zumbido o giro residual en reposo, ajustar dicho valor entre 88 y 92 en el firmware.
2. **Desacoplo de Señales de Control PWM:**
   Los cables de señal de los servos (GPIO 18 y GPIO 19) deben mantenerse apartados físicamente de los cables de retorno de los pulsos *Echo* de los sensores ultrasónicos para impedir inducción de ruido electromagnético parásito.
3. **Resistencias Limitadoras de LEDs:**
   Cada uno de los 4 LEDs indicadores en el Arduino Uno cuenta con su resistencia dedicada de $5.1\text{ k}\Omega$. Esto limita el consumo por pin a $\approx 0.7\text{ mA}$, garantizando que el consumo total del microcontrolador ATmega328P se mantenga ínfimo ($< 5\text{ mA}$ en salidas lógicas).
4. **Soporte Rígido para Cámaras IP:**
   Los dispositivos móviles que funcionan como cámaras IP deben montarse en trípodes o soportes fijos orientados a $45^\circ$ respecto al eje de avance del vehículo. La vibración o el movimiento de la cámara es el factor que más degrada el contraste en el reconocimiento OCR.
5. **Calibración Lumínica:**
   Se recomienda iluminación LED blanca difusa frontal sobre el área de captura para evitar sombras chinescas o destellos especulares en las placas plastificadas.

---

## 12. PLAN DE PRUEBAS Y VALIDACIÓN EXPERIMENTAL DE PLAZOS

Para la homologación formal de la entrega ante el tribunal de evaluación de la asignatura, se establece el siguiente banco de 8 ensayos cuantitativos:

| No. | Ensayo Experimental | Metodología de Medición | Criterio de Aceptación (Pasa / Falla) |
| :--- | :--- | :--- | :--- |
| **P01** | **Medición de WCET real de tareas en ESP32** | Función `micros()` antes y después de cada bloque de tarea. | $C_i^{\text{medido}} \le C_i^{\text{planificado}}$ de la Tabla 6.2. |
| **P02** | **Medición de WCET real en Arduino Uno** | Marcadores de tiempo con `micros()` y emisión por puerto serial. | $C_i^{\text{medido}} \le C_i^{\text{planificado}}$ de la Tabla 6.3. |
| **P03** | **Latencia End-to-End de Ingreso Vehicular** | Registro de timestamp desde detección de sensor hasta apertura de servo. | Tiempo total $\le 1.0\text{ segundo}$ (10 de 10 pruebas consecutivas). |
| **P04** | **Latencia de Salida con Liquidación y Cobro** | Registro de timestamp desde sensor de salida hasta apertura y reporte en BD. | Tiempo total $\le 1.2\text{ segundos}$ con registro íntegro en `parking.db`. |
| **P05** | **Tiempo de Reacción de Alarma de Humo** | Inyección de gas/humo de prueba en cámara del sensor MQ-2. | Sonido del Buzzer activo en $\le 5\text{ ms}$ tras superar el umbral 400. |
| **P06** | **Validación de Supresión de Eco Cruzado** | Muestreo simultáneo de Cajón 1 y Cajón 2 con vehículos a distancias variables. | 0 falsos positivos de ocupación cruzada en 50 ciclos continuos. |
| **P07** | **Prueba de Recuperación de Conexión Wi-Fi** | Apagado y encendido del router Wi-Fi durante la operación en vivo. | Reconexión automática del ESP32 sin bloqueo de la máquina de estados. |
| **P08** | **Comprobación de Tolerancia a Pérdida de Cámara** | Desconexión intencional del celular emisor de video durante un acceso. | Conmutación elegante a muestra de prueba y registro sin caída del servidor. |

---

## 13. CONCLUSIONES DE LA PLANIFICACIÓN

1. **Determinismo y Separación de Dominios:** La segregación física entre el nodo de acceso perimetral (**ESP32**) y el nodo de seguridad y plazas (**Arduino Uno**) garantiza que las tareas de tiempo real duro no compitan por recursos con los protocolos de red ni con la inferencia de visión artificial.
2. **Viabilidad Matemática Demostrada:** Tanto el ESP32 ($U = 13.77\%$) como el Arduino Uno ($U = 6.40\%$) operan muy por debajo de la cota de Liu & Layland ($72.4\%$), lo cual asegura matemáticamente que ninguna tarea sobrepasará su plazo de terminación ($Slack > 0$).
3. **Alto Desempeño Operativo:** La sustitución de modelos de visión pesados no optimizados por el motor nativo acelerado de Windows Media OCR reduce la latencia de inferencia de 15 segundos a **menos de 200 milisegundos**, permitiendo una experiencia de usuario fluida, robusta y con fidelidad a las demandas reales de la ingeniería de control perimetral.

---
*Fin del Documento de Planificación de Sistema de Tiempo Real.*  
*SmartPark RealTime IoT - Versión Definitiva 3.0*
