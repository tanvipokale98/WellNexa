from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

from config import MAX_AUDIO_BYTES
from services.voice_service import classify_voice, decode_voice_audio

router = APIRouter()
supported_audio_types = {"audio/webm", "audio/ogg", "audio/wav", "audio/mp4"}


@router.post("/analyze-voice")
async def analyze_voice(request: Request) -> dict:
    media_type = request.headers.get("content-type", "").split(";")[0].strip()
    if media_type not in supported_audio_types:
        raise HTTPException(status_code=415, detail="Send WebM, Ogg, WAV, or MP4 audio.")

    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_AUDIO_BYTES:
                raise HTTPException(status_code=413, detail="Audio must be between 1 byte and 8 MB.")
        except ValueError as error:
            raise HTTPException(status_code=400, detail="Audio content length is invalid.") from error

    audio_buffer = bytearray()
    async for chunk in request.stream():
        if len(audio_buffer) + len(chunk) > MAX_AUDIO_BYTES:
            raise HTTPException(status_code=413, detail="Audio must be between 1 byte and 8 MB.")
        audio_buffer.extend(chunk)
    if not audio_buffer:
        raise HTTPException(status_code=413, detail="Audio must be between 1 byte and 8 MB.")

    audio = await run_in_threadpool(decode_voice_audio, bytes(audio_buffer))
    return await run_in_threadpool(classify_voice, audio)