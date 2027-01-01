# recall. by lewin

Lern-App (PWA) für drei Modulprüfungen im Januar 2027: International Business, Leadership & Ethik, Machine Learning.

- Login mit Google oder Mail-Link (Supabase Auth), nur für eingeladene Adressen
- Tagesblock mit Spaced Repetition (FSRS), Wiederholungen spätestens 2 Tage vor der Prüfung
- Kurztest (10 Fragen, neue und wacklige zuerst) und Prüfungssimulation im Format der echten Prüfung
- Fragetypen: Single Choice, K-prim, Richtig/Falsch, Rechenaufgabe, Code-Output, offene Fragen mit Musterantwort
- „Wie sicher bist du?“ steuert den Lernplan, wöchentliche Rangliste (nur mit gewähltem Namen)

## Inhalte

Die Fragen enthalten Material aus Altprüfungen und liegen deshalb **nicht im Klartext** in diesem Repository.
Committed wird nur `src/content/questions.enc.json` (AES-256-GCM). Den Schlüssel erhalten eingeladene
Nutzer nach dem Login aus Supabase (`app_secrets`, per Row Level Security geschützt).

Inhalte ändern: `content/questions.json` (nicht im Git) bearbeiten, dann `npm run content` mit
`CONTENT_KEY` in `.env.local` und die neuen `*.enc.json` committen. Gleich funktioniert `content/ml-lessons.json`
(Lektionen im ML-Bereich). Die Übungsaufgaben im ML-Bereich erzeugt `src/lib/drills.ts` zufällig.

## Selber coden (Python im Browser)

Im ML-Bereich schreiben Lernende selber Python. Pyodide läuft in einem Web Worker (`src/lib/py.worker.ts`) und kommt in
fixer Version von jsDelivr, seaborn liegt in `public/py/`. `src/python/runner.py` führt eine Zelle aus, übersetzt Fehler in
einfaches Deutsch, zeichnet jede Schleifenrunde auf und prüft die Aufgabe. Aufgaben und Kursdaten stehen verschlüsselt in
`src/content/ml-code.enc.json` (`npm run content ml-code`). Lokal kann `VITE_PYODIDE_URL` auf eine eigene Pyodide-Kopie zeigen.

## Entwickeln

```bash
npm install
cp .env.example .env.local   # Supabase-URL, Publishable Key, CONTENT_KEY
npm run dev
npm run build
npm test                     # braucht content/questions.json
```
