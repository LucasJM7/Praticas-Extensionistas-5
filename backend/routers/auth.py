from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import json
from database import get_db
from models import Login, Person, Student, Teacher
from schemas import LoginRequest, LoginResponse, ChangePasswordRequest
from auth import verify_password, create_access_token, get_password_hash, get_current_user

router = APIRouter(prefix="/api", tags=["auth"])

@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    login_obj = db.query(Login).filter(Login.email == request.email).first()
    if not login_obj or not verify_password(request.senha, login_obj.hashed_password):
        raise HTTPException(401, "Credenciais inválidas")
    person = db.query(Person).filter(Person.id == login_obj.person_id).first()
    if not person:
        raise HTTPException(404, "Pessoa não encontrada")
    class_ = None
    if login_obj.role == "student":
        s = db.query(Student).filter(Student.person_id == person.id).first()
        if s: class_ = s.class_
    elif login_obj.role == "teacher":
        t = db.query(Teacher).filter(Teacher.person_id == person.id).first()
        if t: class_ = t.class_
    try:
        perms = json.loads(login_obj.permissions) if login_obj.permissions else {}
    except (json.JSONDecodeError, TypeError):
        perms = {}
    token = create_access_token({"sub": str(person.id), "role": login_obj.role})
    return LoginResponse(token=token, role=login_obj.role, name=person.name,
                         person_id=person.id, class_=class_, is_junior=login_obj.is_junior,
                         permissions=perms)

@router.post("/auth/change-password")
def change_password(req: ChangePasswordRequest, db: Session = Depends(get_db),
                    current_user=Depends(get_current_user)):
    login_obj = current_user["login"]
    if not verify_password(req.atual, login_obj.hashed_password):
        raise HTTPException(400, "Senha atual incorreta")
    if len(req.nova) < 6:
        raise HTTPException(400, "Nova senha deve ter no mínimo 6 caracteres")
    login_obj.hashed_password = get_password_hash(req.nova)
    db.commit()
    return {"message": "Senha alterada com sucesso!"}
