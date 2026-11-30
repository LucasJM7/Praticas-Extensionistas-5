from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
import os

# Está agora configurado para SQLite padrão e funciona sem configurar nada
# É possível mudar para PostgreSQL no futuro fazendo algo assim: postgresql://user:senha@host:5432/nome_db
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./crechenow.db")

engine = create_engine(
    DATABASE_URL, 
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
