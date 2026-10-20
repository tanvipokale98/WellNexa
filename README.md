# WellNexa

WellNexa is a React/Vite frontend backed by an Express API, MySQL, and an optional local Python inference service. Reflection/context drive a transparent heuristic wellness score; optional face, voice, and text emotion models provide separate estimates and are not medical assessments.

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

Create an account at `/signup` with a name, email, and password of 6 to 128 characters. Sign in at `/login`; sign-out is available from the app header. Passwords are stored as scrypt hashes. Sessions use a random, database-backed token in an HTTP-only, SameSite=Lax cookie with a seven-day lifetime. Authentication attempts are rate-limited, and assessment history/preferences are scoped to the signed-in profile.

Email verification and password-reset email are not configured. Before production deployment, serve the app over HTTPS, set `NODE_ENV=production`, configure `FRONTEND_ORIGIN` for the deployed frontend, and add an email delivery provider if verification or password recovery is required.

## Project Structure

See [ARCHITECTURE.md](ARCHITECTURE.md) for the backend MVC layers, Python inference modules, and React feature organization.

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

## Optional Local Signal Models

Face and voice analysis are off by default and can be enabled from Profile. Text emotion analysis is on by default and can also be disabled. Start the local Python service in a third terminal:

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

The first inference downloads the selected Hugging Face checkpoints. Defaults are `phamquiluan/ResidualMaskingNetwork` for facial expressions, `j-hartmann/emotion-english-distilroberta-base` for English written emotion classification, and `onnx-community/wav2vec2-emotion-recognition-ONNX` for English speech emotion recognition (about 89.9 MB for `onnx/model_q4.onnx`). Override them with `FACE_MODEL_ID`, `TEXT_MODEL_ID`, and `VOICE_MODEL_ID` when starting the Python service. The default face model uses the repository's quantized ONNX export (`onnx/resmasking_int8.onnx`); override `FACE_MODEL_FILE` to choose a different file from that repository.

Camera and microphone access start only after the user chooses to run those checks. Face sampling is limited to 15 frames; voice recording is limited to 15 seconds in the UI and 30 seconds at the API. The text model accepts reflections from 12 to 500 characters. Text/audio are sent to the local Python service. Audio and face frames are discarded after inference; the written reflection and compact model summaries are stored with the assessment. Text and speech estimates are emotion classifications, not measures of actual mood, stress, or mental health. The overall wellness score remains the separate rule-based reflection/context estimate.

The face model card reports 74.14% single-model FER2013 accuracy for the Residual Masking Network checkpoint. The text model reports seven emotion classes and documents 66% accuracy on its balanced held-out text set. The voice checkpoint reports eight spoken-emotion labels and 82.23% evaluation accuracy on its model card, though real-world performance still varies by environment, recording quality, and accent. These are model-specific results and not guarantees for any individual check-in; neither model should be relied on for clinical decisions. The speech checkpoint is heavier than the base face/text models; first use downloads each enabled checkpoint. Inference works on CPU but the speech model may be slow without a supported GPU.

Run the Python service checks from `face_service/` with `.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt` followed by `.\.venv\Scripts\python.exe -m pytest -v`.
