from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, ForeignKey, Table
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime

parent_student = Table(
    'parent_student', Base.metadata,
    Column('parent_id', Integer, ForeignKey('parents.id', ondelete='CASCADE'), primary_key=True),
    Column('student_id', Integer, ForeignKey('students.id', ondelete='CASCADE'), primary_key=True),
    Column('relationship', String, nullable=False, default='Responsável')
)

class Person(Base):
    __tablename__ = "people"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    birth_date = Column(DateTime, nullable=True)
    phone = Column(String, nullable=True)
    email = Column(String, nullable=True, unique=True, index=True)
    job_title = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.now)
    student = relationship("Student", back_populates="person", uselist=False)
    parent = relationship("Parent", back_populates="person", uselist=False)
    teacher = relationship("Teacher", back_populates="person", uselist=False)
    secretary = relationship("Secretary", back_populates="person", uselist=False)
    login = relationship("Login", back_populates="person", uselist=False)

class Student(Base):
    __tablename__ = "students"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"), unique=True, nullable=False)
    class_ = Column("class", String, nullable=False)
    allergies = Column(Text, nullable=True)
    sex = Column(String, nullable=True)
    observations = Column(Text, nullable=True)
    person = relationship("Person", back_populates="student")
    parents = relationship("Parent", secondary=parent_student, back_populates="students")
    routines = relationship("Routine", back_populates="student")

class Parent(Base):
    __tablename__ = "parents"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"), unique=True, nullable=False)
    person = relationship("Person", back_populates="parent")
    students = relationship("Student", secondary=parent_student, back_populates="parents")

class Teacher(Base):
    __tablename__ = "teachers"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"), unique=True, nullable=False)
    class_ = Column("class", String, nullable=False)
    person = relationship("Person", back_populates="teacher")

class Secretary(Base):
    __tablename__ = "secretaries"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"), unique=True, nullable=False)
    is_junior = Column(Boolean, default=False)
    person = relationship("Person", back_populates="secretary")

class Login(Base):
    __tablename__ = "logins"
    id = Column(Integer, primary_key=True, index=True)
    person_id = Column(Integer, ForeignKey("people.id", ondelete="CASCADE"), unique=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, nullable=False)
    is_junior = Column(Boolean, default=False)
    permissions = Column(Text, default='{"can_create_people":true,"can_edit_menu":true,"can_edit_calendar":true,"can_send_notices":true,"can_edit_agenda":true,"can_manage_logins":true,"can_manage_permissions":true,"can_register_routines":true,"can_send_messages":true,"can_respond_notices":true}')
    person = relationship("Person", back_populates="login")

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, nullable=False)
    target_class = Column(String, nullable=True)
    response_type = Column(String, nullable=True)
    title = Column(String, nullable=False)
    body = Column(Text, nullable=False)
    date = Column(DateTime, default=datetime.now)
    read_by = Column(Text, default="[]")

class NoticeResponse(Base):
    __tablename__ = "notice_responses"
    id = Column(Integer, primary_key=True, index=True)
    notice_id = Column(Integer, ForeignKey("notifications.id", ondelete="CASCADE"))
    person_id = Column(Integer, ForeignKey("people.id"))
    kind = Column(String)
    value = Column(Text)
    date = Column(DateTime, default=datetime.now)

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    thread_id = Column(String, index=True)
    from_person_id = Column(Integer, ForeignKey("people.id"))
    to_person_id = Column(Integer, ForeignKey("people.id"))
    from_name = Column(String)
    to_name = Column(String)
    from_role = Column(String)
    to_role = Column(String)
    child_id = Column(Integer, ForeignKey("students.id"), nullable=True)
    message = Column(Text)
    read = Column(Boolean, default=False)
    date = Column(DateTime, default=datetime.now)

class Routine(Base):
    __tablename__ = "routines"
    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id", ondelete="CASCADE"))
    teacher_person_id = Column(Integer, ForeignKey("people.id"))
    attendance = Column(Boolean)
    questions = Column(Text, nullable=True)
    comment = Column(Text, nullable=True)
    date = Column(DateTime, default=datetime.now)
    student = relationship("Student", back_populates="routines")

class AgendaItem(Base):
    __tablename__ = "agenda"
    id = Column(Integer, primary_key=True, index=True)
    class_ = Column("class", String, nullable=False)
    date = Column(String, nullable=False)
    icon = Column(String, nullable=True)
    title = Column(String, nullable=False)
    time = Column(String, nullable=True)

class CardapioItem(Base):
    __tablename__ = "cardapio"
    id = Column(Integer, primary_key=True, index=True)
    date = Column(String, nullable=False)
    meal = Column(Text, nullable=False)

class SchoolCalendar(Base):
    __tablename__ = "school_calendar"
    id = Column(Integer, primary_key=True, index=True)
    school_days = Column(Text, default="[1,2,3,4,5]")
    overrides = Column(Text, default="{}")
    access_parent = Column(String, default="year")
    access_teacher = Column(String, default="year")

class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, nullable=False)
    date = Column(String, nullable=False)
    title = Column(String, nullable=False)
