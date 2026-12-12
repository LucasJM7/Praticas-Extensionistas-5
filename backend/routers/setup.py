from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Person, Login, Secretary, Teacher, Parent, Student
from auth import get_password_hash, get_current_user, require_perm
from schemas import PermissionsUpdate
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
import json

router = APIRouter(prefix="/api", tags=["setup"])

ALL_PERMS = ["can_create_people","can_edit_menu","can_edit_calendar","can_send_notices",
             "can_edit_agenda","can_manage_logins","can_manage_permissions",
             "can_register_routines","can_send_messages","can_respond_notices"]

def default_perms(role: str) -> dict:
    base = {p: False for p in ALL_PERMS}
    if role == "secretary":
        base.update({p: True for p in ALL_PERMS})
    elif role == "teacher":
        base.update({"can_edit_agenda": True, "can_register_routines": True, "can_send_messages": True})
    elif role == "parent":
        base.update({"can_send_messages": True, "can_respond_notices": True})
    return base

class FirstUserRequest(BaseModel):
    name: str; email: str; senha: str

@router.post("/setup/first-user")
def create_first_user(request: FirstUserRequest, db: Session = Depends(get_db)):
    if db.query(Person).first():
        raise HTTPException(400, "Banco já possui usuários.")
    person = Person(name=request.name, email=request.email)
    db.add(person); db.flush()
    db.add(Secretary(person_id=person.id, is_junior=False)); db.flush()
    db.add(Login(person_id=person.id, email=request.email, hashed_password=get_password_hash(request.senha),
                 role="secretary", is_junior=False, permissions=json.dumps(default_perms("secretary"))))
    db.commit()
    return {"message": "Primeiro usuário criado!", "person_id": person.id}

class CreatePersonRequest(BaseModel):
    name: str
    email: Optional[str] = None
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    role: str
    class_: Optional[str] = None
    allergies: Optional[str] = None
    sex: Optional[str] = None
    observations: Optional[str] = None
    is_junior: bool = False
    senha: Optional[str] = None

@router.post("/setup/create-person")
def create_person(request: CreatePersonRequest, db: Session = Depends(get_db),
                  current_user=Depends(require_perm("can_create_people"))):
    if request.email and db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(400, "Email já cadastrado")
    person = Person(name=request.name, email=request.email or None, phone=request.phone or None,
                    job_title=request.job_title or None,
                    birth_date=datetime.fromisoformat(request.birth_date) if request.birth_date else None)
    db.add(person); db.flush()
    if request.role == "student":
        db.add(Student(person_id=person.id, class_=request.class_, allergies=request.allergies,
                       sex=request.sex, observations=request.observations))
    elif request.role == "teacher":
        db.add(Teacher(person_id=person.id, class_=request.class_))
    elif request.role == "parent":
        db.add(Parent(person_id=person.id))
    elif request.role == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=request.is_junior))
    else:
        raise HTTPException(400, "Role inválido")
    if request.senha and request.email:
        db.add(Login(person_id=person.id, email=request.email, hashed_password=get_password_hash(request.senha),
                     role=request.role, is_junior=request.is_junior if request.role == "secretary" else False,
                     permissions=json.dumps(default_perms(request.role))))
    db.commit(); db.refresh(person)
    return {"message": f"{request.role.capitalize()} criado com sucesso!", "person_id": person.id, "email": request.email}

class CreateLoginRequest(BaseModel):
    person_id: int
    email: str
    senha: str
    permissions: Optional[dict] = None

@router.post("/setup/create-login")
def create_login(request: CreateLoginRequest, db: Session = Depends(get_db),
                 current_user=Depends(require_perm("can_manage_logins"))):
    if len(request.senha) < 6:
        raise HTTPException(400, "Senha deve ter no mínimo 6 caracteres")
    person = db.query(Person).filter(Person.id == request.person_id).first()
    if not person:
        raise HTTPException(404, "Pessoa não encontrada")
    if db.query(Login).filter(Login.person_id == person.id).first():
        raise HTTPException(400, "Esta pessoa já possui login")
    if db.query(Login).filter(Login.email == request.email).first():
        raise HTTPException(400, "Email já cadastrado")
    role = None
    if db.query(Parent).filter(Parent.person_id == person.id).first(): role = "parent"
    elif db.query(Teacher).filter(Teacher.person_id == person.id).first(): role = "teacher"
    elif db.query(Secretary).filter(Secretary.person_id == person.id).first(): role = "secretary"
    if not role:
        raise HTTPException(400, "Alunos não recebem login")
    sec = db.query(Secretary).filter(Secretary.person_id == person.id).first()
    is_junior = bool(sec and sec.is_junior)
    perms = request.permissions if request.permissions else default_perms(role)
    perms = {k: bool(perms.get(k, default_perms(role)[k])) for k in ALL_PERMS}
    db.add(Login(person_id=person.id, email=request.email, hashed_password=get_password_hash(request.senha),
                 role=role, is_junior=is_junior, permissions=json.dumps(perms)))
    person.email = person.email or request.email
    db.commit()
    return {"message": "Login criado com sucesso!", "person_id": person.id}

@router.get("/setup/people-without-login")
def people_without_login(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(403, "Apenas secretaria")
    with_login = {l.person_id for l in db.query(Login).all()}
    out = []
    for p in db.query(Person).all():
        if p.id in with_login: continue
        role = None; class_ = None
        if db.query(Parent).filter(Parent.person_id == p.id).first(): role = "parent"
        elif (t := db.query(Teacher).filter(Teacher.person_id == p.id).first()):
            role = "teacher"; class_ = t.class_
        elif db.query(Secretary).filter(Secretary.person_id == p.id).first(): role = "secretary"
        else: continue
        out.append({"id": p.id, "name": p.name, "type": role, "class_": class_,
                    "job_title": p.job_title, "has_login": False})
    return out

@router.get("/setup/permissions")
def list_permissions(db: Session = Depends(get_db), current_user=Depends(require_perm("can_manage_permissions"))):
    out = []
    for l in db.query(Login).all():
        person = db.query(Person).filter(Person.id == l.person_id).first()
        if not person: continue
        try:
            perms = json.loads(l.permissions) if l.permissions else {}
        except (json.JSONDecodeError, TypeError):
            perms = {}
        out.append({"id": person.id, "name": person.name, "email": l.email, "role": l.role,
                    "is_junior": l.is_junior, "permissions": perms})
    return out

@router.put("/setup/permissions/{person_id}")
def update_permissions(person_id: int, payload: PermissionsUpdate, db: Session = Depends(get_db),
                       current_user=Depends(require_perm("can_manage_permissions"))):
    login = db.query(Login).filter(Login.person_id == person_id).first()
    if not login:
        raise HTTPException(404, "Usuário não encontrado")
    clean = {k: bool(payload.permissions.get(k, default_perms(login.role)[k])) for k in ALL_PERMS}
    login.permissions = json.dumps(clean)
    db.commit()
    return {"message": "Permissões atualizadas", "permissions": clean}
