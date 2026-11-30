from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import engine, Base
from routers import auth, people, notifications, routines, messages

Base.metadata.create_all(bind=engine)

app = FastAPI(title="CrecheNow API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(people.router)
app.include_router(notifications.router)
app.include_router(routines.router)
app.include_router(messages.router)

@app.get("/")
def root():
    return {"message": "CrecheNow API está rodando"}
