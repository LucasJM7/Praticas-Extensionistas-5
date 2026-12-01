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
    """Cria o primeiro admin apenas se o banco estiver vazio."""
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
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    role: str  # student, parent, teacher, secretary
    class_: Optional[str] = None  # obrigatório para student e teacher
    allergies: Optional[str] = None  # apenas para student
    is_junior: bool = False  # apenas para secretary

@router.post("/setup/create-person")
def create_person(request: CreatePersonRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Cadastra uma pessoa no sistema (sem login). Apenas secretários plenos."""
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos podem cadastrar pessoas")
    
    if request.role == "student" and not request.class_:
        raise HTTPException(status_code=400, detail="Aluno deve ter uma turma")
    if request.role == "teacher" and not request.class_:
        raise HTTPException(status_code=400, detail="Professor deve ter uma turma")
    if request.role not in ["student", "parent", "teacher", "secretary"]:
        raise HTTPException(status_code=400, detail="Tipo de pessoa inválido")
    
    person = Person(
        name=request.name,
        birth_date=request.birth_date,
        phone=request.phone
    )
    db.add(person)
    db.flush()
    
    if request.role == "student":
        record = Student(person_id=person.id, class_=request.class_, allergies=request.allergies)
    elif request.role == "teacher":
        record = Teacher(person_id=person.id, class_=request.class_)
    elif request.role == "parent":
        record = Parent(person_id=person.id)
    elif request.role == "secretary":
        record = Secretary(person_id=person.id, is_junior=request.is_junior)
    
    db.add(record)
    db.commit()
    db.refresh(person)
    
    return {
        "message": f"{request.role.capitalize()} cadastrado(a) com sucesso!",
        "person_id": person.id,
        "name": person.name
    }

class CreateLoginRequest(BaseModel):
    person_id: int
    email: str
    senha: str

@router.post("/setup/create-login")
def create_login(request: CreateLoginRequest, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Cria login para uma pessoa já cadastrada. Apenas secretários plenos."""
    if current_user["login"].role != "secretary" or current_user["login"].is_junior:
        raise HTTPException(status_code=403, detail="Apenas secretários plenos podem criar logins")
    
    if db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    
    person = db.query(Person).filter(Person.id == request.person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    
    if db.query(Login).filter(Login.person_id == request.person_id).first():
        raise HTTPException(status_code=400, detail="Esta pessoa já possui um login")
    
    role = None
    is_junior = False
    if db.query(Student).filter(Student.person_id == person.id).first():
        raise HTTPException(status_code=400, detail="Alunos não podem ter login")
    elif db.query(Teacher).filter(Teacher.person_id == person.id).first():
        role = "teacher"
    elif db.query(Parent).filter(Parent.person_id == person.id).first():
        role = "parent"
    elif db.query(Secretary).filter(Secretary.person_id == person.id).first():
        role = "secretary"
        secretary = db.query(Secretary).filter(Secretary.person_id == person.id).first()
        is_junior = secretary.is_junior
    else:
        raise HTTPException(status_code=400, detail="Tipo de pessoa não suportado para login")
    
    if not person.email:
        person.email = request.email
    
    login = Login(
        person_id=person.id,
        email=request.email,
        hashed_password=get_password_hash(request.senha),
        role=role,
        is_junior=is_junior
    )
    db.add(login)
    db.commit()
    
    return {
        "message": f"Login criado com sucesso para {person.name}!",
        "person_id": person.id,
        "email": request.email,
        "role": role
    }

@router.get("/setup/people-without-login")
def list_people_without_login(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Lista pessoas que ainda não têm login (para a secretaria criar)."""
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretários")
    
    # Busca todas as pessoas
    people = db.query(Person).all()
    result = []
    
    for p in people:
        has_login = db.query(Login).filter(Login.person_id == p.id).first() is not None
        
        # Determina tipo
        person_type = "unknown"
        class_ = None
        if db.query(Student).filter(Student.person_id == p.id).first():
            person_type = "student"
            s = db.query(Student).filter(Student.person_id == p.id).first()
            class_ = s.class_
        elif db.query(Teacher).filter(Teacher.person_id == p.id).first():
            person_type = "teacher"
            t = db.query(Teacher).filter(Teacher.person_id == p.id).first()
            class_ = t.class_
        elif db.query(Parent).filter(Parent.person_id == p.id).first():
            person_type = "parent"
        elif db.query(Secretary).filter(Secretary.person_id == p.id).first():
            person_type = "secretary"
        
        # Alunos nunca precisam de login
        if person_type == "student":
            continue
        
        result.append({
            "id": p.id,
            "name": p.name,
            "email": p.email,
            "phone": p.phone,
            "type": person_type,
            "class_": class_,
            "has_login": has_login
        })
    
    return result

@router.get("/setup/logins")
def list_logins(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Lista todos os logins do sistema."""
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretários")
    
    logins = db.query(Login).all()
    result = []
    for l in logins:
        person = db.query(Person).filter(Person.id == l.person_id).first()
        result.append({
            "id": l.id,
            "person_id": l.person_id,
            "person_name": person.name if person else "Desconhecido",
            "email": l.email,
            "role": l.role,
            "is_junior": l.is_junior
        })
    
    return result
