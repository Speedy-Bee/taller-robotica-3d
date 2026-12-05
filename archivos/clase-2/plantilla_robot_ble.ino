// ============================================================
//  Plantilla del robot SPDB · Taller 3D, Robótica y MicroApps
//  Placa ESP32 (Arduino IDE con el paquete esp32 de Espressif)
//
//  Qué hace:
//   - Mueve los dos motores y frena ante un obstáculo.
//   - Lee la distancia y la tensión de la batería.
//   - Cada 1 segundo manda una línea por Bluetooth (BLE, servicio Nordic UART):
//       mi=120,md=118,dist=23,bat=7.4
//   - La línea se manda en trozos de 20 bytes (el máximo de una notificación BLE por defecto).
//
//  ANTES DE USAR: completá los pines y el nombre del robot en la sección CONFIGURACIÓN.
//  Los pines dependen de la placa Dragon: el docente los confirma en clase.
// ============================================================

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ---------------- CONFIGURACIÓN ----------------
#define NOMBRE_ROBOT "SPDB-01"   // SPDB-01 a SPDB-10: uno distinto por participante

// Motores (puente H con dos pines por motor). Completar según la placa.
const int MOTOR_IZQ_A = 25;
const int MOTOR_IZQ_B = 26;
const int MOTOR_DER_A = 27;
const int MOTOR_DER_B = 14;

// Sensor de distancia ultrasónico (tipo HC-SR04). Completar según la placa.
const int SENSOR_TRIG = 5;
const int SENSOR_ECHO = 18;

// Batería: pin analógico con divisor de tensión. Ajustar el factor midiendo con multímetro.
const int PIN_BATERIA = 34;
const float FACTOR_BATERIA = 2.0 * 3.3 / 4095.0;   // divisor 1:2 (ejemplo)

const int VELOCIDAD = 150;        // 0 a 255
const int DISTANCIA_FRENO = 15;   // cm
// ------------------------------------------------

#define SERVICE_UUID "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define CHAR_RX_UUID "6e400002-b5a3-f393-e0a9-e50e24dcca9e"
#define CHAR_TX_UUID "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

BLEServer* servidor = nullptr;
BLECharacteristic* caracteristicaTX = nullptr;
bool conectado = false;

int velIzq = 0, velDer = 0;
unsigned long ultimoEnvio = 0;

// Avisa cuando la app se conecta o se desconecta.
class AlConectar : public BLEServerCallbacks {
  void onConnect(BLEServer* s) override { conectado = true; }
  void onDisconnect(BLEServer* s) override {
    conectado = false;
    BLEDevice::startAdvertising();   // vuelve a ser visible para reconectar
  }
};

// Mueve un motor: velocidad de -255 (atrás) a 255 (adelante).
void moverMotor(int pinA, int pinB, int velocidad) {
  velocidad = constrain(velocidad, -255, 255);
  if (velocidad >= 0) { analogWrite(pinA, velocidad); analogWrite(pinB, 0); }
  else                { analogWrite(pinA, 0);         analogWrite(pinB, -velocidad); }
}

void mover(int izq, int der) {
  velIzq = izq; velDer = der;
  moverMotor(MOTOR_IZQ_A, MOTOR_IZQ_B, izq);
  moverMotor(MOTOR_DER_A, MOTOR_DER_B, der);
}

// Distancia en cm (devuelve 999 si no hay eco).
int leerDistancia() {
  digitalWrite(SENSOR_TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(SENSOR_TRIG, HIGH); delayMicroseconds(10);
  digitalWrite(SENSOR_TRIG, LOW);
  long duracion = pulseIn(SENSOR_ECHO, HIGH, 30000);   // espera hasta 30 ms
  if (duracion == 0) return 999;
  return duracion / 58;
}

float leerBateria() {
  return analogRead(PIN_BATERIA) * FACTOR_BATERIA;
}

// Manda una línea por BLE en trozos de 20 bytes, terminada en salto de línea.
void enviarLinea(const String& linea) {
  if (!conectado) return;
  String texto = linea + "\n";
  for (size_t i = 0; i < texto.length(); i += 20) {
    size_t fin = (i + 20 < texto.length()) ? i + 20 : texto.length();
    String trozo = texto.substring(i, fin);
    caracteristicaTX->setValue((uint8_t*)trozo.c_str(), trozo.length());
    caracteristicaTX->notify();
    delay(10);
  }
}

void iniciarBLE() {
  BLEDevice::init(NOMBRE_ROBOT);
  servidor = BLEDevice::createServer();
  servidor->setCallbacks(new AlConectar());

  BLEService* servicio = servidor->createService(SERVICE_UUID);
  caracteristicaTX = servicio->createCharacteristic(CHAR_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  caracteristicaTX->addDescriptor(new BLE2902());
  servicio->createCharacteristic(CHAR_RX_UUID, BLECharacteristic::PROPERTY_WRITE);  // para órdenes (opcional)
  servicio->start();

  BLEAdvertising* publicidad = BLEDevice::getAdvertising();
  publicidad->addServiceUUID(SERVICE_UUID);
  BLEDevice::startAdvertising();
}

void setup() {
  Serial.begin(115200);
  pinMode(MOTOR_IZQ_A, OUTPUT); pinMode(MOTOR_IZQ_B, OUTPUT);
  pinMode(MOTOR_DER_A, OUTPUT); pinMode(MOTOR_DER_B, OUTPUT);
  pinMode(SENSOR_TRIG, OUTPUT); pinMode(SENSOR_ECHO, INPUT);
  mover(0, 0);
  iniciarBLE();
  Serial.println("Robot " NOMBRE_ROBOT " listo. Esperando conexión BLE...");
}

void loop() {
  int distancia = leerDistancia();

  // Comportamiento simple: avanzar y frenar ante un obstáculo.
  if (distancia < DISTANCIA_FRENO) mover(0, 0);
  else mover(VELOCIDAD, VELOCIDAD);

  // Telemetría una vez por segundo.
  if (millis() - ultimoEnvio >= 1000) {
    ultimoEnvio = millis();
    String linea = "mi=" + String(velIzq) + ",md=" + String(velDer) +
                   ",dist=" + String(distancia) + ",bat=" + String(leerBateria(), 1);
    Serial.println(linea);   // también se ve en el monitor serie
    enviarLinea(linea);
  }
  delay(50);
}
