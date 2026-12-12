from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
import json
from database import get_db
from models import Person, Student, Parent, Teacher, Secretary, Login, parent_student
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/people", tags=["people"])

def get_person_type(person: Person, db: Session) -> str:
    if db.query(Student).filter(Student.person_id == person.id).first(): return "student"
    if db.query(Parent).filter(Parent.person_id == person.id).first(): return "parent"
    if db.query(Teacher).filter(Teacher.person_id == person.id).first(): return "teacher"
    if db.query(Secretary).filter(Secretary.person_id == person.id).first(): return "secretary"
    return "unknown"

def get_person_parents(person: Person, db: Session) -> list:
    """Retorna lista de responsáveis de um aluno."""
    if not person:
        return []
    student = db.query(Student).filter(Student.person_id == person.id).first()
    if not student:
        return []
    out = []
    rows = db.query(parent_student).filter(parent_student.c.student_id == student.id).all()
    for row in rows:
        parent = db.query(Parent).filter(Parent.id == row.parent_id).first()
        if parent:
            pperson = db.query(Person).filter(Person.id == parent.person_id).first()
            if pperson:
                out.append({
                    "parent_id": parent.id,
                    "person_id": pperson.id,
                    "name": pperson.name,
                    "birth_date": pperson.birth_date.strftime("%Y-%m-%d") if pperson.birth_date else None,
                    "phone": pperson.phone,
                    "email": pperson.email,
                    "relationship": row.relationship or "Responsável"
                })
    return out

def enrich_person_response(person: Person, db: Session) -> dict:
    t = get_person_type(person, db)
    r = {"id": person.id, "name": person.name,
         "birth_date": person.birth_date.strftime("%Y-%m-%d") if person.birth_date else None,
         "phone": person.phone, "email": person.email, "job_title": person.job_title,
         "type": t, "class_": None, "allergies": None, "is_junior": None,
         "sex": None, "observations": None, "linkedStudentIds": [],
         "permissions": {}, "has_login": False, "parents": []}
    if t == "student":
        s = db.query(Student).filter(Student.person_id == person.id).first()
        if s:
            r["class_"] = s.class_; r["allergies"] = s.allergies
            r["sex"] = s.sex; r["observations"] = s.observations; r["student_id"] = s.id
            r["parents"] = get_person_parents(person, db)  # >>> NOVO: pais do aluno
    elif t == "parent":
        p = db.query(Parent).filter(Parent.person_id == person.id).first()
        if p:
            r["linkedStudentIds"] = [st.id for st in p.students]
    elif t == "teacher":
        tc = db.query(Teacher).filter(Teacher.person_id == person.id).first()
        if tc: r["class_"] = tc.class_
    elif t == "secretary":
        sc = db.query(Secretary).filter(Secretary.person_id == person.id).first()
        if sc: r["is_junior"] = sc.is_junior
    login = db.query(Login).filter(Login.person_id == person.id).first()
    if login:
        r["has_login"] = True
        try:
            r["permissions"] = json.loads(login.permissions) if login.permissions else {}
        except (json.JSONDecodeError, TypeError):
            r["permissions"] = {}
    return r

@router.get("/", response_model=List[dict])
def list_people(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [enrich_person_response(p, db) for p in db.query(Person).all()]

@router.get("/students", response_model=List[dict])
def list_students(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for s in db.query(Student).all():
        person = db.query(Person).filter(Person.id == s.person_id).first()
        parents = []
        rows = db.query(parent_student).filter(parent_student.c.student_id == s.id).all()
        for row in rows:
            parent = db.query(Parent).filter(Parent.id == row.parent_id).first()
            if parent:
                pp = db.query(Person).filter(Person.id == parent.person_id).first()
                parents.append({"id": parent.id, "person_id": pp.id if pp else None,
                                "name": pp.name if pp else "Unknown",
                                "relationship": row.relationship or "Responsável"})
        out.append({"id": s.id, "person_id": s.person_id, "name": person.name if person else "Unknown",
                    "class_": s.class_, "allergies": s.allergies, "sex": s.sex,
                    "observations": s.observations, "parents": parents})
    return out

@router.get("/parents", response_model=List[dict])
def list_parents(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for p in db.query(Parent).all():
        person = db.query(Person).filter(Person.id == p.person_id).first()
        kids = []
        rows = db.query(parent_student).filter(parent_student.c.parent_id == p.id).all()
        for row in rows:
            s = db.query(Student).filter(Student.id == row.student_id).first()
            if s:
                sp = db.query(Person).filter(Person.id == s.person_id).first()
                kids.append({"id": s.id, "name": sp.name if sp else "Unknown", "class_": s.class_,
                             "relationship": row.relationship or "Responsável"})
        out.append({"id": p.id, "person_id": p.person_id, "name": person.name if person else "Unknown",
                    "birth_date": person.birth_date.strftime("%Y-%m-%d") if (person and person.birth_date) else None,
                    "phone": person.phone if person else None, "email": person.email if person else None,
                    "students": kids})
    return out

@router.get("/teachers", response_model=List[dict])
def list_teachers(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for t in db.query(Teacher).all():
        person = db.query(Person).filter(Person.id == t.person_id).first()
        out.append({"id": t.id, "person_id": t.person_id, "name": person.name if person else "Unknown",
                    "class_": t.class_, "job_title": person.job_title if person else None})
    return out

@router.get("/search-parents", response_model=List[dict])
def search_parents(q: str = "", db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for p in db.query(Parent).all():
        person = db.query(Person).filter(Person.id == p.person_id).first()
        if not person: continue
        if q and q.lower() not in person.name.lower(): continue
        kids = []
        rows = db.query(parent_student).filter(parent_student.c.parent_id == p.id).all()
        for row in rows:
            s = db.query(Student).filter(Student.id == row.student_id).first()
            if s:
                sp = db.query(Person).filter(Person.id == s.person_id).first()
                kids.append({"id": s.id, "name": sp.name if sp else "Unknown", "class_": s.class_,
                             "relationship": row.relationship or "Responsável"})
        out.append({"parent_id": p.id, "person_id": p.person_id, "name": person.name,
                    "birth_date": person.birth_date.strftime("%Y-%m-%d") if person.birth_date else None,
                    "phone": person.phone, "email": person.email, "students": kids})
    return out[:15]

@router.get("/search-students", response_model=List[dict])
def search_students(q: str = "", db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for s in db.query(Student).all():
        person = db.query(Person).filter(Person.id == s.person_id).first()
        if not person: continue
        if q and q.lower() not in person.name.lower(): continue
        existing = db.query(parent_student).filter(
            parent_student.c.student_id == s.id
        ).all()
        already_linked = False
        out.append({"student_id": s.id, "person_id": person.id, "name": person.name,
                    "class_": s.class_, "already_linked_parents": [
                        {"parent_id": row.parent_id, "relationship": row.relationship}
                        for row in existing
                    ]})
    return out[:20]

@router.get("/{person_id}", response_model=dict)
def get_person(person_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(404, "Pessoa não encontrada")
    return enrich_person_response(person, db)

@router.post("/", response_model=dict)
def create_person_generic(payload: dict = Body(...), db: Session = Depends(get_db),
                          current_user=Depends(require_perm("can_create_people"))):
    ptype = payload.get("type") or payload.get("role")
    if ptype not in ("student", "parent", "teacher", "secretary"):
        raise HTTPException(400, "Tipo inválido")
    if payload.get("email") and db.query(Login).filter(Login.email == payload["email"]).first():
        raise HTTPException(400, "Email já cadastrado")
    birth = payload.get("birth_date")
    person = Person(name=payload["name"], email=payload.get("email") or None,
                    phone=payload.get("phone") or None, job_title=payload.get("job_title") or None,
                    birth_date=datetime.fromisoformat(birth) if birth else None)
    db.add(person); db.flush()
    if ptype == "student":
        db.add(Student(person_id=person.id, class_=payload.get("class_"), allergies=payload.get("allergies"),
                       sex=payload.get("sex"), observations=payload.get("observations")))
    elif ptype == "teacher":
        db.add(Teacher(person_id=person.id, class_=payload.get("class_")))
    elif ptype == "parent":
        db.add(Parent(person_id=person.id))
    elif ptype == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=payload.get("is_junior", False)))
    db.commit(); db.refresh(person)
    return enrich_person_response(person, db)

@router.post("/students/with-parents", response_model=dict)
def create_student_with_parents(payload: dict = Body(...), db: Session = Depends(get_db),
                                current_user=Depends(require_perm("can_create_people"))):
    """Cria aluno. Os pais só podem ser VINCULADOS aqui."""
    birth = payload.get("birth_date")
    person = Person(name=payload["name"], birth_date=datetime.fromisoformat(birth) if birth else None)
    db.add(person); db.flush()
    student = Student(person_id=person.id, class_=payload.get("class_"),
                      allergies=payload.get("allergies"), sex=payload.get("sex"),
                      observations=payload.get("observations"))
    db.add(student); db.flush()

    for entry in payload.get("parents", []):
        if entry.get("mode") == "existing" and entry.get("person_id"):
            parent = db.query(Parent).filter(Parent.person_id == entry.get("person_id")).first()
            if parent:
                relationship = entry.get("relationship") or "Responsável"
                # Evita duplicar vínculo
                exists = db.query(parent_student).filter(
                    parent_student.c.parent_id == parent.id,
                    parent_student.c.student_id == student.id
                ).first()
                if not exists:
                    db.execute(parent_student.insert().values(
                        parent_id=parent.id, student_id=student.id, relationship=relationship
                    ))
    db.commit(); db.refresh(student)
    return {"message": "Aluno cadastrado com responsáveis vinculados!", "student_id": student.id,
            "person_id": person.id, "name": person.name}

@router.post("/parents/with-students", response_model=dict)
def create_parent_with_students(payload: dict = Body(...), db: Session = Depends(get_db),
                                current_user=Depends(require_perm("can_create_people"))):
    birth = payload.get("birth_date")
    person = Person(name=payload["name"], birth_date=datetime.fromisoformat(birth) if birth else None,
                    phone=payload.get("phone") or None, email=payload.get("email") or None)
    db.add(person); db.flush()
    parent = Parent(person_id=person.id)
    db.add(parent); db.flush()

    for entry in payload.get("students", []):
        student_id = entry.get("student_id")
        relationship = entry.get("relationship") or "Responsável"
        if student_id:
            exists = db.query(parent_student).filter(
                parent_student.c.parent_id == parent.id,
                parent_student.c.student_id == student_id
            ).first()
            if not exists:
                db.execute(parent_student.insert().values(
                    parent_id=parent.id, student_id=student_id, relationship=relationship
                ))
    db.commit(); db.refresh(parent)
    return {"message": "Responsável cadastrado!", "parent_id": parent.id, "person_id": person.id, "name": person.name}

@router.put("/{person_id}", response_model=dict)
def update_person(person_id: int, payload: dict = Body(...), db: Session = Depends(get_db),
                  current_user=Depends(require_perm("can_create_people"))):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(404, "Pessoa não encontrada")
    for f in ("name", "phone", "email", "job_title"):
        if f in payload and payload[f] is not None:
            setattr(person, f, payload[f])
    if payload.get("birth_date"):
        person.birth_date = datetime.fromisoformat(payload["birth_date"])
    t = get_person_type(person, db)
    if payload.get("class_"):
        if t == "student":
            s = db.query(Student).filter(Student.person_id == person_id).first()
            if s: s.class_ = payload["class_"]
        elif t == "teacher":
            tc = db.query(Teacher).filter(Teacher.person_id == person_id).first()
            if tc: tc.class_ = payload["class_"]
    if t == "student":
        s = db.query(Student).filter(Student.person_id == person_id).first()
        if s:
            if "allergies" in payload: s.allergies = payload["allergies"]
            if "sex" in payload: s.sex = payload["sex"]
            if "observations" in payload: s.observations = payload["observations"]
    db.commit(); db.refresh(person)
    return enrich_person_response(person, db)

@router.delete("/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db),
                  current_user=Depends(require_perm("can_create_people"))):
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(404, "Pessoa não encontrada")
    db.query(Student).filter(Student.person_id == person_id).delete()
    db.query(Parent).filter(Parent.person_id == person_id).delete()
    db.query(Teacher).filter(Teacher.person_id == person_id).delete()
    db.query(Secretary).filter(Secretary.person_id == person_id).delete()
    db.query(Login).filter(Login.person_id == person_id).delete()
    db.delete(person); db.commit()
    return {"message": "Pessoa excluída"}
