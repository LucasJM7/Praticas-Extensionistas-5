from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
from datetime import datetime, timedelta
from database import get_db
from models import Routine
from schemas import RoutineCreate
from auth import get_current_user

router = APIRouter(prefix="/api/routines", tags=["routines"])

def serialize(r: Routine) -> dict:
    try:
        questions = json.loads(r.questions) if r.questions else None
    except (json.JSONDecodeError, TypeError):
        questions = None
    return {
        "id": r.id,
        "student_id": r.student_id,
        "teacher_person_id": r.teacher_person_id,
        "attendance": r.attendance,
        "questions": questions,
        "comment": r.comment,
        "date": r.date.isoformat() if r.date else None,
    }

@router.get("/", response_model=List[dict])
def list_routines(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(r) for r in db.query(Routine).order_by(Routine.date.desc()).all()]

@router.get("/student/{student_id}", response_model=List[dict])
def get_routines_by_student(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    rs = db.query(Routine).filter(Routine.student_id == student_id).order_by(Routine.date.desc()).all()
    return [serialize(r) for r in rs]

@router.post("/", response_model=dict)
def create_routine(routine: RoutineCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "teacher":
        raise HTTPException(status_code=403, detail="Apenas professores podem registrar rotina")
    db_routine = Routine(
        student_id=routine.student_id,
        teacher_person_id=current_user["person"].id,
        attendance=routine.attendance,
        questions=json.dumps(routine.questions) if routine.questions else None,
        comment=routine.comment,
        date=datetime.now(),
    )
    db.add(db_routine)
    db.commit()
    db.refresh(db_routine)
    return serialize(db_routine)

@router.get("/today/{student_id}", response_model=dict)
def get_today_routine(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    today = datetime.now().date()
    tomorrow = today + timedelta(days=1)
    routine = db.query(Routine).filter(
        Routine.student_id == student_id,
        Routine.date >= today,
        Routine.date < tomorrow,
    ).first()
    if not routine:
        raise HTTPException(status_code=404, detail="Nenhum registro hoje")
    return serialize(routine)
