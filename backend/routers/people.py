from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from database import get_db
from models import Person, Student, Parent, Teacher, Secretary, Login
from schemas import StudentCreate, StudentResponse, ParentCreate, ParentResponse, TeacherCreate, TeacherResponse
from auth import get_current_user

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
        "id": person.id,
        "name": person.name,
        "birth_date": person.birth_date.strftime("%Y-%m-%d") if person.birth_date else None,
        "phone": person.phone,
        "email": person.email,
        "type": person_type,
        "class_": None,
        "allergies": None,
        "is_junior": None,
        "linkedStudentIds": [],
    }
    if person_type == "student":
        student = db.query(Student).filter(Student.person_id == person.id).first()
        if student:
            response["class_"] = student.class_
            response["allergies"] = student.allergies
            response["student_id"] = student.id
    elif person_type == "parent":
        parent = db.query(Parent).filter(Parent.person_id == person.id).first()
        if parent:
            # >>> BUG CORREGIDO: o frontend esperava linkedStudentIds e ele não existia
            response["linkedStudentIds"] = [s.id for s in parent.students]
    elif person_type == "teacher":
        teacher = db.query(Teacher).filter(Teacher.person_id == person.id).first()
        if teacher:
            response["class_"] = teacher.class_
    elif person_type == "secretary":
        secretary = db.query(Secretary).filter(Secretary.person_id == person.id).first()
        if secretary:
            response["is_junior"] = secretary.is_junior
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
def create_person_generic(payload: dict = Body(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode cadastrar")
    ptype = payload.get("type")
    if ptype not in ("student", "parent", "teacher", "secretary"):
        raise HTTPException(status_code=400, detail="Tipo inválido")
    birth = payload.get("birth_date")
    person = Person(
        name=payload["name"],
        email=payload.get("email") or None,
        phone=payload.get("phone") or None,
        birth_date=datetime.fromisoformat(birth) if birth else None,
    )
    db.add(person)
    db.flush()
    if ptype == "student":
        db.add(Student(person_id=person.id, class_=payload["class_"], allergies=payload.get("allergies")))
    elif ptype == "teacher":
        db.add(Teacher(person_id=person.id, class_=payload["class_"]))
    elif ptype == "parent":
        db.add(Parent(person_id=person.id))
    elif ptype == "secretary":
        db.add(Secretary(person_id=person.id, is_junior=payload.get("is_junior", False)))
    db.commit()
    db.refresh(person)
    return enrich_person_response(person, db)

@router.put("/{person_id}", response_model=dict)
def update_person(person_id: int, payload: dict = Body(...), db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar")
    person = db.query(Person).filter(Person.id == person_id).first()
    if not person:
        raise HTTPException(status_code=404, detail="Pessoa não encontrada")
    for field in ("name", "phone", "email"):
        if field in payload and payload[field] is not None:
            setattr(person, field, payload[field])
    if payload.get("birth_date"):
        person.birth_date = datetime.fromisoformat(payload["birth_date"])
    ptype = get_person_type(person, db)
    if "class_" in payload and payload["class_"] is not None:
        if ptype == "student":
            s = db.query(Student).filter(Student.person_id == person_id).first()
            if s: s.class_ = payload["class_"]
        elif ptype == "teacher":
            t = db.query(Teacher).filter(Teacher.person_id == person_id).first()
            if t: t.class_ = payload["class_"]
    if "allergies" in payload and ptype == "student":
        s = db.query(Student).filter(Student.person_id == person_id).first()
        if s: s.allergies = payload["allergies"]
    db.commit()
    db.refresh(person)
    return enrich_person_response(person, db)

@router.delete("/{person_id}")
def delete_person(person_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode excluir")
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

@router.post("/students", response_model=dict)
def create_student(student: StudentCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode cadastrar alunos")
    person = Person(**student.person.dict())
    db.add(person)
    db.flush()
    db_student = Student(person_id=person.id, class_=student.class_, allergies=student.allergies)
    db.add(db_student)
    db.flush()
    if student.parent_ids:
        for parent_id in student.parent_ids:
            parent = db.query(Parent).filter(Parent.id == parent_id).first()
            if parent:
                parent.students.append(db_student)
    db.commit()
    db.refresh(db_student)
    return {"id": db_student.id, "person_id": db_student.person_id, "name": person.name,
            "class_": db_student.class_, "allergies": db_student.allergies, "parents": []}

@router.post("/parents", response_model=dict)
def create_parent(parent: ParentCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode cadastrar responsáveis")
    person = Person(**parent.person.dict())
    db.add(person)
    db.flush()
    db_parent = Parent(person_id=person.id)
    db.add(db_parent)
    db.flush()
    if parent.student_ids:
        for student_id in parent.student_ids:
            student = db.query(Student).filter(Student.id == student_id).first()
            if student:
                student.parents.append(db_parent)
    db.commit()
    db.refresh(db_parent)
    return {"id": db_parent.id, "person_id": db_parent.person_id, "name": person.name, "students": []}

@router.post("/teachers", response_model=dict)
def create_teacher(teacher: TeacherCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode cadastrar professores")
    person = Person(**teacher.person.dict())
    db.add(person)
    db.flush()
    db_teacher = Teacher(person_id=person.id, class_=teacher.class_)
    db.add(db_teacher)
    db.commit()
    db.refresh(db_teacher)
    return {"id": db_teacher.id, "person_id": db_teacher.person_id, "name": person.name, "class_": db_teacher.class_}

@router.put("/students/{student_id}", response_model=dict)
def update_student(student_id: int, student: StudentCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar alunos")
    db_student = db.query(Student).filter(Student.id == student_id).first()
    if not db_student:
        raise HTTPException(status_code=404, detail="Aluno não encontrado")
    person = db.query(Person).filter(Person.id == db_student.person_id).first()
    person.name = student.person.name
    person.birth_date = student.person.birth_date
    person.phone = student.person.phone
    person.email = student.person.email
    db_student.class_ = student.class_
    db_student.allergies = student.allergies
    db.commit()
    db.refresh(db_student)
    return {"id": db_student.id, "person_id": db_student.person_id, "name": person.name,
            "class_": db_student.class_, "allergies": db_student.allergies, "parents": []}

@router.delete("/students/{student_id}")
def delete_student(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode excluir alunos")
    db_student = db.query(Student).filter(Student.id == student_id).first()
    if not db_student:
        raise HTTPException(status_code=404, detail="Aluno não encontrado")
    person = db.query(Person).filter(Person.id == db_student.person_id).first()
    db.delete(db_student)
    if person:
        db.delete(person)
    db.commit()
    return {"message": "Aluno excluído"}
