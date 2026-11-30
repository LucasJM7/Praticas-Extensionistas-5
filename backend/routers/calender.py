from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import SchoolCalendar, CalendarEvent
from schemas import SchoolCalendarUpdate, CalendarEventCreate
from auth import get_current_user

router = APIRouter(prefix="/api/calendar", tags=["calendar"])

@router.get("/school", response_model=dict)
def get_school_calendar(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    calendar = db.query(SchoolCalendar).first()
    if not calendar:
        calendar = SchoolCalendar(
            school_days=[1, 2, 3, 4, 5],
            overrides={},
            access_parent="year",
            access_teacher="year"
        )
        db.add(calendar)
        db.commit()
        db.refresh(calendar)
    
    return {
        "id": calendar.id,
        "school_days": calendar.school_days,
        "overrides": calendar.overrides,
        "access_parent": calendar.access_parent,
        "access_teacher": calendar.access_teacher
    }

@router.put("/school", response_model=dict)
def update_school_calendar(update: SchoolCalendarUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar calendário")
    
    calendar = db.query(SchoolCalendar).first()
    if not calendar:
        calendar = SchoolCalendar()
        db.add(calendar)
    
    if update.school_days is not None:
        calendar.school_days = update.school_days
    if update.overrides is not None:
        calendar.overrides = update.overrides
    if update.access_parent is not None:
        calendar.access_parent = update.access_parent
    if update.access_teacher is not None:
        calendar.access_teacher = update.access_teacher
    
    db.commit()
    db.refresh(calendar)
    
    return {
        "id": calendar.id,
        "school_days": calendar.school_days,
        "overrides": calendar.overrides,
        "access_parent": calendar.access_parent,
        "access_teacher": calendar.access_teacher
    }

@router.get("/events", response_model=List[dict])
def list_events(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    events = db.query(CalendarEvent).order_by(CalendarEvent.date).all()
    result = []
    for e in events:
        result.append({
            "id": e.id,
            "type": e.type,
            "date": e.date,
            "title": e.title
        })
    return result

@router.post("/events", response_model=dict)
def create_event(event: CalendarEventCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode criar eventos")
    
    db_event = CalendarEvent(
        type=event.type,
        date=event.date,
        title=event.title
    )
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    
    return {
        "id": db_event.id,
        "type": db_event.type,
        "date": db_event.date,
        "title": db_event.title
    }

@router.delete("/events/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode remover eventos")
    
    event = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not event:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    
    db.delete(event)
    db.commit()
    
    return {"message": "Evento removido"}

@router.get("/is-school-day/{date}", response_model=dict)
def is_school_day(date: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from datetime import datetime
    calendar = db.query(SchoolCalendar).first()
    if not calendar:
        return {"is_school_day": True}
    
    if date in calendar.overrides:
        return {"is_school_day": calendar.overrides[date]}
    
    dt = datetime.fromisoformat(date)
    weekday = dt.weekday() + 1  # 1=seg, 7=dom
    is_school = weekday in calendar.school_days
    
    return {"is_school_day": is_school}
