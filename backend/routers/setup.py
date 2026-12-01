from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Person, Login, Secretary
from auth import get_password_hash
from pydantic import BaseModel

router = APIRouter(prefix="/api", tags=["setup"])

class FirstUserRequest(BaseModel):
    name: str
    email: str
    senha: str

@router.post("/setup/first-user")
def create_first_user(request: FirstUserRequest, db: Session = Depends(get_db)):
    """Cria o primeiro usuário (admin) apenas se o banco estiver vazio."""
    if db.query(Person).first():
        raise HTTPException(status_code=400, detail="Banco já possui usuários. Use o login normal.")
    
    person = Person(name=request.name, email=request.email)
    db.add(person)
    db.flush()
    
    secretary = Secretary(person_id=person.id, is_junior=False)
    db.add(secretary)
    db.flush()
    
    login = Login(
        person_id=person.id,
        email=request.email,
        hashed_password=get_password_hash(request.senha),
        role="secretary",
        is_junior=False
    )
    db.add(login)
    db.commit()
    db.refresh(person)
    
    return {
        "message": "Primeiro usuário criado com sucesso!",
        "person_id": person.id,
        "email": request.email
    }
