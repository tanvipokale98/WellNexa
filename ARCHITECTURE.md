# WellNexa Architecture

WellNexa is split into a React client, an Express application API, and a local FastAPI inference service. MySQL persistence is accessed through the backend repository layer.

## Request Flow

```text
React page/component
  -> frontend/src/services
  -> Express route
  -> controller
  -> service and repository
  -> MySQL or local inference service
```

The Python service handles model-specific preprocessing and inference separately from account, preferences, and assessment persistence. The Express backend builds explainability reports from saved model predictions. It uses the Gemini API for the overview when a backend API key is configured, and falls back to a deterministic score-based report when no key is configured or the API is unavailable.

## Backend: Express MVC Layers

`backend/src/index.js` is the process entry point. It loads environment settings, initializes/migrates the database, then listens. `backend/src/app.js` constructs the Express app without starting a listener, so the app and routes can be imported for tests.

- `routes/` maps existing `/api/...` URLs to controller methods and applies route-level body parsing/authentication.
- `controllers/` validates HTTP inputs, calls services/repositories, and shapes HTTP responses.
- `services/` owns application logic: credential/session behavior, assessment scoring, and inference-service forwarding.
- `repositories/` owns SQL queries for profiles, sessions, preferences, and assessments.
- `middleware/` contains shared authentication and error handling.
- `db.js` owns the MySQL pool and schema initialization/migration.
- `schema.sql` documents the database schema for reference.

The public API paths and response payloads are unchanged.

## Inference Service: FastAPI Layers

`face_service/main.py` creates the FastAPI app and includes the routers. Run it with the existing `uvicorn main:app` command from `face_service/`.

- `routers/` validates HTTP requests and dispatches face, text, voice, report, and health requests.
- `services/` performs modality-specific preprocessing and prediction.
- `model_registry.py` lazily loads and caches each Hugging Face model and processor, including the report-writing model.
- `config.py` centralizes model IDs, limits, device selection, and synchronization locks.

The service preserves `/health`, `/analyze-frame`, `/analyze-text`, and `/analyze-voice`.

## Frontend: React Feature Layers

The React client already separates responsibilities by feature:

- `pages/` composes full application screens.
- `components/` contains reusable UI and capture steps.
- `services/` owns HTTP requests to Express.
- `state/` shares the signed-in user, preferences, and assessment results.
- `data/` contains static UI content.

## Tests

- Backend unit tests cover auth primitives and assessment scoring.
- Python service tests cover request validation, decoding/preprocessing, and classifier output mapping.
- Model-free Python tests stub pretrained classifiers, so they do not download checkpoints. The live pretrained face-checkpoint test remains separate.
