# Start WellNexa Locally

## Prerequisites

- Node.js 20.19+ or 22.12+
- Python 3.13 recommended
- MySQL 8 running locally
- A MySQL account with permission to create the WellNexa database and tables

## One-Time Setup

From the workspace root, configure the backend database connection. Edit `DB_USER` and `DB_PASSWORD` for your MySQL account:

```powershell
Copy-Item backend/.env.example backend/.env
notepad backend/.env
```

Install backend packages:

```powershell
cd backend
npm install
cd ..
```

Install frontend packages:

```powershell
cd frontend
npm install
cd ..
```

Create the Python environment and install the local inference service dependencies:

```powershell
cd face_service
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..
```

## Start the Servers

Start MySQL first using your local MySQL service or installation. Then open three PowerShell terminals in the workspace.

**Terminal 1: Python inference service**

```powershell
cd face_service
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

This service handles text, voice, and face model inference. Model weights are downloaded lazily the first time each signal is analyzed. The speech model is large, so its first download and CPU inference may take a while.

**Terminal 2: Express API**

```powershell
cd backend
npm run dev
```

The API creates or migrates the WellNexa tables at startup. It expects MySQL on `127.0.0.1:3306` and the inference service on `127.0.0.1:8000` by default.

**Terminal 3: React frontend**

```powershell
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`. Create an account at `/signup` or sign in at `/login`.

Stop each process with `Ctrl+C` in its terminal.

## Health Checks

- Frontend: `http://localhost:5173`
- Express API and database: `http://localhost:3001/api/health`
- Python inference service: `http://127.0.0.1:8000/health`

The Python health response lists the configured face, text, and voice model IDs. `loadedModels` stays false for each model until its first inference request.

## Signal Preferences

Text analysis is enabled by default. Face and voice analysis are opt-in from the Profile page. Microphone and camera access only begin when you start those checks. Uploaded audio and sampled face frames are discarded after inference; written reflections and model summaries are saved with assessments.
