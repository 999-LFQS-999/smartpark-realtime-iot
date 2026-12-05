# Mapa Maestro de la Protoboard (400 Puntos)

Este mapa está adaptado a la **disposición física exacta de tu fotografía**, donde tu protoboard de 400 puntos está orientada verticalmente con:
* **Riel de Alimentación Izquierdo:** Línea Roja (`+`) y Línea Azul (`-`).
* **Riel de Alimentación Derecho:** Línea Roja (`+`) y Línea Azul (`-`).
* **Columnas Centrales:** `a - b - c - d - e` (lado izquierdo) y `f - g - h - i - j` (lado derecho), filas del 1 al 30.

---

## 💡 Consejo de Ensamblaje Profesional (Visto en tu foto)
Tu ESP32 y tu Arduino Uno **deben quedarse fuera de la protoboard sobre la mesa** (tal como los tienes colocados en la foto).
* **¿Por qué?** Si incrustas el ESP32 en la protoboard de 400 pines, sus 30 pines taparán prácticamente todos los agujeros útiles y no te quedará espacio para los 4 sensores, los LEDs y las resistencias.
* Conectarás cables jumper macho-hembra o macho-macho desde las placas hacia la protoboard. ¡Así te queda el 100% de la protoboard libre y organizada!

---

## 🗺️ Mapa de Distribución en la Protoboard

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
 5 │                       │                                   │                       │ 5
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

---

## ⚡ Conexión de los Rieles de Alimentación

1. **Riel Izquierdo (Potencia de Motores y Sensores ESP32):**
   * **Línea Roja (`+`):** Conectar el cable positivo de 5V del cargador Tecno Spark.
   * **Línea Azul (`-`):** Conectar el cable negativo (GND) del cargador Tecno Spark.
2. **Riel Derecho (Lógica y Sensores de Arduino):**
   * **Línea Roja (`+`):** Conectar a la hembrilla **5V** del Arduino Uno.
   * **Línea Azul (`-`):** Conectar a la hembrilla **GND** del Arduino Uno.
3. **EL PUENTE OBLIGATORIO DE TIERRA COMÚN:**
   * Conecta un cable jumper negro entre el **Riel Azul Izquierdo** y el **Riel Azul Derecho**.
   * Y desde ese mismo riel azul, conecta un cable negro hacia el pin **`GND`** de tu ESP32.
   * *¿Por qué es indispensable?* Si no unes todas las tierras, las señales de los servos y sensores se vuelven locas o no responden.

---

## ✅ Lista de Chequeo Rápida antes de Enchufar a la Corriente

1. [ ] **¿Están unidos los dos rieles azules (GND) entre sí y al GND del ESP32?** (Sí / No)
2. [ ] **¿Los divisores de voltaje están entre el Echo del sensor y los pines TX2 y D4 del ESP32?** (Sí / No)
3. [ ] **¿Los servos tienen su cable rojo en el riel izquierdo (Cargador Tecno) y NO en el pin de 3.3V del ESP32?** (Sí / No)
4. [ ] **¿El Arduino Uno está conectado a la laptop por su cable USB?** (Sí / No)
