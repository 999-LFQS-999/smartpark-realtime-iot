# 🧪 Instrucciones para las Pruebas de Hardware

Esta guía te explica cómo probar por separado el hardware de tu **Arduino Uno** y de tu **ESP32** usando el Monitor Serie de Arduino IDE antes de conectar el software del servidor.

---

## 🔌 Respuesta a tu duda de alimentación:
> **"¿Habrá problemas de conectar los 2 dispositivos (Arduino y ESP32) desde la misma computadora y el cargador conectado?"**

**RESPUESTA: ¡NO hay ningún problema! Es 100% seguro y es la forma correcta.**
* Tu laptop alimentará la lógica del Arduino por un puerto USB (5V USB).
* Tu laptop alimentará la lógica del ESP32 por otro puerto USB (5V USB).
* El cargador Tecno Spark 30 alimentará la fuerza de los motores (5V Potencia).
* Como el **cable negro une todas las tierras (GND común)**, todo el circuito comparte el mismo nivel de referencia de 0V.
* **La única regla de oro:** El cable positivo rojo del cargador Tecno NO debe tocar los pines de 5V ni 3.3V de las placas; solo debe alimentar los rieles rojos de los servos y sensores.

---

## 1. Prueba de Hardware del Arduino Uno

1. Conecta el cable USB del **Arduino Uno** a tu laptop.
2. Abre en Arduino IDE el archivo:
   👉 **[hardware/test_arduino/test_arduino.ino](file:///hardware/test_arduino/test_arduino.ino)**
3. En Arduino IDE selecciona:
   * **Placa:** *Arduino Uno*
   * **Puerto:** El puerto COM de tu Arduino.
4. Presiona el botón **Subir** (flecha derecha).
5. Abre el **Monitor Serie** (`Ctrl + Shift + M`) y asegúrate de que la velocidad abajo a la derecha esté en **`9600 baud`**.
6. **¿Qué verás suceder automáticamente?**
   * Encenderá en secuencia: LED Verde 1 ➔ LED Rojo 1 ➔ LED Verde 2 ➔ LED Rojo 2.
   * El buzzer dará un pitido corto de confirmación.
   * En la pantalla empezará a mostrar en tiempo real la distancia del Cajón 1, Cajón 2, Humo y Temperatura.
   * **Pasa tu mano frente a los sensores ultrasónicos:** cuando tu mano esté a menos de 8 cm, el LED verde se apagará y el rojo se encenderá.

---

## 2. Prueba de Hardware del ESP32

1. Conecta el cable USB-C de tu **ESP32** a otro puerto de tu laptop.
2. Enchufa el cargador Tecno Spark a la toma de corriente para energizar los servos.
3. Abre en Arduino IDE el archivo:
   👉 **[hardware/test_esp32/test_esp32.ino](file:///hardware/test_esp32/test_esp32.ino)**
4. En Arduino IDE selecciona:
   * **Placa:** *DOIT ESP32 DEVKIT V1* (o *ESP32 Dev Module*).
   * **Puerto:** El puerto COM correspondiente al ESP32.
5. Presiona **Subir** (recuerda presionar el botón *BOOT* 2 segundos si dice `Connecting...`).
6. Abre el **Monitor Serie** y pon la velocidad en **`115200 baud`**.
7. **¿Qué funciones incluye para verificar?**
   * Los servomotores arrancan inmediatamente en **FRENO TOTAL (Stop = 90)** para evitar movimientos bruscos.
   * El LED azul parpadeará 3 veces.
   * Verás la distancia de los dos sensores ultrasónicos (Entrada y Salida con divisores de 5.1k).
   * **Prueba de Servos:** En la barra superior del monitor serie, escribe el número **`1`** y dale a Enviar: el servo de entrada girará suavemente hacia adelante y reversa por 350 milisegundos y volverá a frenar. Escribe **`2`** para probar el servo de salida.
