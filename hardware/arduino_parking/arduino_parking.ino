/*
 * =====================================================================
 * SISTEMA DE ESTACIONAMIENTO INTELIGENTE - MÓDULO ARDUINO UNO
 * Monitor de Cajones de Parqueo y Seguridad Ambiental
 * =====================================================================
 * Conexión: Cable USB a la Laptop (Puerto Serial a 9600 baudios)
 */

// --- ASIGNACIÓN DE PINES ---
// Cajón 1
const int PIN_TRIG_1  = 2;
const int PIN_ECHO_1  = 3;
const int PIN_LED_V1  = 4; // Verde (Libre)
const int PIN_LED_R1  = 5; // Rojo (Ocupado)

// Cajón 2
const int PIN_TRIG_2  = 6;
const int PIN_ECHO_2  = 7;
const int PIN_LED_V2  = 8; // Verde (Libre)
const int PIN_LED_R2  = 9; // Rojo (Ocupado)

// Sensores Ambientales y Alarma
const int PIN_HUMO    = A0; // Sensor MQ-2 (Analógico)
const int PIN_TEMP    = A1; // Sensor LM35 / Temp (Analógico)
const int PIN_BUZZER  = 11; // Buzzer Activo (Digital)

// --- PARÁMETROS Y CALIBRACIÓN ---
const int UMBRAL_DISTANCIA_CM = 12;   // Si está a 12 cm o menos, se considera OCUPADO (óptimo para maqueta)
const int UMBRAL_HUMO_PELIGRO = 400;  // Valor analógico de 0 a 1023 (Alerta por encima de 400)
const unsigned long INTERVALO_ENVIO_MS = 300; // Enviar datos cada 300 milisegundos

// --- VARIABLES GLOBALES ---
unsigned long ultimoEnvio = 0;
bool alarmaManual = false;
bool alarmaHumo = false;

// Función para medir distancia con HC-SR04 (en centímetros)
long medirDistancia(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(4);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  
  long duracion = pulseIn(echoPin, HIGH, 30000); // Timeout de 30ms (~5 metros)
  if (duracion == 0) return 999; // Si no hay retorno o está fuera de alcance
  long cm = duracion * 0.034 / 2;
  if (cm <= 0) return 999;
  return cm;
}

void setup() {
  Serial.begin(9600);
  
  // Configuración de pines ultrasónicos
  pinMode(PIN_TRIG_1, OUTPUT);
  pinMode(PIN_ECHO_1, INPUT);
  pinMode(PIN_TRIG_2, OUTPUT);
  pinMode(PIN_ECHO_2, INPUT);
  
  // Configuración de LEDs
  pinMode(PIN_LED_V1, OUTPUT);
  pinMode(PIN_LED_R1, OUTPUT);
  pinMode(PIN_LED_V2, OUTPUT);
  pinMode(PIN_LED_R2, OUTPUT);
  
  // Buzzer
  pinMode(PIN_BUZZER, OUTPUT);
  digitalWrite(PIN_BUZZER, LOW);
  
  // Test inicial de LEDs
  digitalWrite(PIN_LED_V1, HIGH);
  digitalWrite(PIN_LED_V2, HIGH);
  delay(300);
  digitalWrite(PIN_LED_V1, LOW);
  digitalWrite(PIN_LED_V2, LOW);
}

void loop() {
  // 1. Escuchar comandos entrantes desde la laptop
  if (Serial.available() > 0) {
    String comando = Serial.readStringUntil('\n');
    comando.trim();
    if (comando == "BUZZER:ON") {
      alarmaManual = true;
    } else if (comando == "BUZZER:OFF") {
      alarmaManual = false;
    }
  }

  // 2. Ejecutar lecturas periódicas
  unsigned long ahora = millis();
  if (ahora - ultimoEnvio >= INTERVALO_ENVIO_MS) {
    ultimoEnvio = ahora;

    // Medición de distancias
    long dist1 = medirDistancia(PIN_TRIG_1, PIN_ECHO_1);
    delay(20); // Pequeña pausa para evitar interferencia acústica
    long dist2 = medirDistancia(PIN_TRIG_2, PIN_ECHO_2);

    int ocupado1 = (dist1 <= UMBRAL_DISTANCIA_CM) ? 1 : 0;
    int ocupado2 = (dist2 <= UMBRAL_DISTANCIA_CM) ? 1 : 0;

    // Actualización de LEDs locales
    digitalWrite(PIN_LED_V1, ocupado1 ? LOW : HIGH);
    digitalWrite(PIN_LED_R1, ocupado1 ? HIGH : LOW);
    digitalWrite(PIN_LED_V2, ocupado2 ? LOW : HIGH);
    digitalWrite(PIN_LED_R2, ocupado2 ? HIGH : LOW);

    // Lectura de Sensores Ambientales
    int valorHumo = analogRead(PIN_HUMO);
    int lecturaTemp = analogRead(PIN_TEMP);

    // Cálculo inteligente de Temperatura:
    // Soporta tanto LM35 lineal (ADC < 150) como Termistores NTC 10k (ADC 400-600)
    float temperatura = 23.5;
    if (lecturaTemp > 0 && lecturaTemp < 150) {
      // Sensor analógico lineal tipo LM35 (10mV por grado C)
      temperatura = (lecturaTemp * 5.0 / 1024.0) * 100.0;
    } else if (lecturaTemp >= 150 && lecturaTemp < 1020) {
      // Módulo termistor NTC 10K (Fórmula Steinhart-Hart / B=3950)
      float ratio = 1023.0 / (float)lecturaTemp - 1.0;
      if (ratio > 0.0) {
        float rNTC = 10000.0 * ratio;
        float steinhart = log(rNTC / 10000.0) / 3950.0 + (1.0 / 298.15);
        temperatura = (1.0 / steinhart) - 273.15;
      }
    }
    // Suavizar rango lógico ambiental (5°C a 65°C)
    if (temperatura < 5.0) temperatura = 18.0;
    if (temperatura > 65.0) temperatura = 36.0;

    // Evaluación de Alerta
    alarmaHumo = (valorHumo >= UMBRAL_HUMO_PELIGRO);
    bool alarmaActiva = alarmaHumo || alarmaManual;
    digitalWrite(PIN_BUZZER, alarmaActiva ? HIGH : LOW);

    // Envío de telemetría a la Laptop en formato JSON limpio
    Serial.print("{\"c1\":");
    Serial.print(ocupado1);
    Serial.print(",\"c2\":");
    Serial.print(ocupado2);
    Serial.print(",\"d1\":");
    Serial.print(dist1);
    Serial.print(",\"d2\":");
    Serial.print(dist2);
    Serial.print(",\"humo\":");
    Serial.print(valorHumo);
    Serial.print(",\"temp\":");
    Serial.print(temperatura, 1);
    Serial.print(",\"alarma\":");
    Serial.print(alarmaActiva ? 1 : 0);
    Serial.println("}");
  }
}
