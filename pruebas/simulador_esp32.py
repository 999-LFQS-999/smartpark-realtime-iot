"""
=====================================================================
SIMULADOR DE NODO ESP32 - BANCO DE PRUEBAS
=====================================================================
Este script simula el comportamiento del ESP32 cuando un vehículo
se acerca al sensor ultrasónico de Entrada o Salida.
Permite verificar todo el flujo del servidor y cámara sin hardware.
"""

import sys
import time
import requests

SERVER_URL = "http://localhost:8000"

def simular_llegada_entrada(distancia_cm=6.5):
    print(f"\n[ESP32 SIM] Auto detectado a {distancia_cm} cm en sensor de ENTRADA...")
    url = f"{SERVER_URL}/api/vehiculo/llegada_entrada"
    try:
        resp = requests.post(url, json={"distancia": distancia_cm, "nodo": "ESP32_SIMULADO"})
        print(f"[ESP32 SIM] Respuesta del Servidor ({resp.status_code}):", resp.json())
    except Exception as e:
        print(f"[ESP32 SIM] Error conectando al servidor: {e}")

def simular_llegada_salida(distancia_cm=5.0):
    print(f"\n[ESP32 SIM] Auto detectado a {distancia_cm} cm en sensor de SALIDA...")
    url = f"{SERVER_URL}/api/vehiculo/llegada_salida"
    try:
        resp = requests.post(url, json={"distancia": distancia_cm, "nodo": "ESP32_SIMULADO"})
        print(f"[ESP32 SIM] Respuesta del Servidor ({resp.status_code}):", resp.json())
    except Exception as e:
        print(f"[ESP32 SIM] Error conectando al servidor: {e}")

def menu():
    print("\n" + "="*50)
    print("🚗 PANEL DE CONTROL - SIMULADOR ESP32")
    print("="*50)
    print("1. Simular Auto llegando a la Entrada (Abrir barrera)")
    print("2. Simular Auto llegando a la Salida (Cobrar y Salir)")
    print("3. Simular Ráfaga continua (Entrada -> espera 5s -> Salida)")
    print("4. Salir")
    print("="*50)

if __name__ == "__main__":
    while True:
        menu()
        opcion = input("Selecciona una opción (1-4): ").strip()
        if opcion == "1":
            simular_llegada_entrada()
        elif opcion == "2":
            simular_llegada_salida()
        elif opcion == "3":
            simular_llegada_entrada()
            print("⏳ Esperando 5 segundos dentro del estacionamiento...")
            time.sleep(5)
            simular_llegada_salida()
        elif opcion == "4":
            print("Saliendo del simulador.")
            break
        else:
            print("Opción inválida.")
