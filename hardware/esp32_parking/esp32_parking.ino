/*
 * =====================================================================
 * SISTEMA DE ESTACIONAMIENTO INTELIGENTE - MÓDULO ESP32 (30 PINES)
 * Control de Acceso, Barreras 360° y Portal Web de IPs Dinámicas
 * =====================================================================
 * Librerías necesarias en Arduino IDE:
 *  - ESP32Servo (por Kevin Harrington) o Servo estándar de ESP32
 *  - Preferences (incluida en el núcleo de ESP32)
 *  - WebServer y HTTPClient (incluidas en el núcleo de ESP32)
 */

#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <ESP32Servo.h>

// --- PINES DE CONTROL (Basados en la serigrafía de tu placa física) ---
// Sensor Ultrasónico Entrada
const int PIN_TRIG_ENTRADA = 5;  // Pin rotulado como 'D5' en tu placa
const int PIN_ECHO_ENTRADA = 17; // Pin rotulado como 'TX2' en tu placa (GPIO 17 con divisor 5.1k)

// Sensor Ultrasónico Salida
const int PIN_TRIG_SALIDA  = 16; // Pin rotulado como 'RX2' en tu placa (GPIO 16)
const int PIN_ECHO_SALIDA  = 4;  // Pin rotulado como 'D4' en tu placa (con divisor 5.1k)

// Servomotores 360° (Rotación continua)
const int PIN_SERVO_ENTRADA = 18; // Pin rotulado como 'D18'
const int PIN_SERVO_SALIDA  = 19; // Pin rotulado como 'D19'
const int PIN_LED_ESTADO    = 2;  // Pin rotulado como 'D2' (LED azul integrado)

// Botón de reset de configuración Wi-Fi (Botón BOOT del ESP32)
const int PIN_BOTON_CONFIG  = 0;

// --- CALIBRACIÓN DE SERVOS 360° (COMPENSACIÓN DE DERIVA Y PARADA) ---
const int PARADA_ENTRADA    = 90;   // Ajusta entre 88-92 si gira lento en reposo
const int PARADA_SALIDA     = 90;   // Ajusta entre 88-92 si gira lento en reposo

const int SERVO_ABRIR_VEL   = 65;   // Velocidad de apertura
const int TIEMPO_ABRIR_MS   = 350;  // 350 ms para levantar 90°
const int SERVO_CERRAR_VEL  = 115;  // Velocidad de cierre
const int TIEMPO_CERRAR_MS  = 385;  // 385 ms para bajar ~98°-100° y compensar inercia

// --- UMBRALES DE DETECCIÓN CALIBRADOS ---
const int UMBRAL_DETECCION_CM = 2;  // A 2 cm o menos detecta vehículo
const int UMBRAL_DESPEJE_CM   = 4;  // A 4 cm o más se considera despejado

// --- OBJETOS GLOBALES ---
Servo servoEntrada;
Servo servoSalida;
Preferences memoria;
WebServer servidorWeb(80);

// --- VARIABLES DE CONFIGURACIÓN DINÁMICA ---
String wifi_ssid     = "";
String wifi_pass     = "";
String server_ip     = "192.168.1.100";
int    server_port   = 8000;

bool modoAP = false;
unsigned long ultimoSensorEntrada = 0;
unsigned long ultimoSensorSalida  = 0;
bool vehiculoEnEsperaEntrada = false;
bool vehiculoEnEsperaSalida  = false;

String leerTextoSerial() {
  while (Serial.available()) Serial.read(); // Purgar residuos previos en buffer
  while (!Serial.available()) { delay(50); }
  String s = Serial.readStringUntil('\n');
  s.trim();
  return s;
}

// --- CONTROL NO BLOQUEANTE DE SERVOS 360° ---
struct ServoTask {
  bool activo;
  unsigned long finMs;
  int parada;
};

ServoTask tareaEntrada = {false, 0, PARADA_ENTRADA};
ServoTask tareaSalida  = {false, 0, PARADA_SALIDA};

// Prototipos
void actualizarServos();
void abrirBarreraEntrada();
void cerrarBarreraEntrada();
void abrirBarreraSalida();
void cerrarBarreraSalida();
long medirDistancia(int trigPin, int echoPin);
void notificarServidor(String endpoint, long distancia);
String escapeHtml(const String& s);
void iniciarModoAP();
void conectarWiFi();
void configurarWiFiPorSerial();
void configurarRutasWeb();

void setup() {
  Serial.begin(115200);
  delay(600);
  Serial.println("\n========================================================");
  Serial.println("         --- INICIANDO ESP32 PARKING ---");
  Serial.println("========================================================");

  pinMode(PIN_TRIG_ENTRADA, OUTPUT);
  pinMode(PIN_ECHO_ENTRADA, INPUT);
  pinMode(PIN_TRIG_SALIDA, OUTPUT);
  pinMode(PIN_ECHO_SALIDA, INPUT);
  pinMode(PIN_LED_ESTADO, OUTPUT);
  pinMode(PIN_BOTON_CONFIG, INPUT_PULLUP);

  // Inicializar servos en posición de reposo (DETENIDOS con calibración individual)
  servoEntrada.attach(PIN_SERVO_ENTRADA);
  servoSalida.attach(PIN_SERVO_SALIDA);
  servoEntrada.write(PARADA_ENTRADA);
  servoSalida.write(PARADA_SALIDA);

  // Cargar credenciales e IPs guardadas en memoria flash NVS
  memoria.begin("parking_cfg", false);
  wifi_ssid   = memoria.getString("ssid", "");
  wifi_pass   = memoria.getString("pass", "");
  server_ip   = memoria.getString("srv_ip", "192.168.1.9"); // IP Laptop por defecto
  server_port = memoria.getInt("srv_port", 8000);

  Serial.println(">> Para configurar Wi-Fi ahora, presiona ENTER o escribe '1'");
  Serial.println(">> Esperando 3 segundos...");
  
  unsigned long t0 = millis();
  bool forzarSerial = false;
  while (millis() - t0 < 3000) {
    if (Serial.available()) {
      forzarSerial = true;
      while (Serial.available()) Serial.read();
      break;
    }
    delay(50);
  }

  // Si se detecta red 5G guardada, advertir y forzar configuración de 2.4G
  if (wifi_ssid.indexOf("5G") >= 0 || wifi_ssid.indexOf("5g") >= 0) {
    Serial.printf("\n⚠️ ATENCIÓN: La red guardada es '%s' (5 GHz).\n", wifi_ssid.c_str());
    Serial.println("   El chip ESP32 NO soporta 5 GHz. Debes conectar a la red 2.4 GHz.");
    forzarSerial = true;
  }

  if (forzarSerial || wifi_ssid == "" || digitalRead(PIN_BOTON_CONFIG) == LOW) {
    configurarWiFiPorSerial();
  } else {
    conectarWiFi();
  }

  configurarRutasWeb();
  servidorWeb.begin();
  Serial.println("[HTTP] Servidor Web ESP32 listo en puerto 80");
}

void loop() {
  actualizarServos();
  servidorWeb.handleClient();

  // Escuchar comando 'WIFI' o '1' por si el usuario quiere reconfigurar en cualquier momento
  if (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();
    if (cmd.equalsIgnoreCase("WIFI") || cmd == "1" || cmd.equalsIgnoreCase("CONFIG")) {
      configurarWiFiPorSerial();
    }
  }

  // Si está en modo portal de configuración, solo parpadea el LED y atiende la web
  if (modoAP) {
    digitalWrite(PIN_LED_ESTADO, (millis() / 300) % 2);
    return;
  }

  unsigned long ahora = millis();

  // 1. Monitoreo Sensor de Entrada
  if (ahora - ultimoSensorEntrada > 300) {
    ultimoSensorEntrada = ahora;
    long distEntrada = medirDistancia(PIN_TRIG_ENTRADA, PIN_ECHO_ENTRADA);
    
    if (distEntrada <= UMBRAL_DETECCION_CM && !vehiculoEnEsperaEntrada) {
      Serial.printf("[ACCESO] Auto detectado en Entrada! Distancia: %ld cm\n", distEntrada);
      vehiculoEnEsperaEntrada = true;
      notificarServidor("/api/vehiculo/llegada_entrada", distEntrada);
    } else if (distEntrada >= UMBRAL_DESPEJE_CM) {
      vehiculoEnEsperaEntrada = false; // Auto ya cruzó o se retiró
    }
  }

  // 2. Monitoreo Sensor de Salida
  if (ahora - ultimoSensorSalida > 300) {
    ultimoSensorSalida = ahora;
    long distSalida = medirDistancia(PIN_TRIG_SALIDA, PIN_ECHO_SALIDA);
    
    if (distSalida <= UMBRAL_DETECCION_CM && !vehiculoEnEsperaSalida) {
      Serial.printf("[ACCESO] Auto detectado en Salida! Distancia: %ld cm\n", distSalida);
      vehiculoEnEsperaSalida = true;
      notificarServidor("/api/vehiculo/llegada_salida", distSalida);
    } else if (distSalida >= UMBRAL_DESPEJE_CM) {
      vehiculoEnEsperaSalida = false;
    }
  }
}

// --- CONTROL DE BARRERAS 360° (NO BLOQUEANTE CON millis) ---
void actualizarServos() {
  unsigned long ahora = millis();
  if (tareaEntrada.activo && (long)(ahora - tareaEntrada.finMs) >= 0) {
    servoEntrada.write(tareaEntrada.parada);
    tareaEntrada.activo = false;
  }
  if (tareaSalida.activo && (long)(ahora - tareaSalida.finMs) >= 0) {
    servoSalida.write(tareaSalida.parada);
    tareaSalida.activo = false;
  }
}

void abrirBarreraEntrada() {
  Serial.println("[SERVO] Abriendo barrera de Entrada...");
  servoEntrada.write(SERVO_ABRIR_VEL);
  tareaEntrada = {true, millis() + TIEMPO_ABRIR_MS, PARADA_ENTRADA};
}

void cerrarBarreraEntrada() {
  Serial.println("[SERVO] Cerrando barrera de Entrada...");
  servoEntrada.write(SERVO_CERRAR_VEL);
  tareaEntrada = {true, millis() + TIEMPO_CERRAR_MS, PARADA_ENTRADA};
}

void abrirBarreraSalida() {
  Serial.println("[SERVO] Abriendo barrera de Salida...");
  servoSalida.write(SERVO_ABRIR_VEL);
  tareaSalida = {true, millis() + TIEMPO_ABRIR_MS, PARADA_SALIDA};
}

void cerrarBarreraSalida() {
  Serial.println("[SERVO] Cerrando barrera de Salida...");
  servoSalida.write(SERVO_CERRAR_VEL);
  tareaSalida = {true, millis() + TIEMPO_CERRAR_MS, PARADA_SALIDA};
}

// --- SENSOR ULTRASÓNICO ---
long medirDistancia(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(4);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  
  long duracion = pulseIn(echoPin, HIGH, 25000);
  if (duracion == 0) return 999;
  return duracion * 0.034 / 2;
}

// --- COMUNICACIÓN CON SERVIDOR EN LAPTOP ---
void notificarServidor(String endpoint, long distancia) {
  if (WiFi.status() != WL_CONNECTED) return;
  
  HTTPClient http;
  String url = "http://" + server_ip + ":" + String(server_port) + endpoint;
  http.begin(url);
  http.setTimeout(2000);
  http.addHeader("Content-Type", "application/json");

  String payload = "{\"distancia\":" + String(distancia) + ",\"nodo\":\"ESP32\",\"ip\":\"" + WiFi.localIP().toString() + "\"}";
  int httpCode = http.POST(payload);
  Serial.printf("[HTTP POST] Enviado a %s | Código: %d\n", url.c_str(), httpCode);
  http.end();
}

// --- GESTIÓN DE RED Y CONFIGURACIÓN DINÁMICA POR SERIAL ---
void configurarWiFiPorSerial() {
  Serial.println("\n========================================================");
  Serial.println("  CONFIGURADOR WI-FI POR MONITOR SERIE - ESP32 PARKING");
  Serial.println("========================================================");
  Serial.println("[REGLA DE HARDWARE] El ESP32 SOLO funciona con redes 2.4 GHz.");
  Serial.println("                    NO elijas redes que digan '5G'.");
  Serial.println("\n[1/3] Escaneando redes Wi-Fi 2.4 GHz disponibles...");

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  delay(150);

  int numRedes = WiFi.scanNetworks();
  if (numRedes == 0) {
    Serial.println("❌ No se detectaron redes. Reintentando...");
    delay(500);
    numRedes = WiFi.scanNetworks();
  }

  if (numRedes == 0) {
    Serial.println("❌ Sigue sin detectar redes. Iniciando Portal Web de respaldo...");
    iniciarModoAP();
    return;
  }

  Serial.printf("✅ Se encontraron %d redes Wi-Fi:\n", numRedes);
  for (int i = 0; i < numRedes; ++i) {
    String nombre = WiFi.SSID(i);
    bool es5G = (nombre.indexOf("5G") >= 0 || nombre.indexOf("5g") >= 0);
    Serial.printf("  [%d] %-25s (Señal: %3d dBm) %s\n", 
      i + 1, 
      nombre.c_str(), 
      WiFi.RSSI(i), 
      es5G ? "❌ [NO ELEGIR - ES 5 GHz]" : "✔️ [COMPATIBLE 2.4 GHz]");
  }

  Serial.println("\n👉 Escribe el NÚMERO de tu red (ejemplo: 1) y presiona ENTER:");
  String sNum = leerTextoSerial();
  int eleccion = sNum.toInt();

  if (eleccion < 1 || eleccion > numRedes) {
    Serial.println("❌ Número no válido. Cancelando.");
    return;
  }

  wifi_ssid = WiFi.SSID(eleccion - 1);
  Serial.printf(">> Red elegida: %s\n", wifi_ssid.c_str());

  if (wifi_ssid.indexOf("5G") >= 0 || wifi_ssid.indexOf("5g") >= 0) {
    Serial.println("⚠️ AVISO: Elegiste una red con '5G' en el nombre. Si no conecta, repite y elige la de 2.4G.");
  }

  Serial.println("\n👉 Escribe la CONTRASEÑA de la red y presiona ENTER (o vacío si no tiene):");
  wifi_pass = leerTextoSerial();

  Serial.printf("\n👉 Escribe la IP de tu Laptop [Presiona ENTER para usar %s]:\n", server_ip.c_str());
  String nuevaIP = leerTextoSerial();
  if (nuevaIP.length() >= 7) {
    server_ip = nuevaIP;
  }

  // Guardar en memoria NVS permanente
  memoria.putString("ssid", wifi_ssid);
  memoria.putString("pass", wifi_pass);
  memoria.putString("srv_ip", server_ip);

  Serial.println("\n💾 ¡Datos guardados en memoria flash! Conectando...");
  conectarWiFi();
}

void iniciarModoAP() {
  modoAP = true;
  WiFi.mode(WIFI_AP);
  WiFi.softAP("ESP32_PARKING_SETUP", "admin1234");
  Serial.println("\n[WIFI AP] Red de respaldo creada: ESP32_PARKING_SETUP");
  Serial.print("[WIFI AP] Puedes entrar desde tu cel a: http://");
  Serial.println(WiFi.softAPIP());
  Serial.println("💡 O escribe 'WIFI' aquí en el Monitor Serie para elegir tu red.");
}

void conectarWiFi() {
  modoAP = false;
  WiFi.mode(WIFI_STA);
  WiFi.begin(wifi_ssid.c_str(), wifi_pass.c_str());
  Serial.printf("\n[WIFI] Conectando a '%s' ...\n", wifi_ssid.c_str());
  
  int intentos = 0;
  while (WiFi.status() != WL_CONNECTED && intentos < 25) {
    delay(500);
    Serial.print(".");
    intentos++;
  }

  if (WiFi.status() == WL_CONNECTED) {
    digitalWrite(PIN_LED_ESTADO, HIGH);
    Serial.println("\n\n🎉 ¡CONECTADO EXITOSAMENTE A TU RED LOCAL!");
    Serial.print("🎯 TU DIRECCIÓN IP DEL ESP32 ES: http://");
    Serial.println(WiFi.localIP());
    Serial.printf("📡 Servidor Laptop configurado en: http://%s:%d\n", server_ip.c_str(), server_port);
    // Auto-registrar IP en la laptop
    notificarServidor("/api/esp32/anunciar", 0);
  } else {
    Serial.println("\n❌ Error de conexión Wi-Fi.");
    if (wifi_ssid.indexOf("5G") >= 0 || wifi_ssid.indexOf("5g") >= 0) {
      Serial.println("⚠️ CAUSA PROBABLE: El ESP32 NO soporta 5 GHz. Conecta a la red de 2.4 GHz.");
    }
    Serial.println("Abriendo configurador por Monitor Serie...");
    configurarWiFiPorSerial();
  }
}

String escapeHtml(const String& s) {
  String out;
  out.reserve(s.length());
  for (size_t i = 0; i < s.length(); i++) {
    char c = s.charAt(i);
    if (c == '&') out += "&amp;";
    else if (c == '<') out += "&lt;";
    else if (c == '>') out += "&gt;";
    else if (c == '"') out += "&quot;";
    else if (c == '\'') out += "&#39;";
    else out += c;
  }
  return out;
}

// --- RUTAS DEL SERVIDOR WEB DEL ESP32 ---
void configurarRutasWeb() {
  // Página de configuración de IPs
  servidorWeb.on("/", HTTP_GET, []() {
    String html = "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Configuración Parking</title>";
    html += "<meta name='viewport' content='width=device-width, initial-scale=1'>";
    html += "<style>body{font-family:sans-serif;background:#121826;color:#fff;padding:20px;text-align:center;}";
    html += "form{max-width:350px;margin:auto;background:#1e293b;padding:25px;border-radius:12px;}";
    html += "input{width:100%;padding:10px;margin:8px 0;border-radius:6px;border:1px solid #334155;background:#0f172a;color:#fff;}";
    html += "button{width:100%;padding:12px;background:#3b82f6;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;margin-top:15px;}</style></head><body>";
    html += "<h2>⚙️ Configuración ESP32 Parking</h2>";
    html += "<form method='POST' action='/guardar'>";
    html += "<label>Red Wi-Fi (SSID):</label><input name='ssid' value='" + escapeHtml(wifi_ssid) + "' required>";
    html += "<label>Contraseña Wi-Fi:</label><input type='password' name='pass' value='' placeholder='Dejar vacío para mantener la actual'>";
    html += "<label>IP Servidor (Laptop):</label><input name='srv_ip' value='" + escapeHtml(server_ip) + "' required>";
    html += "<label>Puerto Servidor:</label><input type='number' name='srv_port' value='" + String(server_port) + "' required>";
    html += "<button type='submit'>💾 Guardar y Conectar</button>";
    html += "</form></body></html>";
    servidorWeb.send(200, "text/html", html);
  });

  // Guardar configuración recibida
  servidorWeb.on("/guardar", HTTP_POST, []() {
    if (servidorWeb.hasArg("ssid")) wifi_ssid = servidorWeb.arg("ssid");
    if (servidorWeb.hasArg("pass") && servidorWeb.arg("pass").length() > 0) wifi_pass = servidorWeb.arg("pass");
    if (servidorWeb.hasArg("srv_ip")) server_ip = servidorWeb.arg("srv_ip");
    if (servidorWeb.hasArg("srv_port")) server_port = servidorWeb.arg("srv_port").toInt();

    memoria.putString("ssid", wifi_ssid);
    memoria.putString("pass", wifi_pass);
    memoria.putString("srv_ip", server_ip);
    memoria.putInt("srv_port", server_port);

    servidorWeb.send(200, "text/html", "<h3>✅ Configuración guardada. Reiniciando conexión...</h3>");
    delay(1000);
    ESP.restart();
  });

  // Comandos de control directo de barreras desde el Servidor
  servidorWeb.on("/api/barrera/entrada", HTTP_POST, []() {
    abrirBarreraEntrada();
    servidorWeb.send(200, "application/json", "{\"status\":\"ok\",\"accion\":\"entrada_abierta\"}");
  });

  servidorWeb.on("/api/barrera/entrada/cerrar", HTTP_POST, []() {
    cerrarBarreraEntrada();
    servidorWeb.send(200, "application/json", "{\"status\":\"ok\",\"accion\":\"entrada_cerrada\"}");
  });

  servidorWeb.on("/api/barrera/salida", HTTP_POST, []() {
    abrirBarreraSalida();
    servidorWeb.send(200, "application/json", "{\"status\":\"ok\",\"accion\":\"salida_abierta\"}");
  });

  servidorWeb.on("/api/barrera/salida/cerrar", HTTP_POST, []() {
    cerrarBarreraSalida();
    servidorWeb.send(200, "application/json", "{\"status\":\"ok\",\"accion\":\"salida_cerrada\"}");
  });

  // Actualizar solo la IP del servidor en caliente sin reiniciar
  servidorWeb.on("/api/config_ip", HTTP_POST, []() {
    if (servidorWeb.hasArg("ip")) {
      server_ip = servidorWeb.arg("ip");
      memoria.putString("srv_ip", server_ip);
      servidorWeb.send(200, "application/json", "{\"status\":\"ok\",\"server_ip\":\"" + server_ip + "\"}");
    } else {
      servidorWeb.send(400, "application/json", "{\"error\":\"falta parametro ip\"}");
    }
  });
}
