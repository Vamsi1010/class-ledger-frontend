# Class Ledger | Teacher workspace

React interface for the class-ledger-backend API. Register as a teacher, create a batch and enrol students. Record attendance by date and marks by assessment. Reopen the same date or assessment to make a correction. Blank entries are excluded from calculations. A recorded zero counts. Reports include individual details and a filtered CSV download.

## Local development

With Node 20+ and the API running, install dependencies using npm ci. Set API_ORIGIN to http://127.0.0.1:8080 in your shell. Run npm run build, then python -m http.server 5173 --bind 127.0.0.1 --directory dist. Open http://127.0.0.1:5173.

## Vercel

Import main and set API_ORIGIN to the HTTPS origin of the Render service without the trailing slash. Set TEMPORARY_DEMO=true for an ephemeral database. The CSP in vercel.json should match the API origin. All frontend variables are public. Set FRONTEND_ORIGIN in Render to the Vercel origin. Rebuild after environment variable changes.

## Sessions and testing

The session token lives in sessionStorage, expires after four hours and is invalidated on sign out. Use fictional records for demos. To run the UI smoke test, install Python Playwright and Chromium. With the frontend and backend running, set SITE_URL to the frontend URL and run python test-ui.py. The test creates an isolated sample teacher and checks attendance, marks, CSV download, sign out and sign in.
