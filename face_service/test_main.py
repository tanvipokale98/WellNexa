import io
import math

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from main import app, classify_face, crop_largest_face

client = TestClient(app)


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
    assert response.json()["model"] == "trpakov/vit-face-expression"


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
