from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY não configurada")

app = FastAPI(title="CrecheNow API", docs_url=None, redoc_url=None, openapi_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers import auth, people, notifications, routines, agenda, cardapio, calendar, messages, setup
app.include_router(auth.router)
app.include_router(people.router)
app.include_router(notifications.router)
app.include_router(routines.router)
app.include_router(agenda.router)
app.include_router(cardapio.router)
app.include_router(calendar.router)
app.include_router(messages.router)
app.include_router(setup.router)

@app.get("/")
def root():
    return {"message": "CrecheNow API rodando"}

@app.get("/health")
def health():
    return {"status": "ok"}
