from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import os, json
from database import get_db

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY não configurada")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 720

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

def verify_password(p, h): return pwd_context.verify(p, h)
def get_password_hash(p): return pwd_context.hash(p)

def create_access_token(data: dict):
    to_encode = data.copy()
    to_encode.update({"exp": datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        person_id = int(payload.get("sub"))
        if person_id is None:
            raise HTTPException(401, "Token inválido")
    except (JWTError, ValueError, TypeError):
        raise HTTPException(401, "Token inválido")
    from models import Login, Person
    login = db.query(Login).filter(Login.person_id == person_id).first()
    if not login:
        raise HTTPException(401, "Usuário não encontrado")
    person = db.query(Person).filter(Person.id == person_id).first()
    return {"login": login, "person": person}

def _get_perms(login) -> dict:
    try:
        return json.loads(login.permissions) if login.permissions else {}
    except (json.JSONDecodeError, TypeError):
        return {}

def require_perm(perm: str):
    def _dep(current_user=Depends(get_current_user)):
        if not _get_perms(current_user["login"]).get(perm, True):
            raise HTTPException(403, f"Sem permissão: {perm}")
        return current_user
    return _dep
