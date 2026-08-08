from fastapi import APIRouter

from app.api.v1 import auth, chat, documents, exams, plan, sessions

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(sessions.router)
api_router.include_router(documents.router)
api_router.include_router(plan.router)
api_router.include_router(exams.router)
api_router.include_router(chat.router)
