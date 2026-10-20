import io
from typing import Any

import av
import numpy as np
import torch
from fastapi import HTTPException

from config import (
    AUDIO_SAMPLE_RATE,
    DEVICE,
    INFERENCE_LOCK,
    MAX_AUDIO_SECONDS,
    ENGLISH_VOICE_MODEL_ID,
    VOICE_MODEL_ID,
)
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
    window_size = 4 * AUDIO_SAMPLE_RATE
    hop_size = window_size // 2
    if len(audio) <= window_size:
        windows = [audio]
    else:
        final_start = len(audio) - window_size
        starts = list(range(0, final_start + 1, hop_size))
        if final_start - starts[-1] >= hop_size // 2:
            starts.append(final_start)
        windows = [audio[start:start + window_size] for start in starts]

    with INFERENCE_LOCK, torch.inference_mode():
        window_scores = []
        for window in windows:
            if VOICE_MODEL_ID == ENGLISH_VOICE_MODEL_ID:
                inputs = processor(
                    window,
                    sampling_rate=AUDIO_SAMPLE_RATE,
                    return_tensors="np",
                    padding=True,
                )
                model_inputs = {item.name for item in model.get_inputs()}
                feed = {
                    name: value
                    for name, value in inputs.items()
                    if name in model_inputs
                }
                logits = model.run(None, feed)[0][0]
                logits = np.asarray(logits, dtype=np.float32)
                exp_logits = np.exp(logits - np.max(logits))
                probabilities = exp_logits / exp_logits.sum()
                window_scores.append(torch.from_numpy(probabilities))
            else:
                inputs = processor(
                    window,
                    sampling_rate=AUDIO_SAMPLE_RATE,
                    return_tensors="pt",
                    padding=True,
                )
                inputs = {name: tensor.to(DEVICE) for name, tensor in inputs.items()}
                logits = model(**inputs).logits[0]
                window_scores.append(torch.softmax(logits, dim=-1))
        probabilities = torch.stack(window_scores).mean(dim=0)

    labels = (
        {
            0: "angry",
            1: "calm",
            2: "disgust",
            3: "fearful",
            4: "happy",
            5: "sad",
            6: "surprised",
        }
        if VOICE_MODEL_ID == ENGLISH_VOICE_MODEL_ID
        else model.config.id2label
    )
    label_names = {
        "ang": "anger",
        "hap": "happiness",
        "neu": "neutral",
        "sad": "sadness",
    }
    predictions = [
        {
            "label": label_names.get(
                str(labels.get(index, labels.get(str(index), index))).lower(),
                str(labels.get(index, labels.get(str(index), index))).lower(),
            ),
            "score": float(probability),
        }
        for index, probability in enumerate(probabilities.cpu().tolist())
    ]
    predictions.sort(key=lambda item: item["score"], reverse=True)
    emotion_names = {
        "ang": "Anger", "angry": "Anger", "anger": "Anger",
        "calm": "Calm", "disgust": "Disgust", "fearful": "Fear", "fear": "Fear",
        "hap": "Happiness", "happy": "Happiness", "happiness": "Happiness", "joy": "Joy",
        "enthusiasm": "Enthusiasm",
        "sad": "Sadness", "sadness": "Sadness", "neu": "Neutral", "neutral": "Neutral",
        "surprised": "Surprise", "surprise": "Surprise",
    }
    result = {
        "model": VOICE_MODEL_ID,
        "predictions": predictions,
        "emotion": emotion_names.get(predictions[0]["label"], predictions[0]["label"].title()),
        "confidence": predictions[0]["score"],
        "durationSeconds": round(len(audio) / AUDIO_SAMPLE_RATE, 2),
        "segmentsAnalyzed": len(windows),
    }
    if VOICE_MODEL_ID == ENGLISH_VOICE_MODEL_ID:
        result["supportedLanguages"] = ["English"]
    return result
