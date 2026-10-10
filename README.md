# WellNexa

WellNexa is a React/Vite frontend backed by an Express API and MySQL. Assessment results are transparent rule-based estimates from the reflection and context the user submits; this is not an AI model or a medical assessment. Camera and microphone analysis are not enabled.

## Requirements

- Node.js 20.19+ or 22.12+
- MySQL 8 running locally
- A MySQL account permitted to create a database and tables

## Configure MySQL

In PowerShell, copy the backend environment template and edit the password locally:

```powershell
Copy-Item backend/.env.example backend/.env
notepad backend/.env
```

Set `DB_USER` and `DB_PASSWORD` to a MySQL account with database-creation privileges. Keep `backend/.env` private; it is git-ignored. The API creates the configured database and tables on first launch, and migrates the earlier single-profile schema without deleting linked records. A legacy profile without a password can be claimed by signing up with its existing email.

## Accounts

Create an account at `/signup` with a name, email, and password of at least 12 characters. Sign in at `/login`; sign-out is available from the app header. Passwords are stored as scrypt hashes. Sessions use a random, database-backed token in an HTTP-only, SameSite=Lax cookie with a seven-day lifetime. Authentication attempts are rate-limited, and assessment history/preferences are scoped to the signed-in profile.

Email verification and password-reset email are not configured. Before production deployment, serve the app over HTTPS, set `NODE_ENV=production`, configure `FRONTEND_ORIGIN` for the deployed frontend, and add an email delivery provider if verification or password recovery is required.

## Run locally

Open two terminals from the workspace root.

```powershell
cd backend
npm install
npm run dev
```

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed by the frontend terminal, normally `http://localhost:5173`. The frontend proxies `/api` requests to `http://localhost:3001`. Check the backend and database connection at `http://localhost:3001/api/health`.

## Verify

```powershell
cd backend
npm test
```

From `frontend/`, run `npm run lint` and `npm run build`.

## Optional Face Expression Model

Facial analysis is off by default and can be enabled from Profile. Start the local Python service in a third terminal:

```powershell
cd face_service
..\.venv\Scripts\Activate.ps1
uvicorn main:app --host 127.0.0.1 --port 8000
```

Create the environment and install dependencies once with:

```powershell
cd face_service
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

The first inference downloads the approximately 344 MB `trpakov/vit-face-expression` checkpoint. The app requests camera access only after Start is clicked, samples up to 15 frames, and stops capture on Stop or at 30 seconds. Frames are sent to the local Python service for inference and are not stored; only averaged class probabilities are saved with the assessment. The FER2013 model estimates visible expression classes and must not be treated as a reliable measure of a person's actual emotion, stress, or mental health.

Run the face-service checks from `face_service/` with `..\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` followed by `..\.venv\Scripts\python.exe -m pytest -v`.