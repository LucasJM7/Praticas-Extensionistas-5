from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
from datetime import datetime
from database import get_db
from models import SchoolCalendar, CalendarEvent
from schemas import SchoolCalendarUpdate, CalendarEventCreate
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/calendar", tags=["calendar"])

def _loads(val, default):
    if val is None: return default
    if isinstance(val, (list, dict)): return val
    try: return json.loads(val)
    except (json.JSONDecodeError, TypeError): return default

def serialize_cal(c: SchoolCalendar) -> dict:
    return {"id": c.id, "school_days": _loads(c.school_days, [1,2,3,4,5]),
            "overrides": _loads(c.overrides, {}),
            "access_parent": c.access_parent, "access_teacher": c.access_teacher}

@router.get("/school", response_model=dict)
def get_school_calendar(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    cal = db.query(SchoolCalendar).first()
    if not cal:
        cal = SchoolCalendar(school_days=json.dumps([1,2,3,4,5]), overrides=json.dumps({}),
                             access_parent="year", access_teacher="year")
        db.add(cal); db.commit(); db.refresh(cal)
    return serialize_cal(cal)

@router.put("/school", response_model=dict)
def update_school_calendar(update: SchoolCalendarUpdate, db: Session = Depends(get_db),
                           current_user=Depends(require_perm("can_edit_calendar"))):
    cal = db.query(SchoolCalendar).first()
    if not cal:
        cal = SchoolCalendar(); db.add(cal)
    if update.school_days is not None: cal.school_days = json.dumps(update.school_days)
    if update.overrides is not None: cal.overrides = json.dumps(update.overrides)
    if update.access_parent is not None: cal.access_parent = update.access_parent
    if update.access_teacher is not None: cal.access_teacher = update.access_teacher
    db.commit(); db.refresh(cal)
    return serialize_cal(cal)

@router.get("/events", response_model=List[dict])
def list_events(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [{"id": e.id, "type": e.type, "date": e.date, "title": e.title}
            for e in db.query(CalendarEvent).order_by(CalendarEvent.date).all()]

@router.post("/events", response_model=dict)
def create_event(event: CalendarEventCreate, db: Session = Depends(get_db),
                 current_user=Depends(require_perm("can_edit_calendar"))):
    e = CalendarEvent(type=event.type, date=event.date, title=event.title)
    db.add(e); db.commit(); db.refresh(e)
    return {"id": e.id, "type": e.type, "date": e.date, "title": e.title}

@router.delete("/events/{event_id}")
def delete_event(event_id: int, db: Session = Depends(get_db),
                 current_user=Depends(require_perm("can_edit_calendar"))):
    e = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not e:
        raise HTTPException(status_code=404, detail="Evento não encontrado")
    db.delete(e); db.commit()
    return {"message": "Evento removido"}

@router.get("/is-school-day/{date}", response_model=dict)
def is_school_day(date: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    cal = db.query(SchoolCalendar).first()
    if not cal:
        return {"is_school_day": True}
    overrides = _loads(cal.overrides, {})
    if date in overrides:
        return {"is_school_day": bool(overrides[date])}
    dt = datetime.fromisoformat(date)
    weekday = (dt.weekday() + 1) % 7  # 0=Dom..6=Sáb (igual ao frontend)
    school_days = _loads(cal.school_days, [1,2,3,4,5])
    return {"is_school_day": weekday in school_days}
