"""
=====================================================================
SIMULADOR DE NODO ARDUINO UNO - BANCO DE PRUEBAS
=====================================================================
Este script simula el envío de datos de los 2 cajones de parqueo,
el sensor de humo (MQ-2), temperatura y alarma.
"""

import time
import requests

SERVER_URL = "http://localhost:8000"

def enviar_estado(c1, c2, humo=120, temp=24.5, alarma=0):
    url = f"{SERVER_URL}/api/simular/arduino"
    payload = {
        "c1": c1,
        "c2": c2,
        "humo": humo,
        "temp": temp,
        "alarma": alarma
    }
    try:
        resp = requests.post(url, json=payload)
        print(f"[ARDUINO SIM] Estado enviado -> C1:{c1} | C2:{c2} | Humo:{humo} | Temp:{temp}°C | Alarma:{alarma}")
    except Exception as e:
        print(f"[ARDUINO SIM] Error: {e}")

def menu():
    print("\n" + "="*50)
    print("🔌 PANEL DE CONTROL - SIMULADOR ARDUINO UNO")
    print("="*50)
    print("1. Ambos cajones LIBRES (Verde)")
    print("2. Ocupar Cajón 1 (Rojo en C1, Verde en C2)")
    print("3. Ocupar Cajón 2 (Verde en C1, Rojo en C2)")
    print("4. Ocupar AMBOS Cajones (Lleno)")
    print("5. SIMULAR ALERTA DE INCENDIO (Humo 650 ppm + Alarma)")
    print("6. Normalizar Humo (120 ppm)")
    print("7. Salir")
    print("="*50)

if __name__ == "__main__":
    while True:
        menu()
        opc = input("Selecciona opción (1-7): ").strip()
        if opc == "1":
            enviar_estado(c1=0, c2=0)
        elif opc == "2":
            enviar_estado(c1=1, c2=0)
        elif opc == "3":
            enviar_estado(c1=0, c2=1)
        elif opc == "4":
            enviar_estado(c1=1, c2=1)
        elif opc == "5":
            enviar_estado(c1=1, c2=1, humo=650, temp=38.2, alarma=1)
        elif opc == "6":
            enviar_estado(c1=0, c2=0, humo=120, temp=24.0, alarma=0)
        elif opc == "7":
            break
        else:
            print("Opción inválida.")
