@echo off
title Penolune Studio
cd /d "%~dp0"

echo Penolune
echo ──────────────────────────────

:: Check for node/npm
where npm >nul 2>nul
if %errorlevel% neq 0 (
  echo ⚠️ Node.js is not installed. Please install it from https://nodejs.org and try again.
  echo ⚠️ Node.js غير مثبت. يرجى تثبيته من https://nodejs.org ثم المحاولة مجدداً.
  pause
  exit /b 1
)

:: Install deps if missing
if not exist node_modules (
  echo 📦 Installing dependencies for the first time...
  echo 📦 تثبيت الحزم لأول مرة...
  call npm install
  if %errorlevel% neq 0 (
    echo ❌ Installation failed. / فشل التثبيت.
    pause
    exit /b 1
  )
)

echo 🚀 Running dev server... Browser will open automatically on http://localhost:5173
echo 🚀 جارٍ التشغيل... سيفتح المتصفح تلقائياً على http://localhost:5173
echo    (Keep this window open while working / اترك هذه النافذة مفتوحة أثناء العمل)
echo ──────────────────────────────

call npm run dev
pause
