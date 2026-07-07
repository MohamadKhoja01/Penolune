#!/bin/bash
# Penolune launcher — double-click to start.
# Opens the studio in your browser and keeps the dev server running in this window.
# Close this Terminal window (or press Ctrl+C) and the app shuts down automatically.

# Always run from the project folder, wherever this file is moved to.
cd "$(dirname "$0")" || exit 1

# When this window closes / is interrupted, kill the whole process group (server + browser opener).
# The handler first DISABLES the traps, otherwise `kill 0` (which also signals this very shell)
# would re-enter the handler and print the shutdown message over and over.
cleanup() {
  trap - EXIT INT TERM
  echo
  echo "⏹  إيقاف Penolune…"
  kill 0 2>/dev/null
}
trap cleanup EXIT INT TERM

echo "✍️  Penolune"
echo "──────────────────────────────"

# Make sure Node is available.
if ! command -v npm >/dev/null 2>&1; then
  echo "⚠️  Node.js غير مثبّت. ثبّته من https://nodejs.org ثم أعد المحاولة."
  echo "اضغط Enter للإغلاق."
  read -r
  exit 1
fi

# Install dependencies on first run.
if [ ! -d node_modules ]; then
  echo "📦 تثبيت الحزم لأول مرة…"
  npm install || { echo "فشل التثبيت."; read -r; exit 1; }
fi

# Two ways to run. Default = dev server (fast, auto-opens the browser). Set PENOLUNE_PROD=1 to
# run the production build via the standalone server — the deployable setup that also serves the
# neural-voice endpoint (/api/tts) exactly like dev.
if [ "$PENOLUNE_PROD" = "1" ]; then
  echo "🏗️  بناء النسخة الإنتاجية…"
  npm run build || { echo "فشل البناء."; read -r; exit 1; }
  echo "🚀 الخادم المستقل (تطبيق + صوت) على http://localhost:3939"
  echo "──────────────────────────────"
  npm run serve
else
  echo "🚀 جارٍ التشغيل… سيفتح المتصفح تلقائياً على http://localhost:5173"
  echo "   (اترك هذه النافذة مفتوحة أثناء العمل — إغلاقها يُغلق التطبيق)"
  echo "──────────────────────────────"
  # Run the dev server in the foreground; Vite (server.open) opens the browser itself.
  npm run dev
fi
