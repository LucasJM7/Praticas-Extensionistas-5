from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
import os
import json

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
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        person_id: int = int(payload.get("sub"))  # >>> sub é string agora
        if person_id is None:
            raise HTTPException(status_code=401, detail="Token inválido")
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido")

    from models import Login, Person
    login = db.query(Login).filter(Login.person_id == person_id).first()
    if not login:
        raise HTTPException(status_code=401, detail="Usuário não encontrado")
    person = db.query(Person).filter(Person.id == person_id).first()
    return {"login": login, "person": person}

def _get_perms(login) -> dict:
    try:
        return json.loads(login.permissions) if login.permissions else {}
    except (json.JSONDecodeError, TypeError):
        return {}

def require_perm(perm: str):
    """Exige que o usuário seja secretaria E tenha a permissão dada."""
    def _dep(current_user=Depends(get_current_user)):
        login = current_user["login"]
        if login.role != "secretary":
            raise HTTPException(status_code=403, detail="Apenas secretaria pode executar esta ação")
        if not _get_perms(login).get(perm, False):
            raise HTTPException(status_code=403, detail=f"Sem permissão: {perm}")
        return current_user
    return _dep

def require_secretary():
    def _dep(current_user=Depends(get_current_user)):
        if current_user["login"].role != "secretary":
            raise HTTPException(status_code=403, detail="Apenas secretaria")
        return current_user
    return _dep

def require_agenda_editor():
    """Professor sempre pode; secretaria precisa de can_edit_agenda."""
    def _dep(current_user=Depends(get_current_user)):
        role = current_user["login"].role
        if role == "teacher":
            return current_user
        if role == "secretary":
            if not _get_perms(current_user["login"]).get("can_edit_agenda", False):
                raise HTTPException(status_code=403, detail="Sem permissão: can_edit_agenda")
            return current_user
        raise HTTPException(status_code=403, detail="Sem permissão")
    return _dep
