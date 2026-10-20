import io

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from PIL import Image

from config import FACE_MODEL_ID, MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS
from services.face_service import classify_face, crop_largest_face

router = APIRouter()


@router.post("/analyze-frame")
async def analyze_frame(request: Request) -> dict:
    if request.headers.get("content-type", "").split(";")[0].strip() not in {"image/jpeg", "image/png"}:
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
        "model": FACE_MODEL_ID,
        "predictions": predictions,
        "topExpression": predictions[0]["label"],
        "confidence": predictions[0]["score"],
    }