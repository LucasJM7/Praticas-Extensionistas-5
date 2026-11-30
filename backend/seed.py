from database import SessionLocal, engine
from models import Base, Person, Login, SchoolCalendar
from auth import get_password_hash

def seed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    if db.query(Person).first():
        print("Banco já populado.")
        return
    
    db.add(SchoolCalendar())
    
    people = [
        Person(id=1, type="student", name="Joãozinho Silva", class_="A", parent_ids=[5]),
        Person(id=5, type="parent", name="Responsável João", email="pai@email.com", linked_student_ids=[1]),
        Person(id=9, type="teacher", name="Prof. Ana", email="prof@municipal.gov", class_="A"),
        Person(id=11, type="secretary", name="Secretaria", email="secretaria@municipal.gov"),
    ]
    db.add_all(people)
    db.flush()
    
    logins = [
        Login(person_id=5, email="pai@email.com", hashed_password=get_password_hash("123456"), role="parent"),
        Login(person_id=9, email="prof@municipal.gov", hashed_password=get_password_hash("prof123"), role="teacher"),
        Login(person_id=11, email="secretaria@municipal.gov", hashed_password=get_password_hash("admin123"), role="secretary"),
    ]
    db.add_all(logins)
    db.commit()
    print("Seed completo! Usuários criados.")

if __name__ == "__main__":
    seed()
