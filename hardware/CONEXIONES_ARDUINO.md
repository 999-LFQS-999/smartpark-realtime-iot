# Guía de Conexiones: Arduino Uno (Monitor de Cajones y Sensores Ambientales)

Esta guía detalla la conexión para tu **Arduino Uno R3 (SMD)** visto en la fotografía.
El Arduino Uno se conecta mediante su cable USB tipo B azul/plateado a la laptop, la cual le suministra energía y lee la telemetría por puerto Serial.

> [!TIP]
> Si buscas el mapa hoyo por hoyo con coordenadas exactas (`a1`, `b2`, etc.) en la protoboard para evitar cables cruzados, consulta: **[hardware/GUIA_EXACTA_HOYO_POR_HOYO_PROTOBOARD.md](file:///e:/Git%20Hub/TiempoReal/hardware/GUIA_EXACTA_HOYO_POR_HOYO_PROTOBOARD.md)**.

---

## 1. Conexión Directa a las Hembrillas del Arduino Uno

Puedes conectar tus cables jumper directamente en las hembrillas hembra de tu Arduino Uno:

| Componente | Pin del Componente | Pin en Arduino Uno | Tipo de Cable |
| :--- | :--- | :--- | :--- |
| **Ultrasónico Cajón 1 (HC-SR04)** | VCC | **Pin 5V** (Hembrilla POWER o Riel Protoboard) | Jumper a 5V |
| | GND | **Pin GND** (Hembrilla POWER) | Jumper a Tierra |
| | Trig | **Pin Digital 2** | Directo a hembrilla D2 |
| | Echo | **Pin Digital 3** | Directo a hembrilla D3 |
| **LEDs Cajón 1** | Ánodo (+) LED Verde 1 | **Pin Digital 4** (en serie con R 5.1k) | Libre = Encendido |
| | Ánodo (+) LED Rojo 1 | **Pin Digital 5** (en serie con R 5.1k) | Ocupado = Encendido |
| | Cátodos (-) ambos LEDs | **GND** | Directo al riel negativo |
| **Ultrasónico Cajón 2 (HC-SR04)** | VCC | **Pin 5V** | Jumper a 5V |
| | GND | **Pin GND** | Jumper a Tierra |
| | Trig | **Pin Digital 6** | Directo a hembrilla D6 |
| | Echo | **Pin Digital 7** | Directo a hembrilla D7 |
| **LEDs Cajón 2** | Ánodo (+) LED Verde 2 | **Pin Digital 8** (en serie con R 5.1k) | Libre = Encendido |
| | Ánodo (+) LED Rojo 2 | **Pin Digital 9** (en serie con R 5.1k) | Ocupado = Encendido |
| | Cátodos (-) ambos LEDs | **GND** | Directo al riel negativo |
| **Sensor de Humo (MQ-2)** | VCC | **Pin 5V** | Alimentación 5V |
| | GND | **Pin GND** | Tierra |
| | A0 (Salida Analógica) | **Pin Analógico A0** | Hembrilla A0 (Fila ANALOG IN) |
| **Sensor de Temperatura** | VCC | **Pin 5V** | Alimentación 5V |
| | GND | **Pin GND** | Tierra |
| | Señal / Vout | **Pin Analógico A1** | Hembrilla A1 (Fila ANALOG IN) |
| **Buzzer Activo** | Patita Positiva (+) | **Pin Digital 11** | Hembrilla D11 |
| | Patita Negativa (-) | **Pin GND** | Directo al riel negativo |

> [!TIP]
> Tu Arduino Uno tiene un bloque extra de pines macho de color negro junto a la zona analógica que ofrece pines duplicados de **5V y GND**. Puedes usarlos para alimentar los sensores de parqueo sin necesidad de llenar la protoboard.
