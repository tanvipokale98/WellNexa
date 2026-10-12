import io
from typing import Any

import av
import numpy as np
import torch
from fastapi import HTTPException

from config import AUDIO_SAMPLE_RATE, DEVICE, INFERENCE_LOCK, MAX_AUDIO_SECONDS, VOICE_MODEL_ID
from model_registry import load_voice_model


def decode_voice_audio(audio_bytes: bytes) -> np.ndarray:
    try:
        container = av.open(io.BytesIO(audio_bytes), mode="r")
        stream = next((item for item in container.streams if item.type == "audio"), None)
        if stream is None:
            raise HTTPException(status_code=400, detail="Audio track was not found.")

        resampler = av.AudioResampler(format="fltp", layout="mono", rate=AUDIO_SAMPLE_RATE)
        samples = []
        sample_count = 0
        for frame in container.decode(stream):
            for converted in resampler.resample(frame):
                chunk = converted.to_ndarray().reshape(-1)
                sample_count += chunk.size
                if sample_count > MAX_AUDIO_SECONDS * AUDIO_SAMPLE_RATE:
                    raise HTTPException(status_code=413, detail="Audio must be 30 seconds or shorter.")
                samples.append(chunk)
        for converted in resampler.resample(None):
            chunk = converted.to_ndarray().reshape(-1)
            sample_count += chunk.size
            if sample_count > MAX_AUDIO_SECONDS * AUDIO_SAMPLE_RATE:
                raise HTTPException(status_code=413, detail="Audio must be 30 seconds or shorter.")
            samples.append(chunk)
        container.close()
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=400, detail="Audio could not be decoded.") from error

    if sample_count < 2 * AUDIO_SAMPLE_RATE:
        raise HTTPException(status_code=422, detail="Record at least 2 seconds of audio.")
    return np.concatenate(samples).astype(np.float32, copy=False)


def classify_voice(audio: np.ndarray) -> dict[str, Any]:
    processor, model = load_voice_model()
    inputs = processor(audio, sampling_rate=AUDIO_SAMPLE_RATE, return_tensors="pt", padding=True)
    inputs = {name: tensor.to(DEVICE) for name, tensor in inputs.items()}

    with INFERENCE_LOCK, torch.inference_mode():
        probabilities = torch.softmax(model(**inputs).logits[0], dim=-1)

    labels = model.config.id2label
    predictions = [
        {
            "label": str(labels.get(index, labels.get(str(index), index))).lower(),
            "score": float(probability),
        }
        for index, probability in enumerate(probabilities.cpu().tolist())
    ]
    predictions.sort(key=lambda item: item["score"], reverse=True)
    emotion_names = {
        "ang": "Frustration", "angry": "Frustration", "anger": "Frustration",
        "calm": "Calm", "disgust": "Frustration", "fearful": "Fear", "fear": "Fear",
        "hap": "Positive", "happy": "Positive", "joy": "Positive",
        "sad": "Sadness", "sadness": "Sadness", "neu": "Neutral", "neutral": "Neutral",
        "surprised": "Surprise", "surprise": "Surprise",
    }
    return {
        "model": VOICE_MODEL_ID,
        "predictions": predictions,
        "emotion": emotion_names.get(predictions[0]["label"], predictions[0]["label"].title()),
        "confidence": predictions[0]["score"],
        "durationSeconds": round(len(audio) / AUDIO_SAMPLE_RATE, 2),
    }