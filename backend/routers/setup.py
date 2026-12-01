from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Person, Login, Secretary, Teacher, Parent, Student
from auth import get_password_hash, get_current_user
from pydantic import BaseModel
from typing import Optional

router = APIRouter(prefix="/api", tags=["setup"])

class FirstUserRequest(BaseModel):
    name: str
    email: str
    senha: str

@router.post("/setup/first-user")
def create_first_user(request: FirstUserRequest, db: Session = Depends(get_db)):
    """Cria o primeiro usuário (admin) apenas se o banco estiver vazio."""
    if db.query(Person).first():
        raise HTTPException(status_code=400, detail="Banco já possui usuários.")
    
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
    
    return {"message": "Primeiro usuário criado!", "person_id": person.id}

class CreatePersonRequest(BaseModel):
    name: str
    email: Optional[str] = None
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    role: str
    class_: Optional[str] = None
    allergies: Optional[str] = None
    is_junior: bool = False
    senha: Optional[str] = None

@router.post("/setup/create-person")
def create_person(request: CreatePersonRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Cria uma pessoa e opcionalmente um login. Apenas secretários plenos."""
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos podem criar usuários")
    
    if request.email and db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    person = Person(
        name=request.name,
        email=request.email,
        birth_date=request.birth_date,
        phone=request.phone
    )
    db.add(person)
    db.flush()
    
    if request.role == "student":
        if not request.class_:
            raise HTTPException(status_code=400, detail="Aluno deve ter uma turma")
        student = Student(person_id=person.id, class_=request.class_, allergies=request.allergies)
        db.add(student)
    elif request.role == "teacher":
        if not request.class_:
            raise HTTPException(status_code=400, detail="Professor deve ter uma turma")
        teacher = Teacher(person_id=person.id, class_=request.class_)
        db.add(teacher)
    elif request.role == "parent":
        parent = Parent(person_id=person.id)
        db.add(parent)
    elif request.role == "secretary":
        secretary = Secretary(person_id=person.id, is_junior=request.is_junior)
        db.add(secretary)
    else:
        raise HTTPException(status_code=400, detail="Role inválido")
    
    if request.senha and request.email:
        login = Login(
            person_id=person.id,
            email=request.email,
            hashed_password=get_password_hash(request.senha),
            role=request.role,
            is_junior=request.is_junior if request.role == "secretary" else False
        )
        db.add(login)
    
    db.commit()
    db.refresh(person)
    
    return {
        "message": f"{request.role.capitalize()} criado com sucesso!",
        "person_id": person.id,
        "email": request.email
    }
