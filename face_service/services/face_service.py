from typing import Any

import cv2
import numpy as np
import torch
from fastapi import HTTPException
from PIL import Image

from config import DEVICE, FACE_DETECTOR, INFERENCE_LOCK
from model_registry import load_face_model


def crop_largest_face(image_bytes: bytes) -> Image.Image:
    encoded = np.frombuffer(image_bytes, dtype=np.uint8)
    frame = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="Image could not be decoded.")

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = FACE_DETECTOR.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
    if len(faces) == 0:
        raise HTTPException(status_code=422, detail="No face was detected in this frame.")

    frame_height, frame_width = frame.shape[:2]
    x, y, width, height = max(faces, key=lambda box: int(box[2]) * int(box[3]))
    padding_x = int(width * 0.15)
    padding_y = int(height * 0.15)
    left = max(0, int(x) - padding_x)
    top = max(0, int(y) - padding_y)
    right = min(frame_width, int(x + width) + padding_x)
    bottom = min(frame_height, int(y + height) + padding_y)
    crop = cv2.cvtColor(frame[top:bottom, left:right], cv2.COLOR_BGR2RGB)
    return Image.fromarray(crop)


def classify_face(face_image: Image.Image) -> list[dict[str, float | str]]:
    processor, model = load_face_model()
    if isinstance(processor, dict) and processor.get("type") == "residual_masking_onnx":
        face = face_image.convert("L").resize((224, 224), Image.Resampling.BILINEAR)
        pixels = np.asarray(face, dtype=np.float32)
        tensor = (np.stack([pixels, pixels, pixels])[None] / 255.0).astype(np.float32)

        with INFERENCE_LOCK:
            logits = model.run(None, {processor["input_name"]: tensor})[0][0]

        logits = logits - np.max(logits)
        probabilities = np.exp(logits) / np.sum(np.exp(logits))
        labels: dict[int, str] = processor["labels"]
        predictions = [
            {
                "label": labels[index],
                "score": float(probability),
            }
            for index, probability in enumerate(probabilities.tolist())
        ]
        return sorted(predictions, key=lambda item: item["score"], reverse=True)[:7]

    inputs = processor(images=face_image, return_tensors="pt")
    inputs = {name: tensor.to(DEVICE) for name, tensor in inputs.items()}

    with INFERENCE_LOCK, torch.inference_mode():
        probabilities = torch.softmax(model(**inputs).logits[0], dim=-1)

    labels: dict[int | str, Any] = model.config.id2label
    predictions = [
        {
            "label": str(labels.get(index, labels.get(str(index), index))).lower(),
            "score": float(probability),
        }
        for index, probability in enumerate(probabilities.cpu().tolist())
    ]
    return sorted(predictions, key=lambda item: item["score"], reverse=True)[:7]
