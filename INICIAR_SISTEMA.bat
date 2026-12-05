@echo off
title SmartPark IoT - Servidor en Tiempo Real
color 0B
cls
echo =====================================================================
echo           SMARTPARK REALTIME IOT - INICIANDO SISTEMA
echo =====================================================================
echo.
cd /d "%~dp0"

echo 1. Comprobando Entorno de Laboratorio (.venv)...
if exist ".venv\Scripts\activate.bat" (
    echo    [OK] Entorno virtual '.venv' detectado. Activando...
    call .venv\Scripts\activate.bat
) else (
    echo    [AVISO] No se encontro '.venv'. Usando Python global del sistema.
    echo    (Puedes crear el entorno aislado ejecutando CREAR_ENTORNO.bat)
)

echo.
echo 2. Iniciando Servidor Backend FastAPI en el puerto 8000...
echo    Abre tu navegador en: http://localhost:8000
echo.
echo Presiona Ctrl + C en cualquier momento para detener el servidor.
echo =====================================================================
echo.

cd backend
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

pause
