from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class LoginRequest(BaseModel):
    email: str
    senha: str

class LoginResponse(BaseModel):
    token: str
    role: str
    name: str
    person_id: int
    class_: Optional[str] = None
    is_junior: bool = False
    permissions: Optional[dict] = None  # >>> NOVO

class PersonCreate(BaseModel):
    name: str
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

class PersonUpdate(BaseModel):
    name: Optional[str] = None
    birth_date: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None

class PersonResponse(BaseModel):
    id: int
    name: str
    birth_date: Optional[str]
    phone: Optional[str]
    email: Optional[str]
    type: Optional[str] = None
    class_: Optional[str] = None
    allergies: Optional[str] = None
    is_junior: Optional[bool] = None
    class Config:
        from_attributes = True

class StudentCreate(BaseModel):
    person: PersonCreate
    class_: str
    allergies: Optional[str] = None
    parent_ids: Optional[List[int]] = None

class StudentResponse(BaseModel):
    id: int
    person_id: int
    name: str
    class_: str
    allergies: Optional[str]
    parents: Optional[List[dict]] = None
    class Config:
        from_attributes = True

class ParentCreate(BaseModel):
    person: PersonCreate
    student_ids: Optional[List[int]] = None

class ParentResponse(BaseModel):
    id: int
    person_id: int
    name: str
    students: Optional[List[dict]] = None
    class Config:
        from_attributes = True

class TeacherCreate(BaseModel):
    person: PersonCreate
    class_: str

class TeacherResponse(BaseModel):
    id: int
    person_id: int
    name: str
    class_: str
    class Config:
        from_attributes = True

class SecretaryCreate(BaseModel):
    person: PersonCreate
    is_junior: bool = False

class SecretaryResponse(BaseModel):
    id: int
    person_id: int
    name: str
    is_junior: bool
    class Config:
        from_attributes = True

class NotificationCreate(BaseModel):
    type: str
    target_class: Optional[str] = "all"
    response_type: Optional[str] = None
    title: str
    body: str
    date: Optional[datetime] = None

class NoticeResponseCreate(BaseModel):
    notice_id: int
    kind: str
    value: str

class RoutineCreate(BaseModel):
    student_id: int
    attendance: bool
    questions: Optional[dict] = None
    comment: Optional[str] = None

class AgendaItemCreate(BaseModel):
    class_: str
    date: str
    icon: Optional[str] = None
    title: str
    time: Optional[str] = None

class CardapioItemCreate(BaseModel):
    date: str
    meal: str

class CalendarEventCreate(BaseModel):
    type: str
    date: str
    title: str

class SchoolCalendarUpdate(BaseModel):
    school_days: Optional[List[int]] = None
    overrides: Optional[dict] = None
    access_parent: Optional[str] = None
    access_teacher: Optional[str] = None

class MessageCreate(BaseModel):
    thread_id: str
    to_person_id: int
    message: str
    child_id: Optional[int] = None

class PermissionsUpdate(BaseModel):
    permissions: dict
