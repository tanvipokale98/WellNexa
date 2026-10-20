from typing import Any

import torch

from config import DEVICE, INFERENCE_LOCK, TEXT_MODEL_ID
from model_registry import load_text_model


def classify_text(reflection: str) -> dict[str, Any]:
    tokenizer, model = load_text_model()
    inputs = tokenizer(reflection, return_tensors="pt", truncation=True, max_length=256)
    inputs = {name: tensor.to(DEVICE) for name, tensor in inputs.items()}

    with INFERENCE_LOCK, torch.inference_mode():
        logits = model(**inputs).logits[0]
        probabilities = (
            torch.sigmoid(logits)
            if model.config.problem_type == "multi_label_classification"
            else torch.softmax(logits, dim=-1)
        )

    labels = model.config.id2label
    predictions = [
        {
            "label": str(labels.get(index, labels.get(str(index), index))).lower(),
            "score": float(probability),
        }
        for index, probability in enumerate(probabilities.cpu().tolist())
    ]
    predictions.sort(key=lambda item: item["score"], reverse=True)
    emotion_groups = {
        "Frustration": {"anger", "disgust"},
        "Fear": {"fear"},
        "Positive": {"joy"},
        "Sadness": {"sadness"},
        "Neutral": {"neutral"},
        "Surprise": {"surprise"},
    }
    emotion = next(
        (group for group, labels_in_group in emotion_groups.items()
         if predictions[0]["label"] in labels_in_group),
        "Neutral",
    )
    indicators = []
    if emotion in {"Anxiety", "Fear", "Sadness", "Frustration"}:
        indicators.append("Concern-related emotion signals")
    if emotion == "Positive":
        indicators.append("Positive emotion signals")
    if not indicators:
        indicators.append("No strong emotion signal detected")

    return {
        "model": TEXT_MODEL_ID,
        "predictions": predictions[:5],
        "emotion": emotion,
        "topEmotion": predictions[0]["label"],
        "confidence": predictions[0]["score"],
        "indicators": indicators,
    }