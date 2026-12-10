from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from database import get_db
from models import AgendaItem
from schemas import AgendaItemCreate
from auth import get_current_user, require_agenda_editor

router = APIRouter(prefix="/api/agenda", tags=["agenda"])

def serialize(a: AgendaItem) -> dict:
    return {"id": a.id, "class": a.class_, "date": a.date, "icon": a.icon, "title": a.title, "time": a.time}

@router.get("/", response_model=List[dict])
def list_agenda(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(a) for a in db.query(AgendaItem).all()]

@router.post("/", response_model=dict)
def create_agenda_item(item: AgendaItemCreate, db: Session = Depends(get_db),
                       current_user=Depends(require_agenda_editor())):
    db_item = AgendaItem(class_=item.class_, date=item.date, icon=item.icon, title=item.title, time=item.time)
    db.add(db_item); db.commit(); db.refresh(db_item)
    return serialize(db_item)

@router.put("/{item_id}", response_model=dict)
def update_agenda_item(item_id: int, item: AgendaItemCreate, db: Session = Depends(get_db),
                       current_user=Depends(require_agenda_editor())):
    db_item = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    db_item.class_ = item.class_; db_item.date = item.date; db_item.icon = item.icon
    db_item.title = item.title; db_item.time = item.time
    db.commit(); db.refresh(db_item)
    return serialize(db_item)

@router.delete("/{item_id}")
def delete_agenda_item(item_id: int, db: Session = Depends(get_db),
                       current_user=Depends(require_agenda_editor())):
    item = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    db.delete(item); db.commit()
    return {"message": "Item removido"}

@router.post("/week/{class_name}", response_model=dict)
def save_week_agenda(class_name: str, items: List[AgendaItemCreate], db: Session = Depends(get_db),
                     current_user=Depends(require_agenda_editor())):
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=5)
    db.query(AgendaItem).filter(
        AgendaItem.class_ == class_name,
        AgendaItem.date >= monday.isoformat(),
        AgendaItem.date <= friday.isoformat(),
    ).delete()
    for item in items:
        db.add(AgendaItem(class_=class_name, date=item.date, icon=item.icon, title=item.title, time=item.time))
    db.commit()
    return {"message": "Agenda da semana salva", "count": len(items)}
