# Guía de Conexiones: ESP32 (Adaptada exactamente a tu placa física)

Esta guía está actualizada para tu placa exacta vista en la fotografía: **ESP32 NodeMCU 30 Pines con conector USB Tipo-C y chip CP2102**.

> [!TIP]
> Si buscas el mapa hoyo por hoyo con coordenadas exactas (`a1`, `b2`, etc.) en la protoboard para evitar cables cruzados, consulta: **[hardware/GUIA_EXACTA_HOYO_POR_HOYO_PROTOBOARD.md](file:///e:/Git%20Hub/TiempoReal/hardware/GUIA_EXACTA_HOYO_POR_HOYO_PROTOBOARD.md)**.

---

## 🔍 Correspondencia de Pines (Silkscreen de tu placa)

En tu placa física, los pines GPIO tienen etiquetas específicas serigrafiadas. **Presta especial atención a `TX2` y `RX2`**, ya que son los pines GPIO 17 y 16:

| Función en el Sistema | Pin Físico en tu ESP32 | Etiqueta Serigrafiada en tu Placa | Ubicación en tu Placa |
| :--- | :--- | :--- | :--- |
| **Entrada - Trigger** | GPIO 5 | **`D5`** | Lateral Derecho (pin 8 de arriba hacia abajo) |
| **Entrada - Echo** (Divisor) | GPIO 17 | **`TX2`** | Lateral Derecho (pin 7) |
| **Salida - Trigger** | GPIO 16 | **`RX2`** | Lateral Derecho (pin 6) |
| **Salida - Echo** (Divisor) | GPIO 4 | **`D4`** | Lateral Derecho (pin 5) |
| **Servo Entrada (360°)** | GPIO 18 | **`D18`** | Lateral Derecho (pin 9) |
| **Servo Salida (360°)** | GPIO 19 | **`D19`** | Lateral Derecho (pin 10) |
| **Tierra (GND Común)** | GND | **`GND`** | Lateral Derecho (abajo, junto a D15 y 3V3) |
| **Alimentación ESP32 (Vin)** | Vin (5V) | **`VIN`** | Lateral Izquierdo (abajo, pin de la esquina) |

> [!NOTE]
> **¡Todos tus pines de control están en el mismo lateral derecho!** Esto te facilita enormemente el cableado para que no tengas cables cruzando por encima de la placa.

---

## ⚡ 1. Diagrama de Conexión de Sensores Ultrasónicos (HC-SR04)

### Sensor Entrada:
1. **VCC:** Conectar al riel positivo de 5V (Cargador Tecno).
2. **GND:** Conectar al riel negativo (GND común).
3. **Trig:** Directo al pin **`D5`** del ESP32.
4. **Echo:** **Pasa por el divisor de voltaje** (para proteger el ESP32):
   * Del pin `Echo` sale a una resistencia de **5.1k**.
   * Del otro extremo de la resistencia sale un cable al pin **`TX2`** del ESP32.
   * De ese mismo punto medio, conectas una segunda resistencia de **5.1k** hacia el riel negativo (GND).

### Sensor Salida:
1. **VCC:** Riel positivo de 5V (Cargador Tecno).
2. **GND:** Riel negativo (GND común).
3. **Trig:** Directo al pin **`RX2`** del ESP32.
4. **Echo:** **Pasa por el divisor de voltaje**:
   * Del pin `Echo` a una resistencia de **5.1k**.
   * Del punto medio hacia el pin **`D4`** del ESP32.
   * Del punto medio, una segunda resistencia de **5.1k** hacia GND.

---

## 🚗 2. Conexión de los 2 Servomotores de 360 Grados

Los servomotores consumen corriente que el ESP32 no puede suministrar por sí solo. Por eso van al cargador Tecno Spark 30:

### Servomotor Barrera Entrada:
* **Cable Rojo (+):** Al riel positivo de 5V (Cargador Tecno).
* **Cable Café o Negro (-):** Al riel negativo (GND común).
* **Cable Naranja o Amarillo (Señal):** Directo al pin **`D18`** del ESP32.

### Servomotor Barrera Salida:
* **Cable Rojo (+):** Al riel positivo de 5V (Cargador Tecno).
* **Cable Café o Negro (-):** Al riel negativo (GND común).
* **Cable Naranja o Amarillo (Señal):** Directo al pin **`D19`** del ESP32.

---

## ⚠️ Regla de Oro: Tierra Común (GND)
El pin **`GND`** del ESP32 **DEBE** estar conectado con un cable negro al riel negativo donde están conectados los cables cafés/negros de los servos y los sensores. Sin esta tierra unida, la señal de los servos no funciona.
