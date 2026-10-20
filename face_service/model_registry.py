from typing import Any

from huggingface_hub import hf_hub_download
import onnxruntime as ort
from safetensors.torch import load_file
from transformers import (
    AutoImageProcessor,
    AutoModelForAudioClassification,
    AutoModelForImageClassification,
    AutoModelForSequenceClassification,
    AutoFeatureExtractor,
    AutoTokenizer,
    Wav2Vec2Config,
)

from config import (
    DEVICE,
    FACE_MODEL_FILE,
    FACE_MODEL_ID,
    CUSTOM_HEAD_VOICE_MODEL_ID,
    ENGLISH_VOICE_MODEL_ID,
    MODEL_LOCK,
    TEXT_MODEL_ID,
    VOICE_MODEL_ID,
    VOICE_ONNX_FILENAME,
)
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
                VOICE_PROCESSOR = AutoFeatureExtractor.from_pretrained(VOICE_MODEL_ID)

                if VOICE_MODEL_ID == ENGLISH_VOICE_MODEL_ID:
                    checkpoint_path = hf_hub_download(
                        repo_id=VOICE_MODEL_ID,
                        filename=VOICE_ONNX_FILENAME,
                    )
                    VOICE_MODEL = ort.InferenceSession(
                        checkpoint_path,
                        providers=["CPUExecutionProvider"],
                    )
                elif VOICE_MODEL_ID == CUSTOM_HEAD_VOICE_MODEL_ID:
                    # This older English checkpoint has a custom head that
                    # differs from Transformers' standard audio classifier.
                    config = Wav2Vec2Config.from_pretrained(VOICE_MODEL_ID)
                    checkpoint_path = hf_hub_download(
                        repo_id=VOICE_MODEL_ID,
                        filename="model.safetensors",
                    )
                    VOICE_MODEL = VoiceEmotionClassifier(config)
                    VOICE_MODEL.load_state_dict(load_file(checkpoint_path), strict=True)
                else:
                    # Standard Transformers audio-classification checkpoints
                    # can be loaded directly through the AutoModel interface.
                    VOICE_MODEL = AutoModelForAudioClassification.from_pretrained(VOICE_MODEL_ID)

                if VOICE_MODEL_ID != ENGLISH_VOICE_MODEL_ID:
                    VOICE_MODEL.to(DEVICE)
                    VOICE_MODEL.eval()
    return VOICE_PROCESSOR, VOICE_MODEL
