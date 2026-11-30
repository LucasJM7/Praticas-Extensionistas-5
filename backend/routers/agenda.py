from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import AgendaItem
from schemas import AgendaItemCreate
from auth import get_current_user

router = APIRouter(prefix="/api/agenda", tags=["agenda"])

@router.get("/", response_model=List[dict])
def list_agenda(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    agenda = db.query(AgendaItem).all()
    result = []
    for a in agenda:
        result.append({
            "id": a.id,
            "class": a.class_,
            "date": a.date,
            "icon": a.icon,
            "title": a.title,
            "time": a.time
        })
    return result

@router.get("/week/{class_name}", response_model=List[dict])
def get_week_agenda(class_name: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from datetime import datetime, timedelta
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=4)
    
    agenda = db.query(AgendaItem).filter(
        AgendaItem.class_ == class_name,
        AgendaItem.date >= monday.isoformat(),
        AgendaItem.date <= friday.isoformat()
    ).all()
    
    result = []
    for a in agenda:
        result.append({
            "id": a.id,
            "class": a.class_,
            "date": a.date,
            "icon": a.icon,
            "title": a.title,
            "time": a.time
        })
    return result

@router.post("/", response_model=dict)
def create_agenda_item(item: AgendaItemCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role not in ["teacher", "secretary"]:
        raise HTTPException(status_code=403, detail="Apenas professores ou secretaria podem editar agenda")
    
    db_item = AgendaItem(
        class_=item.class_,
        date=item.date,
        icon=item.icon,
        title=item.title,
        time=item.time
    )
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    
    return {
        "id": db_item.id,
        "class": db_item.class_,
        "date": db_item.date,
        "title": db_item.title
    }

@router.put("/{item_id}", response_model=dict)
def update_agenda_item(item_id: int, item: AgendaItemCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role not in ["teacher", "secretary"]:
        raise HTTPException(status_code=403, detail="Apenas professores ou secretaria podem editar agenda")
    
    db_item = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    
    db_item.class_ = item.class_
    db_item.date = item.date
    db_item.icon = item.icon
    db_item.title = item.title
    db_item.time = item.time
    
    db.commit()
    db.refresh(db_item)
    
    return {
        "id": db_item.id,
        "class": db_item.class_,
        "date": db_item.date,
        "title": db_item.title
    }

@router.delete("/{item_id}")
def delete_agenda_item(item_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role not in ["teacher", "secretary"]:
        raise HTTPException(status_code=403, detail="Apenas professores ou secretaria podem editar agenda")
    
    item = db.query(AgendaItem).filter(AgendaItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    
    db.delete(item)
    db.commit()
    
    return {"message": "Item removido"}

@router.post("/week/{class_name}", response_model=dict)
def save_week_agenda(class_name: str, items: List[AgendaItemCreate], db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role not in ["teacher", "secretary"]:
        raise HTTPException(status_code=403, detail="Apenas professores ou secretaria podem editar agenda")
    
    from datetime import datetime, timedelta
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=4)
    
    # Remove itens existentes da semana
    db.query(AgendaItem).filter(
        AgendaItem.class_ == class_name,
        AgendaItem.date >= monday.isoformat(),
        AgendaItem.date <= friday.isoformat()
    ).delete()
    
    # Adiciona novos itens
    for item in items:
        db_item = AgendaItem(
            class_=class_name,
            date=item.date,
            icon=item.icon,
            title=item.title,
            time=item.time
        )
        db.add(db_item)
    
    db.commit()
    
    return {"message": "Agenda da semana salva", "count": len(items)}
