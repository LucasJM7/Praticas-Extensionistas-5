from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Login, Person
from schemas import LoginRequest, LoginResponse
from auth import verify_password, create_access_token

router = APIRouter(prefix="/api", tags=["auth"])

@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    login_obj = db.query(Login).filter(Login.email == request.email).first()
    if not login_obj or not verify_password(request.senha, login_obj.hashed_password):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    
    person = db.query(Person).filter(Person.id == login_obj.person_id).first()
    token = create_access_token({"sub": person.id, "role": login_obj.role})
    
    return LoginResponse(
        token=token, role=login_obj.role, name=person.name,
        person_id=person.id, class_=person.class_, is_junior=login_obj.is_junior
    )
