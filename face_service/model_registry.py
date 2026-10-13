from typing import Any

from huggingface_hub import hf_hub_download
from transformers import (
    AutoImageProcessor,
    AutoModelForAudioClassification,
    AutoModelForImageClassification,
    AutoModelForSequenceClassification,
    AutoProcessor,
    AutoTokenizer,
)

from config import DEVICE, FACE_MODEL_FILE, FACE_MODEL_ID, MODEL_LOCK, TEXT_MODEL_ID, VOICE_MODEL_ID
from models.voice_emotion import VoiceEmotionClassifier

FACE_MODEL: Any = None
FACE_PROCESSOR: Any = None
TEXT_MODEL: Any = None
TEXT_TOKENIZER: Any = None
VOICE_MODEL: Any = None
VOICE_PROCESSOR: Any = None

RESIDUAL_MASKING_FACE_MODEL_ID = "phamquiluan/ResidualMaskingNetwork"
RESIDUAL_MASKING_LABELS = {
    0: "angry",
    1: "disgust",
    2: "fear",
    3: "happy",
    4: "sad",
    5: "surprise",
    6: "neutral",
}


def load_face_model() -> tuple[Any, Any]:
    global FACE_MODEL, FACE_PROCESSOR
    if FACE_MODEL is None or FACE_PROCESSOR is None:
        with MODEL_LOCK:
            if FACE_MODEL is None or FACE_PROCESSOR is None:
                if FACE_MODEL_ID == RESIDUAL_MASKING_FACE_MODEL_ID:
                    import onnxruntime as ort

                    model_path = hf_hub_download(repo_id=FACE_MODEL_ID, filename=FACE_MODEL_FILE)
                    available_providers = ort.get_available_providers()
                    providers = (
                        ["CUDAExecutionProvider", "CPUExecutionProvider"]
                        if DEVICE.type == "cuda" and "CUDAExecutionProvider" in available_providers
                        else ["CPUExecutionProvider"]
                    )
                    FACE_MODEL = ort.InferenceSession(model_path, providers=providers)
                    FACE_PROCESSOR = {
                        "type": "residual_masking_onnx",
                        "input_name": FACE_MODEL.get_inputs()[0].name,
                        "labels": RESIDUAL_MASKING_LABELS,
                    }
                else:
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
                VOICE_PROCESSOR = AutoProcessor.from_pretrained(VOICE_MODEL_ID)

                try:
                    VOICE_MODEL = AutoModelForAudioClassification.from_pretrained(VOICE_MODEL_ID)
                except Exception:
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
