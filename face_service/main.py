import io
import os
import threading
from typing import Any

import cv2
import numpy as np
import torch
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForImageClassification

MODEL_ID = os.getenv("FACE_MODEL_ID", "trpakov/vit-face-expression")
MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_IMAGE_PIXELS = 16_000_000
MODEL_LOCK = threading.Lock()
INFERENCE_LOCK = threading.Lock()
MODEL: Any = None
PROCESSOR: Any = None
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
FACE_DETECTOR = cv2.CascadeClassifier(
    cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
)

app = FastAPI(title="WellNexa Face Inference", version="1.0.0")


def load_model() -> tuple[Any, Any]:
    global MODEL, PROCESSOR

    if MODEL is None or PROCESSOR is None:
        with MODEL_LOCK:
            if MODEL is None or PROCESSOR is None:
                PROCESSOR = AutoImageProcessor.from_pretrained(MODEL_ID)
                MODEL = AutoModelForImageClassification.from_pretrained(MODEL_ID)
                MODEL.to(DEVICE)
                MODEL.eval()
    return PROCESSOR, MODEL


def crop_largest_face(image_bytes: bytes) -> Image.Image:
    encoded = np.frombuffer(image_bytes, dtype=np.uint8)
    frame = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(status_code=400, detail="Image could not be decoded.")

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    faces = FACE_DETECTOR.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=5,
        minSize=(40, 40),
    )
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
    processor, model = load_model()
    inputs = processor(images=face_image, return_tensors="pt")
    inputs = {name: tensor.to(DEVICE) for name, tensor in inputs.items()}

    with INFERENCE_LOCK, torch.inference_mode():
        logits = model(**inputs).logits
        probabilities = torch.softmax(logits[0], dim=-1)

    labels = model.config.id2label
    results = [
        {
            "label": str(labels.get(index, labels.get(str(index), index))).lower(),
            "score": float(probability),
        }
        for index, probability in enumerate(probabilities.cpu().tolist())
    ]
    return sorted(results, key=lambda result: result["score"], reverse=True)[:7]


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "model": MODEL_ID, "loaded": MODEL is not None, "device": str(DEVICE)}


@app.post("/analyze-frame")
async def analyze_frame(request: Request) -> dict[str, Any]:
    if request.headers.get("content-type", "").split(";")[0].strip() not in {
        "image/jpeg",
        "image/png",
    }:
        raise HTTPException(status_code=415, detail="Send a JPEG or PNG image.")

    image_bytes = await request.body()
    if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image must be between 1 byte and 2 MB.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as image:
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise HTTPException(status_code=413, detail="Image dimensions are too large.")
            image.verify()
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=400, detail="Image is invalid.") from error

    face_image = await run_in_threadpool(crop_largest_face, image_bytes)
    predictions = await run_in_threadpool(classify_face, face_image)
    return {
        "model": MODEL_ID,
        "predictions": predictions,
        "topExpression": predictions[0]["label"],
        "confidence": predictions[0]["score"],
    }