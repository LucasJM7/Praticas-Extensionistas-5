from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
import json
from database import get_db
from models import Person, Student, Parent, Teacher, Secretary, Login
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/people", tags=["people"])

def get_person_type(person: Person, db: Session) -> str:
    if db.query(Student).filter(Student.person_id == person.id).first(): return "student"
    if db.query(Parent).filter(Parent.person_id == person.id).first(): return "parent"
    if db.query(Teacher).filter(Teacher.person_id == person.id).first(): return "teacher"
    if db.query(Secretary).filter(Secretary.person_id == person.id).first(): return "secretary"
    return "unknown"

def enrich_person_response(person: Person, db: Session) -> dict:
    person_type = get_person_type(person, db)
    response = {
        "id": person.id, "name": person.name,
        "birth_date": person.birth_date.strftime("%Y-%m-%d") if person.birth_date else None,
        "phone": person.phone, "email": person.email,
        "type": person_type, "class_": None, "allergies": None,
        "is_junior": None, "linkedStudentIds": [], "permissions": {},
    }
    if person_type == "student":
        s = db.query(Student).filter(Student.person_id == person.id).first()
        if s:
            response["class_"] = s.class_; response["allergies"] = s.allergies; response["student_id"] = s.id
    elif person_type == "parent":
        p = db.query(Parent).filter(Parent.person_id == person.id).first()
        if p:
            response["linkedStudentIds"] = [st.id for st in p.students]
    elif person_type == "teacher":
        t = db.query(Teacher).filter(Teacher.person_id == person.id).first()
        if t: response["class_"] = t.class_
    elif person_type == "secretary":
        sec = db.query(Secretary).filter(Secretary.person_id == person.id).first()
        if sec: response["is_junior"] = sec.is_junior
    login = db.query(Login).filter(Login.person_id == person.id).first()
    if login:
        try:
            response["permissions"] = json.loads(login.permissions) if login.permissions else {}
        except (json.JSONDecodeError, TypeError):
            response["permissions"] = {}
    return response

@router.get("/", response_model=List[dict])
def list_people(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [enrich_person_response(p, db) for p in db.query(Person).all()]

@router.get("/students", response_model=List[dict])
def list_students(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    result = []
    for s in db.query(Student).all():
        person = db.query(Person).filter(Person.id == s.person_id).first()
        parents = []
        for p in s.parents:
            pp = db.query(Person).filter(Person.id == p.person_id).first()
            parents.append({"id": p.id, "person_id": p.person_id, "name": pp.name if pp else "Unknown"})
        result.append({"id": s.id, "person_id": s.person_id, "name": person.name if person else "Unknown",
                       "class_": s.class_, "allergies": s.allergies, "parents": parents})
    return result

@router.get("/parents", response_model=List[dict])
def list_parents(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    result = []
    for p in db.query(Parent).all():
        person = db.query(Person).filter(Person.id == p.person_id).first()
        students = []
        for s in p.students:
            sp = db.query(Person).filter(Person.id == s.person_id).first()
            students.append({"id": s.id, "name": sp.name if sp else "Unknown"})
        result.append({"id": p.id, "person_id": p.person_id, "name": person.name if person else "Unknown",
                       "students": students})
    return result

@router.get("/teachers", response_model=List[dict])
def list_teachers(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    result = []
    for t in db.query(Teacher).all():
        person = db.query(Person).filter(Person.id == t.person_id).first()
        result.append({"id": t.id, "person_id": t.person_id, "name": person.name if person else "Unknown",
                       "class_": t.class_})
    return result

@router.get("/{person_id}", response_model=dict)
def get_person(person_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    return enrich_person_response(person, db)

@router.post("/", response_model=dict)
def create_person_generic(payload: dict = Body(...), db: Session = Depends(get_db),
                          current_user=Depends(require_perm("can_create_people"))):
    ptype = payload.get("type") or payload.get("role")
    if ptype not in ("student", "parent", "teacher", "secretary"):
        raise HTTPException(status_code=400, detail="Tipo inválido")
    if payload.get("email") and db.query(Login).filter(Login.email == payload["email"]).first():
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    birth = payload.get("birth_date")
    person = Person(name=payload["name"], email=payload.get("email") or None,
                    phone=payload.get("phone") or None,
                    birth_date=datetime.fromisoformat(birth) if birth else None)
    db.add(person)
    db.flush()
    if ptype == "student":
        db.add(Student(person_id=person.id, class_=payload.get("class_"), allergies=payload.get("allergies")))
    elif ptype == "teacher":
        db.add(Teacher(person_id=person.id, class_=payload.get("class_")))
    elif ptype == "parent":
        db.add(Parent(person_id=person.id))
    elif ptype == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=payload.get("is_junior", False)))
    db.commit()
    db.refresh(person)
    return enrich_person_response(person, db)

@router.put("/{person_id}", response_model=dict)
def update_person(person_id: int, payload: dict = Body(...), db: Session = Depends(get_db),
                  current_user=Depends(require_perm("can_create_people"))):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    for field in ("name", "phone", "email"):
        if payload.get(field) is not None:
            setattr(person, field, payload[field])
    if payload.get("birth_date"):
        person.birth_date = datetime.fromisoformat(payload["birth_date"])
    ptype = get_person_type(person, db)
    if payload.get("class_"):
        if ptype == "student":
            s = db.query(Student).filter(Student.person_id == person_id).first()
            if s: s.class_ = payload["class_"]
        elif ptype == "teacher":
            t = db.query(Teacher).filter(Teacher.person_id == person_id).first()
            if t: t.class_ = payload["class_"]
    if ptype == "student" and "allergies" in payload:
        s = db.query(Student).filter(Student.person_id == person_id).first()
        if s: s.allergies = payload["allergies"]
    db.commit()
    db.refresh(person)
    return enrich_person_response(person, db)

@router.delete("/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db),
                  current_user=Depends(require_perm("can_create_people"))):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    db.query(Student).filter(Student.person_id == person_id).delete()
    db.query(Parent).filter(Parent.person_id == person_id).delete()
    db.query(Teacher).filter(Teacher.person_id == person_id).delete()
    db.query(Secretary).filter(Secretary.person_id == person_id).delete()
    db.query(Login).filter(Login.person_id == person_id).delete()
    db.delete(person)
    db.commit()
    return {"message": "Pessoa excluída"}
