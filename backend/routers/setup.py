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
    if db.query(Person).first():
        raise HTTPException(status_code=400, detail="Banco já possui usuários.")
    
    person = Person(name=request.name, email=request.email)
    db.add(person)
    db.flush()
    
    db.add(Secretary(person_id=person.id, is_junior=False))
    db.flush()
    
    db.add(Login(
        person_id=person.id, email=request.email,
        hashed_password=get_password_hash(request.senha),
        role="secretary", is_junior=False
    ))
    db.commit()
    return {"message": "Primeiro usuário criado!", "person_id": person.id}

class CreatePersonRequest(BaseModel):
    name: str
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    role: str  # student, parent, teacher, secretary
    class_: Optional[str] = None
    allergies: Optional[str] = None
    is_junior: bool = False

@router.post("/setup/create-person")
def create_person(request: CreatePersonRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos")
    
    if request.role == "student" and not request.class_:
        raise HTTPException(status_code=400, detail="Aluno deve ter uma turma")
    if request.role == "teacher" and not request.class_:
        raise HTTPException(status_code=400, detail="Professor deve ter uma turma")
    
    person = Person(name=request.name, birth_date=request.birth_date, phone=request.phone)
    db.add(person)
    db.flush()
    
    if request.role == "student":
        db.add(Student(person_id=person.id, class_=request.class_, allergies=request.allergies))
    elif request.role == "teacher":
        db.add(Teacher(person_id=person.id, class_=request.class_))
    elif request.role == "parent":
        db.add(Parent(person_id=person.id))
    elif request.role == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=request.is_junior))
    else:
        raise HTTPException(status_code=400, detail="Tipo inválido")
    
    db.commit()
    return {"message": f"{request.role.capitalize()} cadastrado(a) com sucesso!", "person_id": person.id}

class CreateLoginRequest(BaseModel):
    person_id: int
    email: str
    senha: str

@router.post("/setup/create-login")
def create_login(request: CreateLoginRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos")
    
    if db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    person = db.query(Person).filter(Person.id == request.person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    
    if db.query(Login).filter(Login.person_id == request.person_id).first():
        raise HTTPException(status_code=400, detail="Esta pessoa já possui login")
    
    role = None
    is_junior = False
    if db.query(Student).filter(Student.person_id == person.id).first():
        raise HTTPException(status_code=400, detail="Alunos não podem ter login de acesso")
    elif db.query(Teacher).filter(Teacher.person_id == person.id).first():
        role = "teacher"
    elif db.query(Parent).filter(Parent.person_id == person.id).first():
        role = "parent"
    elif db.query(Secretary).filter(Secretary.person_id == person.id).first():
        role = "secretary"
        is_junior = db.query(Secretary).filter(Secretary.person_id == person.id).first().is_junior
    else:
        raise HTTPException(status_code=400, detail="Tipo não suportado para login")
    
    if not person.email:
        person.email = request.email
        
    db.add(Login(
        person_id=person.id, email=request.email,
        hashed_password=get_password_hash(request.senha),
        role=role, is_junior=is_junior
    ))
    db.commit()
    
    return {"message": f"Login criado para {person.name}!", "email": request.email}

@router.get("/setup/people-without-login")
def list_people_without_login(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretários")
    
    people = db.query(Person).all()
    result = []
    
    for p in people:
        has_login = db.query(Login).filter(Login.person_id == p.id).first() is not None
        person_type = "unknown"
        class_ = None
        
        if db.query(Student).filter(Student.person_id == p.id).first():
            person_type = "student"
            class_ = db.query(Student).filter(Student.person_id == p.id).first().class_
        elif db.query(Teacher).filter(Teacher.person_id == p.id).first():
            person_type = "teacher"
            class_ = db.query(Teacher).filter(Teacher.person_id == p.id).first().class_
        elif db.query(Parent).filter(Parent.person_id == p.id).first():
            person_type = "parent"
        elif db.query(Secretary).filter(Secretary.person_id == p.id).first():
            person_type = "secretary"
            
        if person_type == "student":
            continue # Alunos não aparecem na lista de criação de login
            
        result.append({
            "id": p.id, "name": p.name, "type": person_type, 
            "class_": class_, "has_login": has_login
        })
    
    return result
