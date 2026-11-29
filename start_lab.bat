@echo off
cd /d "%~dp0analog-lab-sim"
start "" http://localhost:5173
npm run dev -- --port 5173
