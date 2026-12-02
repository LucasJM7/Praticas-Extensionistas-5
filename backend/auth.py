from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import os

from database import get_db

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY não configurada")

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 720

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    try:
        token = credentials.credentials
        print(f"[AUTH] Token recebido: {token[:50]}...")  # LOG
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print(f"[AUTH] Payload decodificado: {payload}")  # LOG
        person_id: int = int(payload.get("sub"))
        if person_id is None:
            print(f"[AUTH] person_id é None no payload")  # LOG
            raise HTTPException(status_code=401, detail="Token inválido")
    except JWTError as e:
        print(f"[AUTH] JWTError: {e}")  # LOG
        raise HTTPException(status_code=401, detail="Token inválido")
    
    from models import Login, Person
    login = db.query(Login).filter(Login.person_id == person_id).first()
    if not login:
        print(f"[AUTH] Login não encontrado para person_id={person_id}")  # LOG
        raise HTTPException(status_code=401, detail="Usuário não encontrado")
    
    person = db.query(Person).filter(Person.id == person_id).first()
    return {"login": login, "person": person}
