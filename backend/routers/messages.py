from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from database import get_db
from models import Message
from schemas import MessageCreate
from auth import get_current_user
from datetime import datetime

router = APIRouter(prefix="/api/messages", tags=["messages"])

@router.get("/", response_model=List[dict])
def list_messages(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    person_id = current_user["person"].id
    messages = db.query(Message).filter(
        (Message.from_person_id == person_id) | (Message.to_person_id == person_id)
    ).order_by(Message.date.desc()).all()
    
    result = []
    for m in messages:
        result.append({
            "id": m.id,
            "thread_id": m.thread_id,
            "from_person_id": m.from_person_id,
            "to_person_id": m.to_person_id,
            "from_name": m.from_name,
            "to_name": m.to_name,
            "from_role": m.from_role,
            "to_role": m.to_role,
            "child_id": m.child_id,
            "message": m.message,
            "read": m.read,
            "date": m.date.isoformat()
        })
    return result

@router.get("/received", response_model=List[dict])
def get_received_messages(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    person_id = current_user["person"].id
    messages = db.query(Message).filter(
        Message.to_person_id == person_id
    ).order_by(Message.date.desc()).all()
    
    result = []
    for m in messages:
        result.append({
            "id": m.id,
            "thread_id": m.thread_id,
            "from_person_id": m.from_person_id,
            "from_name": m.from_name,
            "message": m.message,
            "read": m.read,
            "date": m.date.isoformat()
        })
    return result

@router.get("/sent", response_model=List[dict])
def get_sent_messages(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    person_id = current_user["person"].id
    messages = db.query(Message).filter(
        Message.from_person_id == person_id
    ).order_by(Message.date.desc()).all()
    
    result = []
    for m in messages:
        result.append({
            "id": m.id,
            "thread_id": m.thread_id,
            "to_person_id": m.to_person_id,
            "to_name": m.to_name,
            "message": m.message,
            "date": m.date.isoformat()
        })
    return result

@router.post("/", response_model=dict)
def create_message(message: MessageCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    from models import Person
    
    to_person = db.query(Person).filter(Person.id == message.to_person_id).first()
    if not to_person:
        raise HTTPException(status_code=404, detail="Destinatário não encontrado")
    
    db_message = Message(
        thread_id=message.thread_id,
        from_person_id=current_user["person"].id,
        to_person_id=message.to_person_id,
        from_name=current_user["person"].name,
        to_name=to_person.name,
        from_role=current_user["login"].role,
        to_role=to_person.type,
        child_id=message.child_id,
        message=message.message,
        read=False,
        date=datetime.now()
    )
    db.add(db_message)
    db.commit()
    db.refresh(db_message)
    
    return {
        "id": db_message.id,
        "thread_id": db_message.thread_id,
        "message": db_message.message,
        "date": db_message.date.isoformat()
    }

@router.post("/{message_id}/read")
def mark_as_read(message_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    message = db.query(Message).filter(Message.id == message_id).first()
    if not message:
        raise HTTPException(status_code=404, detail="Mensagem não encontrada")
    
    if message.to_person_id != current_user["person"].id:
        raise HTTPException(status_code=403, detail="Não autorizado")
    
    message.read = True
    db.commit()
    
    return {"message": "Mensagem marcada como lida"}

@router.get("/thread/{thread_id}", response_model=List[dict])
def get_thread(thread_id: str, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    messages = db.query(Message).filter(
        Message.thread_id == thread_id
    ).order_by(Message.date).all()
    
    result = []
    for m in messages:
        result.append({
            "id": m.id,
            "from_person_id": m.from_person_id,
            "from_name": m.from_name,
            "message": m.message,
            "read": m.read,
            "date": m.date.isoformat()
        })
    return result
