import os
import threading

import cv2
import torch

FACE_MODEL_ID = os.getenv("FACE_MODEL_ID", "phamquiluan/ResidualMaskingNetwork")
FACE_MODEL_FILE = os.getenv("FACE_MODEL_FILE", "onnx/resmasking_int8.onnx")
TEXT_MODEL_ID = os.getenv("TEXT_MODEL_ID", "j-hartmann/emotion-english-distilroberta-base")
ENGLISH_VOICE_MODEL_ID = "onnx-community/wav2vec2-emotion-recognition-ONNX"
VOICE_ONNX_FILENAME = "onnx/model_int8.onnx"
CUSTOM_HEAD_VOICE_MODEL_ID = "ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition"
VOICE_MODEL_ID = os.getenv("VOICE_MODEL_ID", ENGLISH_VOICE_MODEL_ID)

MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_IMAGE_PIXELS = 16_000_000
MAX_TEXT_CHARACTERS = 500
MAX_AUDIO_BYTES = 8 * 1024 * 1024
MAX_AUDIO_SECONDS = 30
AUDIO_SAMPLE_RATE = 16_000

MODEL_LOCK = threading.Lock()
INFERENCE_LOCK = threading.Lock()
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
FACE_DETECTOR = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)
