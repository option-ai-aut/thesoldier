# Sicherheitsanalyse & Tests

## Aktueller Sicherheitsstand

| Aspekt | Status | Details |
|--------|--------|---------|
| **Transport (unterwegs)** | ✓ OK | Cloudflare Tunnel = HTTPS. Nachrichten sind während der Übertragung verschlüsselt. |
| **Transport (lokal)** | ⚠️ HTTP | Ohne Tunnel: `http://localhost` – nur im eigenen Netz. |
| **End-to-End-Verschlüsselung** | ✓ Ja | ECDH P-256 + AES-GCM. Nur Sender und Empfänger können lesen. |
| **Authentifizierung** | ✓ Ja | Passwort-Login mit Argon2id-Hashing. |
| **Datenspeicherung** | ✓ Verschlüsselt | Server speichert nur `ciphertext` + `iv`. Kein Klartext. |
| **XSS-Schutz** | ✓ OK | React escaped HTML automatisch. |
| **CORS** | ✓ Konfigurierbar | `ALLOWED_ORIGINS` in Produktion. |
| **Rate Limiting** | ✓ Ja | 100 Anfragen / 15 Minuten. |

---

## Implementierte Maßnahmen

### Authentifizierung

- **Register**: Benutzername + Passwort (min. 8 Zeichen), Argon2id-Hashing
- **Login**: Verifizierung via Argon2
- Kein Auto-Login: Passwort wird bei jeder Session benötigt
- Migration: Nutzer ohne Passwort können sich erneut registrieren (Passwort setzen)

### End-to-End-Verschlüsselung

- **ECDH P-256** für Schlüsselaustausch
- **AES-GCM-256** für Nachrichten
- Private Keys: lokal verschlüsselt (passwortgeleitet, PBKDF2) in localStorage
- Öffentliche Keys: auf dem Server für Schlüsselaustausch

### Backend

- `express-rate-limit`: 100 Requests / 15 Minuten
- CORS nur für konfigurierte Origins (Prod: `ALLOWED_ORIGINS`)
- JSON-Body-Limit: 16 KB
- Nachrichten-API akzeptiert nur `ciphertext` + `iv` (kein Klartext)

---

## Sicherheit testen

### 1. Daten einsehen

```bash
cat backend/data/rooms.json
```

→ Nachrichten sind nur als `ciphertext` und `iv` sichtbar, keine Klartext-Inhalte.

### 2. Impersonation testen

1. Als „Alice“ registrieren und einloggen.
2. In neuem Tab als „Alice“ einloggen → Passwort erforderlich.
3. Ohne Passwort kein Zugriff auf Chats.

### 3. Deployment

In Produktion setzen:

- `NODE_ENV=production`
- `ALLOWED_ORIGINS=https://deine-domain.com`
- HTTPS (z.B. über Cloudflare Tunnel, Reverse Proxy)

---

## Hinweise

- **Private Keys**: Verloren = alte Nachrichten nicht mehr lesbar. Kein „Passwort vergessen“ ohne Backup.
- **Neue Geräte**: Registrieren/Login mit Passwort, neue Keys werden erzeugt. Alte Nachrichten nur lesbar, wenn Keys migriert werden.
- **HTTPS**: In Produktion zwingend erforderlich.
