from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from database import get_db
from models import AgendaItem
from schemas import AgendaItemCreate
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/agenda", tags=["agenda"])

def serialize(a: AgendaItem) -> dict:
    return {"id": a.id, "class": a.class_, "date": a.date, "icon": a.icon, "title": a.title, "time": a.time}

@router.get("/", response_model=List[dict])
def list_agenda(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(a) for a in db.query(AgendaItem).all()]

@router.post("/", response_model=dict)
def create_agenda_item(item: AgendaItemCreate, db: Session = Depends(get_db),
                       current_user=Depends(require_perm("can_edit_agenda"))):
    a = AgendaItem(class_=item.class_, date=item.date, icon=item.icon, title=item.title, time=item.time)
    db.add(a); db.commit(); db.refresh(a)
    return serialize(a)

@router.put("/{item_id}", response_model=dict)
def update_agenda_item(item_id: int, item: AgendaItemCreate, db: Session = Depends(get_db),
                       current_user=Depends(require_perm("can_edit_agenda"))):
    a = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not a:
        raise HTTPException(404, "Item não encontrado")
    a.class_ = item.class_; a.date = item.date; a.icon = item.icon; a.title = item.title; a.time = item.time
    db.commit(); db.refresh(a)
    return serialize(a)

@router.delete("/{item_id}")
def delete_agenda_item(item_id: int, db: Session = Depends(get_db),
                       current_user=Depends(require_perm("can_edit_agenda"))):
    a = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not a:
        raise HTTPException(404, "Item não encontrado")
    db.delete(a); db.commit()
    return {"message": "Item removido"}

@router.post("/week/{class_name}", response_model=dict)
def save_week_agenda(class_name: str, items: List[AgendaItemCreate], db: Session = Depends(get_db),
                     current_user=Depends(require_perm("can_edit_agenda"))):
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=5)
    db.query(AgendaItem).filter(AgendaItem.class_ == class_name,
        AgendaItem.date >= monday.isoformat(), AgendaItem.date <= friday.isoformat()).delete()
    for item in items:
        db.add(AgendaItem(class_=class_name, date=item.date, icon=item.icon, title=item.title, time=item.time))
    db.commit()
    return {"message": "Agenda da semana salva", "count": len(items)}
