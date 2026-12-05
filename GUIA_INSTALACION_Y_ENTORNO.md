# 🧪 Guía Completa de Laboratorio: Entorno Virtual (.venv), Instalación y Dependencias

Esta guía paso a paso te explica cómo preparar tu **"Laboratorio de Desarrollo"** desde cero en Windows, aislando las librerías en un entorno virtual (`.venv`) para que tu sistema operativo se mantenga limpio y el proyecto funcione de forma 100% reproducible.

---

## 📑 Índice de Contenidos

1. [¿Qué es un Entorno Virtual (.venv) y por qué usarlo?](#1-qué-es-un-entorno-virtual-venv-y-por-qué-usarlo)
2. [Paso a Paso: Crear y Activar el Entorno Virtual en Windows](#2-paso-a-paso-crear-y-activar-el-entorno-virtual-en-windows)
3. [Instalación de Dependencias de Python](#3-instalación-de-dependencias-de-python)
4. [Instalación y Configuración en Arduino IDE](#4-instalación-y-configuración-en-arduino-ide)
5. [Configuración de la App Móvil (IP Webcam en Android)](#5-configuración-de-la-app-móvil-ip-webcam-en-android)
6. [Cómo Ejecutar el Sistema en Modo Laboratorio](#6-cómo-ejecutar-el-sistema-en-modo-laboratorio)
7. [Solución de Problemas Frecuentes (Troubleshooting)](#7-solución-de-problemas-frecuentes-troubleshooting)

---

## 1. ¿Qué es un Entorno Virtual (.venv) y por qué usarlo?

Un **entorno virtual** es una carpeta aislada (usualmente llamada `.venv`) que contiene su propia copia de Python y su propio gestor de paquetes `pip`.

* **Ventajas clave:**
  * **Cero conflictos:** Si tienes otros proyectos con versiones distintas de FastAPI, Pydantic o Django, no se estorbarán entre sí.
  * **Portabilidad:** Puedes borrar la carpeta `.venv` cuando quieras y volverla a crear en 1 minuto.
  * **Seguridad:** No instalas paquetes a nivel global de tu usuario de Windows.

---

## 2. Paso a Paso: Crear y Activar el Entorno Virtual en Windows

Abre una terminal (**PowerShell** o **Símbolo del Sistema / CMD**) en la carpeta raíz del proyecto `e:\Git Hub\TiempoReal`:

### Paso 2.1: Crear el entorno virtual
Ejecuta el siguiente comando:
```powershell
python -m venv .venv
```
*(Verás que se crea una nueva carpeta oculta llamada `.venv/` en la raíz del proyecto).*

### Paso 2.2: Activar el entorno virtual

* **En PowerShell:**
  ```powershell
  .venv\Scripts\Activate.ps1
  ```
  *(Si PowerShell te muestra un error de "script execution policy", ejecuta una sola vez: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` y vuelve a probar).*

* **En CMD (Símbolo del sistema):**
  ```cmd
  .venv\Scripts\activate.bat
  ```

> [!NOTE]
> Sabrás que el entorno está activo porque al principio de tu línea de comandos aparecerá el prefijo `(.venv)`. Ejemplo:
> `(.venv) PS E:\Git Hub\TiempoReal>`

---

## 3. Instalación de Dependencias de Python

Con el entorno `(.venv)` activo, ejecuta:

### Paso 3.1: Actualizar pip
```powershell
python -m pip install --upgrade pip
```

### Paso 3.2: Instalar las dependencias del backend
```powershell
pip install -r backend/requirements.txt
```

#### Lista detallada de paquetes que se instalarán:
| Paquete | Versión Mínima | Propósito en el Proyecto |
| :--- | :--- | :--- |
| **fastapi** | `>=0.100.0` | Framework web ultrarrápido y asíncrono para la API REST |
| **uvicorn[standard]** | `>=0.23.0` | Servidor ASGI de alto rendimiento con soporte WebSockets |
| **pydantic** | `>=2.0.0` | Validación estricta de esquemas de datos JSON |
| **pyserial** | `>=3.5` | Comunicación serie USB bidireccional con el Arduino Uno |
| **requests** | `>=2.31.0` | Descarga de fotos instantáneas desde IP Webcam (HTTP) |
| **pillow** | `>=10.0.0` | Procesamiento, recorte y compresión de imágenes |
| **aiofiles** | `>=23.2.0` | Lectura y escritura no bloqueante de archivos estáticos |
| **python-multipart** | `>=0.0.6` | Soporte para formularios y carga de archivos |

### Paso 3.3: (Opcional) Motor de IA Avanzado con EasyOCR
El sistema ya incluye un motor de visión inteligente con imágenes de respaldo y validación de matrículas. Si deseas que EasyOCR lea placas reales directamente desde tu CPU o GPU Nvidia, puedes instalarlo con:
```powershell
pip install easyocr
```

---

## 4. Instalación y Configuración en Arduino IDE

Para programar tanto el Arduino Uno como el ESP32 de 30 pines, necesitas [Arduino IDE](https://www.arduino.cc/en/software) (versión 2.0 o superior recomendada).

### A. Para el Arduino Uno:
1. **Driver USB CH340:** Si tu Arduino Uno es genérico (clon económico), asegúrate de tener instalado el driver *CH341SER.EXE* para que Windows reconozca el puerto (ej. `COM3` o `COM4`).
2. En Arduino IDE selecciona:
   * **Placa:** *Arduino Uno*
   * **Puerto:** El puerto COM detectado.
3. Abre el archivo [hardware/arduino_parking/arduino_parking.ino](file:///hardware/arduino_parking/arduino_parking.ino) y pulsa **Subir** (Flecha hacia la derecha).

### B. Para el ESP32 (30 Pines):
1. **Instalar el paquete de placas ESP32:**
   * En Arduino IDE ve a: `Archivo` ➔ `Preferencias`.
   * En **"Gestor de URLs Adicionales de Tarjetas"**, pega la siguiente URL:
     ```text
     https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
     ```
   * Ve a `Herramientas` ➔ `Placa` ➔ `Gestor de Tarjetas`, busca **esp32** por *Espressif Systems* y haz clic en **Instalar**.
2. **Instalar la librería de Servomotores:**
   * Ve a `Herramientas` ➔ `Administrador de Bibliotecas`.
   * Busca: `ESP32Servo` (por Kevin Harrington).
   * Haz clic en **Instalar**.
3. **Selección de Placa en Arduino IDE:**
   * Placa: `DOIT ESP32 DEVKIT V1` (o `ESP32 Dev Module`).
   * Puerto: El puerto COM correspondiente al cable USB del ESP32.
4. Abre [hardware/esp32_parking/esp32_parking.ino](file:///hardware/esp32_parking/esp32_parking.ino) y pulsa **Subir**.

---

## 5. Configuración de la App Móvil (IP Webcam en Android)

Usaremos tu celular como cámara de seguridad y lector de patentes:

1. Ve a la **Google Play Store** en tu celular y descarga la app gratuita: **"IP Webcam"** (desarrollada por Pavel Khlebovich).
2. Conecta tu celular a la **misma red Wi-Fi** donde está tu laptop.
3. Abre la app, baja hasta el final del menú y toca: **"Iniciar servidor"** (Start server).
4. La app encenderá la cámara y en la pantalla del celular verás un texto con la dirección IP local asignada. Ejemplo:
   ```text
   http://192.168.1.50:8080
   ```
5. **URL exacta de la foto para el sistema:**
   Para obtener una foto fija de máxima calidad cada vez que un carro llegue, la URL que debes poner en nuestro sistema es agregándole `/photo.jpg` al final:
   ```text
   http://192.168.1.50:8080/photo.jpg
   ```
   *(Esta URL la puedes ingresar directamente en el botón "⚙️ Ajustes IP" de nuestra interfaz web).*

---

## 6. Cómo Ejecutar el Sistema en Modo Laboratorio

Hemos preparado scripts de automatización para que no tengas que escribir comandos repetitivos:

### Opción A (1 Clic Automático):
Haz doble clic en el archivo:
* **`INICIAR_SISTEMA.bat`**: Este archivo detectará automáticamente si tienes `.venv` creado, lo activará por ti y levantará el servidor en [http://localhost:8000](http://localhost:8000).

### Opción B (Manual desde Terminal):
```powershell
# 1. Entrar a la carpeta raíz
cd "e:\Git Hub\TiempoReal"

# 2. Activar el entorno virtual
.venv\Scripts\Activate.ps1

# 3. Lanzar el servidor FastAPI con recarga en vivo
cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

---

## 7. Solución de Problemas Frecuentes (Troubleshooting)

### ¿El ESP32 no conecta al Wi-Fi o cambió la IP de mi laptop?
* Mantén presionado el botón **BOOT** del ESP32 durante 2 segundos al encenderlo.
* El ESP32 creará una red Wi-Fi llamada: `ESP32_PARKING_SETUP`.
* Conéctate con la clave `admin1234`, abre tu navegador en `http://192.168.4.1` y guarda la nueva IP de tu laptop.

### ¿La cámara del celular da error de Timeout?
* Verifica que tu celular y tu laptop estén en la misma red Wi-Fi.
* Si estás en una red Wi-Fi universitaria o corporativa con aislamiento de clientes (AP Isolation), puedes encender la **Zona Wi-Fi portátil (Hotspot)** de tu celular y conectar tu laptop a la red del celular.

### ¿El sensor de humo marca valores erráticos en frío?
* Los sensores MQ-2 tienen una resistencia calefactora interna. Al encenderlos por primera vez, requieren un precalentamiento de 1 a 2 minutos para que sus lecturas se estabilicen. Es completamente normal.
