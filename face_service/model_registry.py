from typing import Any

from transformers import (
    AutoFeatureExtractor,
    AutoImageProcessor,
    AutoModelForImageClassification,
    AutoModelForSequenceClassification,
    AutoTokenizer,
)

from config import DEVICE, FACE_MODEL_ID, MODEL_LOCK, TEXT_MODEL_ID, VOICE_MODEL_ID
from models.voice_emotion import VoiceEmotionClassifier

FACE_MODEL: Any = None
FACE_PROCESSOR: Any = None
TEXT_MODEL: Any = None
TEXT_TOKENIZER: Any = None
VOICE_MODEL: Any = None
VOICE_PROCESSOR: Any = None


def load_face_model() -> tuple[Any, Any]:
    global FACE_MODEL, FACE_PROCESSOR
    if FACE_MODEL is None or FACE_PROCESSOR is None:
        with MODEL_LOCK:
            if FACE_MODEL is None or FACE_PROCESSOR is None:
                FACE_PROCESSOR = AutoImageProcessor.from_pretrained(FACE_MODEL_ID)
                FACE_MODEL = AutoModelForImageClassification.from_pretrained(FACE_MODEL_ID)
                FACE_MODEL.to(DEVICE)
                FACE_MODEL.eval()
    return FACE_PROCESSOR, FACE_MODEL


def load_text_model() -> tuple[Any, Any]:
    global TEXT_MODEL, TEXT_TOKENIZER
    if TEXT_MODEL is None or TEXT_TOKENIZER is None:
        with MODEL_LOCK:
            if TEXT_MODEL is None or TEXT_TOKENIZER is None:
                TEXT_TOKENIZER = AutoTokenizer.from_pretrained(TEXT_MODEL_ID)
                TEXT_MODEL = AutoModelForSequenceClassification.from_pretrained(TEXT_MODEL_ID)
                TEXT_MODEL.to(DEVICE)
                TEXT_MODEL.eval()
    return TEXT_TOKENIZER, TEXT_MODEL


def load_voice_model() -> tuple[Any, Any]:
    global VOICE_MODEL, VOICE_PROCESSOR
    if VOICE_MODEL is None or VOICE_PROCESSOR is None:
        with MODEL_LOCK:
            if VOICE_MODEL is None or VOICE_PROCESSOR is None:
                VOICE_PROCESSOR = AutoFeatureExtractor.from_pretrained(VOICE_MODEL_ID)
                VOICE_MODEL, loading_info = VoiceEmotionClassifier.from_pretrained(
                    VOICE_MODEL_ID,
                    output_loading_info=True,
                )
                missing_head_weights = [
                    key for key in loading_info["missing_keys"] if key.startswith("classifier.")
                ]
                unexpected_head_weights = [
                    key for key in loading_info["unexpected_keys"] if key.startswith("classifier.")
                ]
                if missing_head_weights or unexpected_head_weights:
                    VOICE_MODEL = None
                    VOICE_PROCESSOR = None
                    raise RuntimeError(
                        "Voice checkpoint classifier weights did not match the model head: "
                        f"missing={missing_head_weights}, unexpected={unexpected_head_weights}"
                    )
                VOICE_MODEL.to(DEVICE)
                VOICE_MODEL.eval()
    return VOICE_PROCESSOR, VOICE_MODEL