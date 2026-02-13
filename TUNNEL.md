# Auf deinem Mac hosten – Cloudflare Tunnel

Mit Cloudflare Tunnel ist dein Messenger von überall erreichbar, ohne Router oder Port-Weiterleitung.

---

## 1. cloudflared installieren

```bash
brew install cloudflared
```

---

## 2. App bauen und starten

**Terminal 1:**
```bash
cd /Users/dennis/Test
npm run build
npm start
```

Warte, bis du `Messenger Backend läuft` siehst.

---

## 3. Tunnel starten

**Terminal 2 (neues Fenster):**
```bash
cloudflared tunnel --url http://localhost:3001
```

In der Ausgabe erscheint eine URL wie:
```
https://abc-xyz-123.trycloudflare.com
```

Diese URL im Browser öffnen – fertig.

---

## Hinweise

- **Mac muss laufen** – Beim Herunterfahren des Macs ist die Seite nicht erreichbar
- **URL ändert sich** – Bei jedem neuen Tunnel-Start gibt es eine neue trycloudflare.com-URL
- **Beenden:** `Ctrl+C` in beiden Terminals
- **Problem mit Quick Tunnel?** Falls du schon eine Cloudflare-Config hast, benenne `~/.cloudflared/config.yml` vorübergehend um

---

## Feste eigene Domain (optional)

Mit Cloudflare-Account und eigener Domain kannst du eine feste URL einrichten (z.B. `messenger.deinedomain.de`).  
Schritte stehen in der [Cloudflare-Doku](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/).
