from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import CardapioItem
from schemas import CardapioItemCreate
from auth import get_current_user

router = APIRouter(prefix="/api/cardapio", tags=["cardapio"])

@router.get("/", response_model=List[dict])
def list_cardapio(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    cardapio = db.query(CardapioItem).all()
    result = []
    for c in cardapio:
        result.append({
            "id": c.id,
            "date": c.date,
            "meal": c.meal
        })
    return result

@router.get("/week", response_model=List[dict])
def get_week_cardapio(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from datetime import datetime, timedelta
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=4)
    
    cardapio = db.query(CardapioItem).filter(
        CardapioItem.date >= monday.isoformat(),
        CardapioItem.date <= friday.isoformat()
    ).all()
    
    result = []
    for c in cardapio:
        result.append({
            "id": c.id,
            "date": c.date,
            "meal": c.meal
        })
    return result

@router.post("/", response_model=dict)
def create_cardapio_item(item: CardapioItemCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar cardápio")
    
    existing = db.query(CardapioItem).filter(CardapioItem.date == item.date).first()
    if existing:
        existing.meal = item.meal
        db.commit()
        db.refresh(existing)
        return {"id": existing.id, "date": existing.date, "meal": existing.meal}
    
    db_item = CardapioItem(date=item.date, meal=item.meal)
    db.add(db_item)
    db.commit()
    db.refresh(db_item)
    
    return {"id": db_item.id, "date": db_item.date, "meal": db_item.meal}

@router.put("/{item_id}", response_model=dict)
def update_cardapio_item(item_id: int, item: CardapioItemCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar cardápio")
    
    db_item = db.query(CardapioItem).filter(CardapioItem.id == item_id).first()
    if not db_item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    
    db_item.date = item.date
    db_item.meal = item.meal
    
    db.commit()
    db.refresh(db_item)
    
    return {"id": db_item.id, "date": db_item.date, "meal": db_item.meal}

@router.delete("/{item_id}")
def delete_cardapio_item(item_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar cardápio")
    
    item = db.query(CardapioItem).filter(CardapioItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item não encontrado")
    
    db.delete(item)
    db.commit()
    
    return {"message": "Item removido"}

@router.post("/week", response_model=dict)
def save_week_cardapio(items: List[CardapioItemCreate], db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["login"].role != "secretary":
        raise HTTPException(status_code=403, detail="Apenas secretaria pode editar cardápio")
    
    from datetime import datetime, timedelta
    today = datetime.now().date()
    monday = today - timedelta(days=today.weekday())
    friday = monday + timedelta(days=4)
    
    db.query(CardapioItem).filter(
        CardapioItem.date >= monday.isoformat(),
        CardapioItem.date <= friday.isoformat()
    ).delete()
    
    for item in items:
        db_item = CardapioItem(date=item.date, meal=item.meal)
        db.add(db_item)
    
    db.commit()
    
    return {"message": "Cardápio da semana salvo", "count": len(items)}
