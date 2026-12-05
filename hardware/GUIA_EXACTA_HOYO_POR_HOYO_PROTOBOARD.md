# 📍 Guía de Conexión Exacta Hoyo por Hoyo en la Protoboard (400 Puntos)

Esta guía te da las **coordenadas exactas agujero por agujero** en tu protoboard de 400 puntos para que conectes todo sin que ningún cable se cruce, quede encima de otro o haga falso contacto.

---

## 🧭 Orientación y Nomenclatura de tu Protoboard

Coloca tu protoboard verticalmente frente a ti (exactamente como en la foto):
* **Riel Izquierdo:**
  * Columna Roja con signo `+`: **5V Potencia** (Cargador Tecno Spark).
  * Columna Azul con signo `-`: **Tierra Común (GND)**.
* **Riel Derecho:**
  * Columna Roja con signo `+`: **5V Lógica** (Arduino Uno pin 5V).
  * Columna Azul con signo `-`: **Tierra Común (GND)**.
* **Zona Central:**
  * Filas del **1 al 30**.
  * Columnas **`a - b - c - d - e`** a la izquierda de la zanja central.
  * Columnas **`f - g - h - i - j`** a la derecha de la zanja central.

> [!IMPORTANT]
> **REGLA DE CONEXIÓN DE UNA PROTOBOARD:**
> Todos los agujeros de una misma fila y mismo lado (por ejemplo `a1, b1, c1, d1, e1`) están **unidos por debajo**. Si colocas una pata en `a1` y otra en `b1`, están tocándose eléctricamente.

---

## ⚡ PASO 0: Los Rieles y el Puente de Tierra Obligatorio

Antes de poner cualquier sensor, alimenta los rieles:

| De dónde sale | Hacia qué hoyo exacto de la Protoboard | Función / Color de cable recomendado |
| :--- | :--- | :--- |
| Cable Rojo (+) del Cargador Tecno | **Riel Izquierdo `+`** (cualquier hoyo rojo) | 5V para Servos y Sensores ESP32 |
| Cable Negro/Café (-) del Cargador Tecno | **Riel Izquierdo `-`** (cualquier hoyo azul) | Tierra negativa del cargador |
| Hembrilla **5V** del Arduino Uno | **Riel Derecho `+`** (cualquier hoyo rojo) | 5V para LEDs, Humo, Buzzer y Cajones |
| Hembrilla **GND** del Arduino Uno | **Riel Derecho `-`** (cualquier hoyo azul) | Tierra del Arduino Uno |
| **PUENTE DE TIERRA COMÚN:** | Del **Riel Izquierdo `-`** al **Riel Derecho `-`** | **Cable Negro** (Une ambas tierras) |
| Pin **GND** de tu ESP32 | Al **Riel Izquierdo `-`** | **Cable Negro** (Tierra del ESP32) |

---

## 🛡️ PASO 1: Los 2 Divisores de Voltaje (Protección del ESP32)
*Usamos 4 resistencias de 5.1k para reducir los 5V de los pines Echo a ~2.5V seguros.*

### Divisor 1: Sensor de Entrada (Pines 1 al 3 lado izquierdo `a-e`)
1. **Resistencia 1 (5.1k):**
   * Pata A: Colocar en hoyo **`b1`**.
   * Pata B: Colocar en hoyo **`b2`**.
2. **Resistencia 2 (5.1k):**
   * Pata A: Colocar en hoyo **`c2`**.
   * Pata B: Colocar en el **Riel Izquierdo `-`** (GND).
3. **Cables Jumper:**
   * Cable desde el pin **Echo del Ultrasónico Entrada** ➔ Colocar en hoyo **`a1`**.
   * Cable desde hoyo **`d2`** ➔ Conectar al pin **`TX2`** de tu ESP32.

### Divisor 2: Sensor de Salida (Pines 4 al 6 lado izquierdo `a-e`)
1. **Resistencia 3 (5.1k):**
   * Pata A: Colocar en hoyo **`b4`**.
   * Pata B: Colocar en hoyo **`b5`**.
2. **Resistencia 4 (5.1k):**
   * Pata A: Colocar en hoyo **`c5`**.
   * Pata B: Colocar en el **Riel Izquierdo `-`** (GND).
3. **Cables Jumper:**
   * Cable desde el pin **Echo del Ultrasónico Salida** ➔ Colocar en hoyo **`a4`**.
   * Cable desde hoyo **`d5`** ➔ Conectar al pin **`D4`** de tu ESP32.

---

## 🚗 PASO 2: Conexión de los 2 Servomotores de 360° (Barreras)

Los servos traen conectores hembra de 3 cables juntos (Naranja/Rojo/Marrón). Insertamos pines macho o jumpers hacia estas filas:

### Servo 1: Barrera de Entrada (Fila 8)
* **Cable Naranja (Señal):** Conectar al hoyo **`a8`**. Desde el hoyo **`b8`** sacar un jumper al pin **`D18`** del ESP32.
* **Cable Rojo (5V Potencia):** Conectar al hoyo **`c8`**. Desde el hoyo **`d8`** sacar un jumper al **Riel Izquierdo `+`**.
* **Cable Marrón/Negro (GND):** Conectar al hoyo **`e8`**. Desde hoyo adyacente sacar un jumper al **Riel Izquierdo `-`**.

### Servo 2: Barrera de Salida (Fila 10)
* **Cable Naranja (Señal):** Conectar al hoyo **`a10`**. Desde el hoyo **`b10`** sacar un jumper al pin **`D19`** del ESP32.
* **Cable Rojo (5V Potencia):** Conectar al hoyo **`c10`**. Desde el hoyo **`d10`** sacar un jumper al **Riel Izquierdo `+`**.
* **Cable Marrón/Negro (GND):** Conectar al hoyo **`e10`**. Desde hoyo adyacente sacar un jumper al **Riel Izquierdo `-`**.

---

## 🚦 PASO 3: Los 4 LEDs Indicadores de Parqueo (Cajón 1 y Cajón 2)
*Los LEDs tienen una pata larga (+ Ánodo) y una pata corta (- Cátodo con corte plano).*

### Cajón 1: LEDs Verde y Rojo (Lado Izquierdo filas 12 a 17)
1. **LED Verde 1 (Libre):**
   * Pata Larga (+): Insertar en hoyo **`a12`**. Desde **`b12`** sacar un jumper a la hembrilla **D4** del Arduino.
   * Pata Corta (-): Insertar en hoyo **`a13`**.
   * **Resistencia 5.1k:** Pata A en hoyo **`b13`**, Pata B al **Riel Derecho `-`** (GND).
2. **LED Rojo 1 (Ocupado):**
   * Pata Larga (+): Insertar en hoyo **`a15`**. Desde **`b15`** sacar un jumper a la hembrilla **D5** del Arduino.
   * Pata Corta (-): Insertar en hoyo **`a16`**.
   * **Resistencia 5.1k:** Pata A en hoyo **`b16`**, Pata B al **Riel Derecho `-`** (GND).

### Cajón 2: LEDs Verde y Rojo (Lado Derecho filas 12 a 17)
1. **LED Verde 2 (Libre):**
   * Pata Larga (+): Insertar en hoyo **`j12`**. Desde **`i12`** sacar un jumper a la hembrilla **D8** del Arduino.
   * Pata Corta (-): Insertar en hoyo **`j13`**.
   * **Resistencia 5.1k:** Pata A en hoyo **`i13`**, Pata B al **Riel Derecho `-`** (GND).
2. **LED Rojo 2 (Ocupado):**
   * Pata Larga (+): Insertar en hoyo **`j15`**. Desde **`i15`** sacar un jumper a la hembrilla **D9** del Arduino.
   * Pata Corta (-): Insertar en hoyo **`j16`**.
   * **Resistencia 5.1k:** Pata A en hoyo **`i16`**, Pata B al **Riel Derecho `-`** (GND).

---

## 📡 PASO 4: Los 4 Sensores Ultrasónicos (HC-SR04)
*Como tus jumpers son largos (20 cm), puedes colocarlos en la maqueta y conectar sus 4 cables así:*

### 1. Sensor Entrada (Vía ESP32):
* **VCC:** Cable jumper hacia **Riel Izquierdo `+`** (5V Tecno).
* **GND:** Cable jumper hacia **Riel Izquierdo `-`** (Tierra).
* **Trig:** Cable jumper directo a la patita **`D5`** del ESP32.
* **Echo:** Cable jumper al hoyo **`a1`** de la protoboard (entra al Divisor 1).

### 2. Sensor Salida (Vía ESP32):
* **VCC:** Cable jumper hacia **Riel Izquierdo `+`** (5V Tecno).
* **GND:** Cable jumper hacia **Riel Izquierdo `-`** (Tierra).
* **Trig:** Cable jumper directo a la patita **`RX2`** del ESP32.
* **Echo:** Cable jumper al hoyo **`a4`** de la protoboard (entra al Divisor 2).

### 3. Sensor Cajón 1 (Vía Arduino Uno):
* **VCC:** Cable jumper hacia **Riel Derecho `+`** (5V Arduino).
* **GND:** Cable jumper hacia **Riel Derecho `-`** (Tierra).
* **Trig:** Cable jumper directo a la hembrilla **D2** del Arduino Uno.
* **Echo:** Cable jumper directo a la hembrilla **D3** del Arduino Uno.

### 4. Sensor Cajón 2 (Vía Arduino Uno):
* **VCC:** Cable jumper hacia **Riel Derecho `+`** (5V Arduino).
* **GND:** Cable jumper hacia **Riel Derecho `-`** (Tierra).
* **Trig:** Cable jumper directo a la hembrilla **D6** del Arduino Uno.
* **Echo:** Cable jumper directo a la hembrilla **D7** del Arduino Uno.

---

## 🚨 PASO 5: Sensores Ambientales y Buzzer (Filas 22 a 30)

### 1. Sensor de Humo (MQ-2) (Filas 21 a 23 lado derecho `f-j`)
* Pin **VCC** del módulo: Al **Riel Derecho `+`**.
* Pin **GND** del módulo: Al **Riel Derecho `-`**.
* Pin **A0** (Salida analógica): Conectar al hoyo **`f22`**. Desde **`g22`** sacar un jumper directo a la hembrilla **`A0`** del Arduino.

### 2. Sensor de Temperatura (Filas 24 a 26 lado derecho `f-j`)
* Pin **VCC**: Al **Riel Derecho `+`**.
* Pin **GND**: Al **Riel Derecho `-`**.
* Pin **Señal / Vout**: Conectar al hoyo **`f25`**. Desde **`g25`** sacar un jumper directo a la hembrilla **`A1`** del Arduino.

### 3. Buzzer Activo (Filas 28 y 29 lado derecho `f-j`)
* Pata Larga (+): Insertar en hoyo **`f28`**. Desde **`g28`** sacar un jumper a la hembrilla **D11** del Arduino.
* Pata Corta (-): Insertar en hoyo **`f29`**. Desde **`g29`** sacar un jumper al **Riel Derecho `-`** (Tierra).

---

## 📋 Resumen Visual de Filas Usadas (Cero Cruces)

```text
Fila 1-3 (Izq):   Divisor Voltaje 1 (Echo Entrada -> TX2 ESP32)
Fila 4-6 (Izq):   Divisor Voltaje 2 (Echo Salida  -> D4 ESP32)
Fila 8   (Izq):   Conector Servo Barrera Entrada (D18)
Fila 10  (Izq):   Conector Servo Barrera Salida  (D19)
Fila 12-14 (Izq): LED Verde Cajón 1 (D4 Arduino) con su R 5.1k
Fila 15-17 (Izq): LED Rojo Cajón 1 (D5 Arduino) con su R 5.1k
Fila 12-14 (Der): LED Verde Cajón 2 (D8 Arduino) con su R 5.1k
Fila 15-17 (Der): LED Rojo Cajón 2 (D9 Arduino) con su R 5.1k
Fila 22   (Der):  Señal Sensor Humo -> Pin A0 Arduino
Fila 25   (Der):  Señal Sensor Temperatura -> Pin A1 Arduino
Fila 28-29 (Der): Buzzer Activo -> Pin D11 Arduino
```

¡Siguiendo esta lista hoyo por hoyo, tu protoboard quedará impecable, limpia, sin cables enredados y funcionando al primer intento!
