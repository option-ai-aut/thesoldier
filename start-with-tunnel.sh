#!/bin/bash
# Messenger mit Cloudflare Tunnel starten
# Voraussetzung: brew install cloudflared

cd "$(dirname "$0")"

echo "🔨 Building..."
npm run build

echo ""
echo "🚀 Starting Messenger..."
npm start &
SERVER_PID=$!

sleep 3

echo ""
echo "🌐 Starting Cloudflare Tunnel..."
echo "   Share the URL shown below – the app is available worldwide!"
echo ""

cloudflared tunnel --url http://localhost:3001

kill $SERVER_PID 2>/dev/null
