# Online-Hosting – Schnell-Anleitung

Die App wird als **eine** Anwendung deployed: Backend + Frontend zusammen. Eine URL für alles.

---

## Option 1: Railway (empfohlen für Tests)

**Kosten:** ~$5 Gratis-Guthaben/Monat, keine Kreditkarte nötig zum Start.

1. **Projekt auf GitHub pushen**
   ```bash
   git init
   git add .
   git commit -m "Initial"
   git remote add origin https://github.com/DEIN-USER/messenger.git
   git push -u origin main
   ```

2. **railway.app** öffnen → Mit GitHub anmelden

3. **„New Project“** → **„Deploy from GitHub repo“** → Repository auswählen

4. **Einstellungen**
   - **Root Directory:** leer lassen (Projekt-Root)
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Umgebungsvariablen:** `NODE_ENV=production`, `ALLOWED_ORIGINS=https://deine-domain.up.railway.app`

5. Nach dem Deploy: **„Generate Domain“** anklicken

6. **URL verwenden**, z.B. `https://messenger-xxxx.up.railway.app`

---

## Option 2: Render

**Kosten:** Kostenlos, Service schläft nach ~15 Min Inaktivität.

1. **render.com** → Mit GitHub anmelden

2. **„New +“** → **„Web Service“**

3. Repository verbinden

4. **Einstellungen**
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
   - **Umgebungsvariablen:** `NODE_ENV=production`, `ALLOWED_ORIGINS=https://deine-domain.onrender.com`

5. **Create Web Service**

6. Nach dem Deploy: URL z.B. `https://messenger-xxxx.onrender.com`

**Hinweis:** Beim ersten Aufruf nach dem Schlafen kann es 30–60 Sekunden dauern, bis die Seite lädt.

---

## Lokaler Test des Produktions-Builds

```bash
# Build ausführen
npm run build

# Starten
npm start
```

Dann: **http://localhost:3001** im Browser öffnen.

---

## Sicherheits-Hinweise (Produktion)

- **ALLOWED_ORIGINS:** Komma-getrennt, z.B. `https://app.example.com,https://www.example.com`
- **HTTPS:** Zwingend erforderlich für sichere Übertragung
- **Daten:** `backend/data/` – bei Cloud-Hosting persistenten Speicher nutzen (z.B. Volumes)
