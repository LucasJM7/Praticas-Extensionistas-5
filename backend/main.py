from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="CrecheNow API",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers import auth, people, notifications, routines, agenda, cardapio, calendar, messages
app.include_router(auth.router)
app.include_router(people.router)
app.include_router(notifications.router)
app.include_router(routines.router)
app.include_router(agenda.router)
app.include_router(cardapio.router)
app.include_router(calendar.router)
app.include_router(messages.router)

from seed import seed
seed()

@app.get("/")
def read_root():
    return {
        "message": "CrecheNow API está rodando",
        "docs": "/docs",
        "openapi": "/openapi.json"
    }
