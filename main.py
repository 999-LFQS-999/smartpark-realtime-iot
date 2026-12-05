"""
Punto de entrada raíz para SmartPark IoT.
Permite ejecutar 'python -m uvicorn main:app' directamente desde la raíz del proyecto.
"""
import sys
import os
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Cargar la aplicación FastAPI desde backend/main.py
import importlib.util
backend_main_path = str(BACKEND_DIR / "main.py")
spec = importlib.util.spec_from_file_location("backend_main", backend_main_path)
backend_main = importlib.util.module_from_spec(spec)
sys.modules["backend_main"] = backend_main
spec.loader.exec_module(backend_main)

app = backend_main.app
