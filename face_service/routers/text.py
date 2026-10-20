from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

from config import MAX_TEXT_CHARACTERS
from services.text_service import classify_text

router = APIRouter()


@router.post("/analyze-text")
async def analyze_text(request: Request) -> dict:
    payload = await request.json()
    reflection = payload.get("reflection") if isinstance(payload, dict) else None
    if not isinstance(reflection, str) or not 12 <= len(reflection.strip()) <= MAX_TEXT_CHARACTERS:
        raise HTTPException(status_code=400, detail="Reflection must contain 12 to 500 characters.")
    return await run_in_threadpool(classify_text, reflection.strip())