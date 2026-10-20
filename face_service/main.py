from fastapi import FastAPI

from routers.face import router as face_router
from routers.health import router as health_router
from routers.text import router as text_router
from routers.voice import router as voice_router


def create_app() -> FastAPI:
    application = FastAPI(title="WellNexa Signal Inference", version="1.0.0")
    application.include_router(health_router)
    application.include_router(face_router)
    application.include_router(text_router)
    application.include_router(voice_router)
    return application


app = create_app()
