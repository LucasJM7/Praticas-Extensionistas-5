from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import outerjoin
from database import get_db
from models import Person, Login, Secretary, Teacher, Parent, Student
from auth import get_password_hash, get_current_user
from pydantic import BaseModel
from typing import Optional
from datetime import datetime

router = APIRouter(prefix="/api", tags=["setup"])

class FirstUserRequest(BaseModel):
    name: str
    email: str
    senha: str

@router.post("/setup/first-user")
def create_first_user(request: FirstUserRequest, db: Session = Depends(get_db)):
    if db.query(Person).first():
        raise HTTPException(status_code=400, detail="Banco já possui usuários.")
    person = Person(name=request.name, email=request.email)
    db.add(person)
    db.flush()
    db.add(Secretary(person_id=person.id, is_junior=False))
    db.flush()
    db.add(Login(person_id=person.id, email=request.email,
                 hashed_password=get_password_hash(request.senha),
                 role="secretary", is_junior=False))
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
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos podem criar usuários")
    if request.email and db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")

    person = Person(
        name=request.name,
        email=request.email or None,
        phone=request.phone or None,
        birth_date=datetime.fromisoformat(request.birth_date) if request.birth_date else None,
    )
    db.add(person)
    db.flush()

    if request.role == "student":
        if not request.class_:
            raise HTTPException(status_code=400, detail="Aluno deve ter uma turma")
        db.add(Student(person_id=person.id, class_=request.class_, allergies=request.allergies))
    elif request.role == "teacher":
        if not request.class_:
            raise HTTPException(status_code=400, detail="Professor deve ter uma turma")
        db.add(Teacher(person_id=person.id, class_=request.class_))
    elif request.role == "parent":
        db.add(Parent(person_id=person.id))
    elif request.role == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=request.is_junior))
    else:
        raise HTTPException(status_code=400, detail="Role inválido")

    if request.senha and request.email:
        db.add(Login(person_id=person.id, email=request.email,
                     hashed_password=get_password_hash(request.senha),
                     role=request.role,
                     is_junior=request.is_junior if request.role == "secretary" else False))
    db.commit()
    db.refresh(person)
    return {"message": f"{request.role.capitalize()} criado com sucesso!", "person_id": person.id, "email": request.email}

class CreateLoginRequest(BaseModel):
    person_id: int
    email: str
    senha: str

@router.post("/setup/create-login")
def create_login(request: CreateLoginRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos podem criar logins")
    if len(request.senha) < 6:
        raise HTTPException(status_code=400, detail="Senha deve ter no mínimo 6 caracteres")
    person = db.query(Person).filter(Person.id == request.person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    if db.query(Login).filter(Login.person_id == person.id).first():
        raise HTTPException(status_code=400, detail="Esta pessoa já possui login")
    if db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")

    role = None
    if db.query(Parent).filter(Parent.person_id == person.id).first(): role = "parent"
    elif db.query(Teacher).filter(Teacher.person_id == person.id).first(): role = "teacher"
    elif db.query(Secretary).filter(Secretary.person_id == person.id).first(): role = "secretary"
    if not role:
        raise HTTPException(status_code=400, detail="Alunos não recebem login")

    is_junior = False
    if role == "secretary":
        sec = db.query(Secretary).filter(Secretary.person_id == person.id).first()
        is_junior = sec.is_junior if sec else False

    db.add(Login(person_id=person.id, email=request.email,
                 hashed_password=get_password_hash(request.senha),
                 role=role, is_junior=is_junior))
    person.email = person.email or request.email
    db.commit()
    return {"message": "Login criado com sucesso!", "person_id": person.id}

@router.get("/setup/people-without-login")
def people_without_login(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos")
    with_login_ids = {l.person_id for l in db.query(Login).all()}
    result = []
    for p in db.query(Person).all():
        if p.id in with_login_ids:
            continue
        role = None
        class_ = None
        if db.query(Parent).filter(Parent.person_id == p.id).first(): role = "parent"
        elif t := db.query(Teacher).filter(Teacher.person_id == p.id).first():
            role = "teacher"; class_ = t.class_
        elif db.query(Secretary).filter(Secretary.person_id == p.id).first(): role = "secretary"
        else:
            continue  # alunos ficam de fora
        result.append({"id": p.id, "name": p.name, "type": role, "class_": class_, "has_login": False})
    return result
