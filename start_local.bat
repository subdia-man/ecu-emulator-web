@echo off
title ECU Emulator Local Server
start "FastAPI Backend" cmd /k "python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --proxy-headers"
timeout /t 2 /nobreak >nul
start "Caddy Reverse Proxy" cmd /k "caddy run --config Caddyfile"
http://ecu-emulator.ru, http://www.ecu-emulator.ru, http://192.168.1.106, :80 {
    reverse_proxy 127.0.0.1:8000
}