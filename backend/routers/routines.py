from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import Routine
from schemas import RoutineCreate
from auth import get_current_user
from datetime import datetime

router = APIRouter(prefix="/api/routines", tags=["routines"])

@router.get("/", response_model=List[dict])
def list_routines(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    routines = db.query(Routine).order_by(Routine.date.desc()).all()
    result = []
    for r in routines:
        result.append({
            "id": r.id,
            "student_id": r.student_id,
            "teacher_person_id": r.teacher_person_id,
            "attendance": r.attendance,
            "questions": r.questions,
            "comment": r.comment,
            "date": r.date.isoformat()
        })
    return result

@router.get("/student/{student_id}", response_model=List[dict])
def get_routines_by_student(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    routines = db.query(Routine).filter(Routine.student_id == student_id).order_by(Routine.date.desc()).all()
    result = []
    for r in routines:
        result.append({
            "id": r.id,
            "student_id": r.student_id,
            "teacher_person_id": r.teacher_person_id,
            "attendance": r.attendance,
            "questions": r.questions,
            "comment": r.comment,
            "date": r.date.isoformat()
        })
    return result

@router.post("/", response_model=dict)
def create_routine(routine: RoutineCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "teacher":
        raise HTTPException(status_code=403, detail="Apenas professores podem registrar rotina")
    
    db_routine = Routine(
        student_id=routine.student_id,
        teacher_person_id=current_user["person"].id,
        attendance=routine.attendance,
        questions=routine.questions,
        comment=routine.comment,
        date=datetime.now()
    )
    db.add(db_routine)
    db.commit()
    db.refresh(db_routine)
    
    return {
        "id": db_routine.id,
        "student_id": db_routine.student_id,
        "attendance": db_routine.attendance,
        "date": db_routine.date.isoformat()
    }

@router.get("/today/{student_id}", response_model=dict)
def get_today_routine(student_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    today = datetime.now().date()
    routine = db.query(Routine).filter(
        Routine.student_id == student_id,
        Routine.date >= today
    ).first()
    
    if not routine:
        raise HTTPException(status_code=404, detail="Nenhum registro hoje")
    
    return {
        "id": routine.id,
        "student_id": routine.student_id,
        "attendance": routine.attendance,
        "questions": routine.questions,
        "comment": routine.comment,
        "date": routine.date.isoformat()
    }
