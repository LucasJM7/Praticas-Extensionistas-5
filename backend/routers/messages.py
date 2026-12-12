from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from database import get_db
from models import Message, Person
from schemas import MessageCreate
from auth import get_current_user, require_perm
from routers.people import get_person_type

router = APIRouter(prefix="/api/messages", tags=["messages"])

def serialize(m: Message) -> dict:
    return {"id": m.id, "thread_id": m.thread_id, "from_person_id": m.from_person_id,
            "to_person_id": m.to_person_id, "from_name": m.from_name, "to_name": m.to_name,
            "from_role": m.from_role, "to_role": m.to_role, "child_id": m.child_id,
            "message": m.message, "read": m.read, "date": m.date.isoformat() if m.date else None}

@router.get("/", response_model=List[dict])
def list_messages(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    pid = current_user["person"].id
    return [serialize(m) for m in db.query(Message).filter(
        (Message.from_person_id == pid) | (Message.to_person_id == pid)).order_by(Message.date.desc()).all()]

@router.post("/", response_model=dict)
def create_message(message: MessageCreate, db: Session = Depends(get_db),
                   current_user=Depends(require_perm("can_send_messages"))):
    to_person = db.query(Person).filter(Person.id == message.to_person_id).first()
    if not to_person:
        raise HTTPException(404, "Destinatário não encontrado")
    m = Message(thread_id=message.thread_id, from_person_id=current_user["person"].id,
                to_person_id=message.to_person_id, from_name=current_user["person"].name,
                to_name=to_person.name, from_role=current_user["login"].role,
                to_role=get_person_type(to_person, db), child_id=message.child_id,
                message=message.message, read=False, date=datetime.now())
    db.add(m); db.commit(); db.refresh(m)
    return serialize(m)

@router.post("/{message_id}/read")
def mark_as_read(message_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    m = db.query(Message).filter(Message.id == message_id).first()
    if not m:
        raise HTTPException(404, "Mensagem não encontrada")
    if m.to_person_id != current_user["person"].id:
        raise HTTPException(403, "Não autorizado")
    m.read = True; db.commit()
    return {"message": "Mensagem marcada como lida"}
