from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import json
from database import get_db
from models import Login, Person, Student, Teacher, Secretary
from schemas import LoginRequest, LoginResponse
from auth import verify_password, create_access_token

router = APIRouter(prefix="/api", tags=["auth"])

@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    login_obj = db.query(Login).filter(Login.email == request.email).first()
    if not login_obj or not verify_password(request.senha, login_obj.hashed_password):
        raise HTTPException(status_code=401, detail="Credenciais inválidas")

    person = db.query(Person).filter(Person.id == login_obj.person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")

    class_ = None
    if login_obj.role == "student":
        student = db.query(Student).filter(Student.person_id == person.id).first()
        if student:
            class_ = student.class_
    elif login_obj.role == "teacher":
        teacher = db.query(Teacher).filter(Teacher.person_id == person.id).first()
        if teacher:
            class_ = teacher.class_

    try:
        perms = json.loads(login_obj.permissions) if login_obj.permissions else {}
    except (json.JSONDecodeError, TypeError):
        perms = {}

    token = create_access_token({"sub": str(person.id), "role": login_obj.role})  # >>> sub string

    return LoginResponse(
        token=token,
        role=login_obj.role,
        name=person.name,
        person_id=person.id,
        class_=class_,
        is_junior=login_obj.is_junior,
        permissions=perms,  # >>> NOVO
    )
