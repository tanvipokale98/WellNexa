from fastapi import APIRouter

from config import DEVICE, FACE_MODEL_ID, TEXT_MODEL_ID, VOICE_MODEL_ID
import model_registry

router = APIRouter()


@router.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model": FACE_MODEL_ID,
        "textModel": TEXT_MODEL_ID,
        "voiceModel": VOICE_MODEL_ID,
        "loaded": model_registry.FACE_MODEL is not None,
        "loadedModels": {
            "face": model_registry.FACE_MODEL is not None,
            "text": model_registry.TEXT_MODEL is not None,
            "voice": model_registry.VOICE_MODEL is not None,
        },
        "device": str(DEVICE),
    }