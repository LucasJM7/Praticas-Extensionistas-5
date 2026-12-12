from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
from datetime import datetime, timedelta
from database import get_db
from models import Routine
from schemas import RoutineCreate
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/routines", tags=["routines"])

def serialize(r: Routine) -> dict:
    try:
        q = json.loads(r.questions) if r.questions else None
    except (json.JSONDecodeError, TypeError):
        q = None
    return {"id": r.id, "student_id": r.student_id, "teacher_person_id": r.teacher_person_id,
            "attendance": r.attendance, "questions": q, "comment": r.comment,
            "date": r.date.isoformat() if r.date else None}

@router.get("/", response_model=List[dict])
def list_routines(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(r) for r in db.query(Routine).order_by(Routine.date.desc()).all()]

@router.get("/student/{student_id}", response_model=List[dict])
def get_routines_by_student(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(r) for r in db.query(Routine).filter(Routine.student_id == student_id).order_by(Routine.date.desc()).all()]

@router.post("/", response_model=dict)
def create_routine(routine: RoutineCreate, db: Session = Depends(get_db),
                   current_user=Depends(require_perm("can_register_routines"))):
    if current_user["login"].role != "teacher":
        raise HTTPException(403, "Apenas professores podem registrar rotina")
    r = Routine(student_id=routine.student_id, teacher_person_id=current_user["person"].id,
                attendance=routine.attendance, questions=json.dumps(routine.questions) if routine.questions else None,
                comment=routine.comment, date=datetime.now())
    db.add(r); db.commit(); db.refresh(r)
    return serialize(r)

@router.get("/today/{student_id}", response_model=dict)
def get_today_routine(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    today = datetime.now().date(); tomorrow = today + timedelta(days=1)
    r = db.query(Routine).filter(Routine.student_id == student_id, Routine.date >= today, Routine.date < tomorrow).first()
    if not r:
        raise HTTPException(404, "Nenhum registro hoje")
    return serialize(r)
