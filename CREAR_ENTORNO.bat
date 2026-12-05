@echo off
title SmartPark IoT - Configuracion de Entorno Virtual (.venv)
color 0A
cls
echo =====================================================================
echo       CREADOR AUTOMATICO DE LABORATORIO / ENTORNO VIRTUAL (.venv)
echo =====================================================================
echo.

cd /d "%~dp0"

echo [1/3] Verificando instalacion de Python en Windows...
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] No se encontro Python en tu sistema.
    echo Por favor instala Python 3.10 o 3.11 desde python.org marcando 'Add to PATH'.
    pause
    exit /b
)

echo [2/3] Creando entorno virtual aislado '.venv'...
python -m venv .venv
if errorlevel 1 (
    echo [ERROR] No se pudo crear el entorno virtual.
    pause
    exit /b
)
echo      Entorno '.venv' creado con exito.

echo.
echo [3/3] Instalando dependencias en el entorno virtual...
call .venv\Scripts\activate.bat
python -m pip install --upgrade pip
pip install -r backend\requirements.txt

echo.
echo =====================================================================
echo    LABORATORIO CONFIGURADO EXITOSAMENTE
echo =====================================================================
echo Ahora puedes iniciar el servidor haciendo doble clic en:
echo - INICIAR_SISTEMA.bat
echo =====================================================================
echo.
pause
