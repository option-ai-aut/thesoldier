#!/bin/bash
# Schneller Sicherheits-Check – zeigt den aktuellen Status
echo "=== Messenger Sicherheits-Check ==="
echo ""
echo "1. Transport-Verschlüsselung:"
echo "   Mit Cloudflare Tunnel: HTTPS ✓"
echo "   Ohne Tunnel (localhost): HTTP ⚠"
echo ""
echo "2. Datenspeicherung – Klartext prüfen:"
if [ -f "backend/data/rooms.json" ]; then
  echo "   backend/data/rooms.json existiert"
  MSG_COUNT=$(grep -o '"content"' backend/data/rooms.json | wc -l | tr -d ' ')
  echo "   → $MSG_COUNT Nachrichten im Klartext gespeichert (Server kann alles lesen)"
else
  echo "   Keine gespeicherten Chats yet"
fi
echo ""
echo "3. Authentifizierung:"
echo "   Nur Benutzername, kein Passwort → Identitätsübernahme möglich"
echo ""
echo "Details: siehe SICHERHEIT.md"
