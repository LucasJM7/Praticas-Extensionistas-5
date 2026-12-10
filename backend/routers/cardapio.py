from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timedelta
from database import get_db
from models import CardapioItem
from schemas import CardapioItemCreate
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/cardapio", tags=["cardapio"])

@router.get("/", response_model=List[dict])
def list_cardapio(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [{"id": c.id, "date": c.date, "meal": c.meal} for c in db.query(CardapioItem).all()]

@router.post("/", response_model=dict)
def create_cardapio_item(item: CardapioItemCreate, db: Session = Depends(get_db),
                         current_user=Depends(require_perm("can_edit_menu"))):
    existing = db.query(CardapioItem).filter(CardapioItem.date == item.date).first()
    if existing:
        existing.meal = item.meal
        db.commit(); db.refresh(existing)
        return {"id": existing.id, "date": existing.date, "meal": existing.meal}
    db_item = CardapioItem(date=item.date, meal=item.meal)
    db.add(db_item); db.commit(); db.refresh(db_item)
    return {"id": db_item.id, "date": db_item.date, "meal": db_item.meal}

@router.delete("/{item_id}")
def delete_cardapio_item(item_id: int, db: Session = Depends(get_db),
                         current_user=Depends(require_perm("can_edit_menu"))):
    item = db.query(CardapioItem).filter(CardapioItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    db.delete(item); db.commit()
    return {"message": "Item removido"}
