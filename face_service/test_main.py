import io
import math
from types import SimpleNamespace
import wave

import numpy as np
import pytest
import torch
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from models.voice_emotion import VoiceEmotionHead
from main import app
from routers import text as text_router
from routers import voice as voice_router
from services.face_service import classify_face, crop_largest_face
from services.text_service import classify_text
from services.voice_service import classify_voice, decode_voice_audio

client = TestClient(app)


def make_wav_audio(duration_seconds: int) -> bytes:
    output = io.BytesIO()
    with wave.open(output, "wb") as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16_000)
        audio.writeframes(np.zeros(16_000 * duration_seconds, dtype=np.int16).tobytes())
    return output.getvalue()


def make_test_face() -> Image.Image:
    image = Image.new("RGB", (224, 224), "#d9dedc")
    draw = ImageDraw.Draw(image)
    draw.ellipse((42, 24, 182, 210), fill="#d5a27e")
    draw.ellipse((75, 84, 91, 97), fill="#252525")
    draw.ellipse((133, 84, 149, 97), fill="#252525")
    draw.arc((83, 108, 142, 160), 15, 165, fill="#742f30", width=5)
    return image


def test_health_does_not_load_the_model():
    response = client.get("/health")
    assert response.status_code == 200
    health = response.json()
    assert health["model"] == "phamquiluan/ResidualMaskingNetwork"
    assert health["textModel"] == "j-hartmann/emotion-english-distilroberta-base"
    assert health["voiceModel"] == "ehcalabres/wav2vec2-lg-xlsr-en-speech-emotion-recognition"
    assert health["loadedModels"] == {"face": False, "text": False, "voice": False}


def test_analyze_frame_requires_image_content_type():
    response = client.post(
        "/analyze-frame",
        content=b"not an image",
        headers={"Content-Type": "text/plain"},
    )
    assert response.status_code == 415


def test_no_face_frame_is_rejected_before_model_inference():
    image = Image.new("RGB", (160, 120), "white")
    image_bytes = io.BytesIO()
    image.save(image_bytes, format="JPEG")
    response = client.post(
        "/analyze-frame",
        content=image_bytes.getvalue(),
        headers={"Content-Type": "image/jpeg"},
    )
    assert response.status_code == 422


def test_pretrained_checkpoint_returns_seven_probabilities():
    predictions = classify_face(make_test_face())
    assert len(predictions) == 7
    assert {item["label"] for item in predictions} == {
        "angry", "disgust", "fear", "happy", "neutral", "sad", "surprise"
    }
    assert all(math.isfinite(item["score"]) and 0 <= item["score"] <= 1 for item in predictions)
    assert abs(sum(item["score"] for item in predictions) - 1) < 1e-5


def test_face_classifier_supports_residual_masking_onnx_without_loading_checkpoint(monkeypatch):
    class Session:
        def run(self, _outputs, inputs):
            tensor = inputs["input"]
            assert tensor.shape == (1, 3, 224, 224)
            assert tensor.dtype == np.float32
            return [np.array([[0.1, -1.0, 0.2, 0.3, 2.0, -0.2, 0.0]], dtype=np.float32)]

    processor = {
        "type": "residual_masking_onnx",
        "input_name": "input",
        "labels": {
            0: "angry",
            1: "disgust",
            2: "fear",
            3: "happy",
            4: "sad",
            5: "surprise",
            6: "neutral",
        },
    }
    monkeypatch.setattr("services.face_service.load_face_model", lambda: (processor, Session()))

    predictions = classify_face(make_test_face())

    assert predictions[0]["label"] == "sad"
    assert len(predictions) == 7
    assert abs(sum(item["score"] for item in predictions) - 1) < 1e-5


def test_text_endpoint_returns_model_predictions(monkeypatch):
    expected = {
        "model": "test-text-model",
        "predictions": [{"label": "nervousness", "score": 0.8}],
        "emotion": "Anxiety",
        "topEmotion": "nervousness",
        "confidence": 0.8,
        "indicators": ["Concern-related emotion signals"],
    }
    monkeypatch.setattr(text_router, "classify_text", lambda _reflection: expected)

    response = client.post("/analyze-text", json={"reflection": "I feel nervous about the upcoming exam."})

    assert response.status_code == 200
    assert response.json() == expected


def test_text_endpoint_rejects_too_short_reflections():
    response = client.post("/analyze-text", json={"reflection": "Too short"})
    assert response.status_code == 400


def test_voice_endpoint_rejects_unsupported_audio_type():
    response = client.post(
        "/analyze-voice",
        content=b"audio",
        headers={"Content-Type": "application/octet-stream"},
    )
    assert response.status_code == 415


def test_voice_endpoint_returns_audio_predictions(monkeypatch):
    expected = {
        "model": "test-voice-model",
        "predictions": [{"label": "sad", "score": 0.7}],
        "emotion": "Sadness",
        "confidence": 0.7,
        "durationSeconds": 3.0,
    }
    monkeypatch.setattr(voice_router, "decode_voice_audio", lambda _audio: np.zeros(48_000, dtype=np.float32))
    monkeypatch.setattr(voice_router, "classify_voice", lambda _audio: expected)

    response = client.post(
        "/analyze-voice",
        content=b"mock audio bytes",
        headers={"Content-Type": "audio/webm"},
    )

    assert response.status_code == 200
    assert response.json() == expected


def test_text_classifier_maps_multilabel_scores_without_loading_a_checkpoint(monkeypatch):
    class Tokenizer:
        def __call__(self, _text, **_options):
            return {"input_ids": torch.tensor([[1, 2, 3]])}

    class Model:
        config = SimpleNamespace(
            num_labels=3,
            problem_type="single_label_classification",
            id2label={0: "fear", 1: "joy", 2: "neutral"},
        )

        def __call__(self, **_inputs):
            return SimpleNamespace(logits=torch.tensor([[2.0, 0.5, -1.0]]))

    monkeypatch.setattr("services.text_service.load_text_model", lambda: (Tokenizer(), Model()))

    result = classify_text("I feel uncertain about what comes next.")

    assert result["emotion"] == "Fear"
    assert result["topEmotion"] == "fear"
    assert result["predictions"][0]["score"] > result["predictions"][1]["score"]
    assert all(0 <= item["score"] <= 1 for item in result["predictions"])


def test_voice_classifier_maps_four_emotion_scores_without_loading_a_checkpoint(monkeypatch):
    class FeatureExtractor:
        def __call__(self, audio, **_options):
            return {"input_values": torch.from_numpy(np.asarray(audio)[None, :])}

    class Model:
        config = SimpleNamespace(id2label={0: "neutral", 1: "happy", 2: "sad", 3: "angry"})

        def __call__(self, **_inputs):
            return SimpleNamespace(logits=torch.tensor([[0.0, 0.5, 3.0, 0.2]]))

    monkeypatch.setattr("services.voice_service.load_voice_model", lambda: (FeatureExtractor(), Model()))

    result = classify_voice(np.zeros(48_000, dtype=np.float32))

    assert result["emotion"] == "Sadness"
    assert result["predictions"][0]["label"] == "sad"
    assert result["durationSeconds"] == 3.0
    assert abs(sum(item["score"] for item in result["predictions"]) - 1) < 1e-5


def test_voice_emotion_head_uses_checkpoint_parameter_names():
    head = VoiceEmotionHead(SimpleNamespace(hidden_size=16, num_labels=8, final_dropout=0.0))
    assert set(head.state_dict()) == {
        "dense.weight",
        "dense.bias",
        "output.weight",
        "output.bias",
    }


def test_voice_audio_decoder_resamples_a_real_wav_recording():
    audio = decode_voice_audio(make_wav_audio(3))
    assert audio.dtype == np.float32
    assert len(audio) == 48_000


def test_voice_audio_decoder_rejects_recordings_shorter_than_two_seconds():
    with pytest.raises(HTTPException) as error:
        decode_voice_audio(make_wav_audio(1))
    assert error.value.status_code == 422
