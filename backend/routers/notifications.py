from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
import json
from database import get_db
from models import Notification, NoticeResponse, Person, Login
from schemas import NotificationCreate, NoticeResponseCreate
from auth import get_current_user, require_perm

router = APIRouter(prefix="/api/notifications", tags=["notifications"])

def serialize(n: Notification) -> dict:
    try:
        read_by = json.loads(n.read_by) if n.read_by else []
    except (json.JSONDecodeError, TypeError):
        read_by = []
    return {"id": n.id, "type": n.type, "target_class": n.target_class,
            "response_type": n.response_type, "title": n.title, "body": n.body,
            "date": n.date.isoformat() if n.date else None, "read_by": read_by}

@router.get("/", response_model=List[dict])
def list_notifications(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return [serialize(n) for n in db.query(Notification).order_by(Notification.date.desc()).all()]

@router.post("/", response_model=dict)
def create_notification(payload: NotificationCreate, db: Session = Depends(get_db),
                        current_user=Depends(require_perm("can_send_notices"))):
    n = Notification(type=payload.type, target_class=payload.target_class or "all",
                     response_type=payload.response_type, title=payload.title, body=payload.body,
                     date=payload.date, read_by="[]")
    db.add(n); db.commit(); db.refresh(n)
    return serialize(n)

@router.put("/{notice_id}", response_model=dict)
def update_notification(notice_id: int, payload: NotificationCreate, db: Session = Depends(get_db),
                        current_user=Depends(require_perm("can_send_notices"))):
    n = db.query(Notification).filter(Notification.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Comunicado não encontrado")
    n.type = payload.type
    n.target_class = payload.target_class or "all"
    n.response_type = payload.response_type
    n.title = payload.title
    n.body = payload.body
    if payload.date:
        n.date = payload.date
    db.commit(); db.refresh(n)
    return serialize(n)

@router.delete("/{notice_id}")
def delete_notification(notice_id: int, db: Session = Depends(get_db),
                        current_user=Depends(require_perm("can_send_notices"))):
    n = db.query(Notification).filter(Notification.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Comunicado não encontrado")
    db.delete(n); db.commit()
    return {"message": "Comunicado apagado"}

@router.post("/{notice_id}/read", response_model=dict)
def mark_read(notice_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    n = db.query(Notification).filter(Notification.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Comunicado não encontrado")
    try:
        read_by = json.loads(n.read_by) if n.read_by else []
    except (json.JSONDecodeError, TypeError):
        read_by = []
    pid = current_user["person"].id
    if pid not in read_by:
        read_by.append(pid)
    n.read_by = json.dumps(read_by); db.commit()
    return serialize(n)

@router.post("/responses/", response_model=dict)
def create_response(payload: NoticeResponseCreate, db: Session = Depends(get_db),
                    current_user=Depends(require_perm("can_respond_notices"))):
    n = db.query(Notification).filter(Notification.id == payload.notice_id).first()
    if not n:
        raise HTTPException(404, "Comunicado não encontrado")
    r = NoticeResponse(notice_id=payload.notice_id, person_id=current_user["person"].id,
                       kind=payload.kind, value=payload.value)
    db.add(r); db.commit(); db.refresh(r)
    return {"id": r.id, "notice_id": r.notice_id, "person_id": r.person_id,
            "kind": r.kind, "value": r.value, "date": r.date.isoformat()}

@router.get("/{notice_id}/responses", response_model=List[dict])
def list_responses(notice_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    out = []
    for r in db.query(NoticeResponse).filter(NoticeResponse.notice_id == notice_id).all():
        person = db.query(Person).filter(Person.id == r.person_id).first()
        out.append({"id": r.id, "notice_id": r.notice_id, "person_id": r.person_id,
                    "person_name": person.name if person else "Desconhecido",
                    "kind": r.kind, "value": r.value,
                    "date": r.date.isoformat() if r.date else None})
    return out

@router.post("/{notice_id}/responses/{response_id}/reply", response_model=dict)
def reply_to_response(notice_id: int, response_id: int, payload: dict, db: Session = Depends(get_db),
                      current_user=Depends(get_current_user)):
    """Secretaria ou professor da turma responde a uma resposta de pai."""
    role = current_user["login"].role
    if role not in ("secretary", "teacher"):
        raise HTTPException(403, "Apenas secretaria ou professor podem responder")
    n = db.query(Notification).filter(Notification.id == notice_id).first()
    if not n:
        raise HTTPException(404, "Comunicado não encontrado")
    r = db.query(NoticeResponse).filter(NoticeResponse.id == response_id).first()
    if not r:
        raise HTTPException(404, "Resposta não encontrada")
    if role == "teacher" and n.target_class and n.target_class != "all":
        teacher = db.query(Login).filter(Login.person_id == current_user["person"].id).first()
    reply_text = payload.get("reply", "").strip()
    if not reply_text:
        raise HTTPException(400, "Resposta vazia")
    reply = NoticeResponse(notice_id=notice_id, person_id=current_user["person"].id,
                           kind="reply", value=f"[Resposta ao responsável #{r.person_id}]: {reply_text}")
    db.add(reply); db.commit(); db.refresh(reply)
    return {"id": reply.id, "notice_id": reply.notice_id, "person_id": reply.person_id,
            "kind": reply.kind, "value": reply.value, "date": reply.date.isoformat()}
