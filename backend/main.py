from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, RedirectResponse
from jose import jwt, JWTError
from sqlalchemy.orm import Session
import os

from database import get_db
from models import Login, Person
from auth import verify_password, create_access_token

SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY não configurada")

app = FastAPI(title="CrecheNow API", docs_url=None, redoc_url=None, openapi_url=None)

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

from routers import auth, people, notifications, routines, agenda, cardapio, calendar, messages, setup
app.include_router(auth.router)
app.include_router(people.router)
app.include_router(notifications.router)
app.include_router(routines.router)
app.include_router(agenda.router)
app.include_router(cardapio.router)
app.include_router(calendar.router)
app.include_router(messages.router)
app.include_router(setup.router)

def verify_token_from_cookie(request: Request):
    """Verifica token do cookie"""
    token = request.cookies.get("admin_token")
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        person_id = payload.get("sub")
        role = payload.get("role")
        if not person_id or role != "secretary":
            return None
        return {"person_id": person_id, "role": role}
    except JWTError:
        return None

@app.get("/docs-login")
def docs_login_page():
    return HTMLResponse(content="""
    <!DOCTYPE html>
    <html>
    <head>
        <title>CrecheNow - Acesso Admin</title>
        <style>
            body { font-family: Arial, sans-serif; max-width: 400px; margin: 100px auto; padding: 20px; }
            input { width: 100%; padding: 10px; margin: 10px 0; box-sizing: border-box; }
            button { width: 100%; padding: 10px; background: #2a66b4; color: white; border: none; cursor: pointer; }
            button:hover { background: #1d4a8a; }
        </style>
    </head>
    <body>
        <h2>🔐 Acesso Administrativo</h2>
        <form method="POST" action="/docs-login">
            <input type="email" name="email" placeholder="Email" required>
            <input type="password" name="senha" placeholder="Senha" required>
            <button type="submit">Acessar Docs</button>
        </form>
    </body>
    </html>
    """)

@app.post("/docs-login")
def docs_login_submit(request: Request, db: Session = Depends(get_db)):
    form = dict(request.form())
    email = form.get("email")
    senha = form.get("senha")
    
    login_obj = db.query(Login).filter(Login.email == email).first()
    if not login_obj or not verify_password(senha, login_obj.hashed_password):
        return HTMLResponse(content="""
        <!DOCTYPE html>
        <html>
        <head><title>Erro</title></head>
        <body style="font-family: Arial; max-width: 400px; margin: 100px auto; padding: 20px;">
            <h2 style="color: red;">❌ Credenciais inválidas</h2>
            <a href="/docs-login">Voltar</a>
        </body>
        </html>
        """)
    
    person = db.query(Person).filter(Person.id == login_obj.person_id).first()
    if not person or login_obj.role != "secretary":
        return HTMLResponse(content="""
        <!DOCTYPE html>
        <html>
        <head><title>Erro</title></head>
        <body style="font-family: Arial; max-width: 400px; margin: 100px auto; padding: 20px;">
            <h2 style="color: red;">❌ Acesso restrito a secretários</h2>
            <a href="/docs-login">Voltar</a>
        </body>
        </html>
        """)
    
    token = create_access_token({"sub": person.id, "role": login_obj.role})
    
    response = RedirectResponse(url="/docs", status_code=302)
    response.set_cookie(key="admin_token", value=token, httponly=True, max_age=3600)
    return response

@app.get("/docs")
def admin_docs(request: Request):
    auth = verify_token_from_cookie(request)
    if not auth:
        return RedirectResponse(url="/docs-login", status_code=302)
    
    return HTMLResponse(content="""
    <!DOCTYPE html>
    <html>
    <head>
        <title>CrecheNow API Docs</title>
        <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@4/swagger-ui.css">
    </head>
    <body>
        <div id="swagger-ui"></div>
        <script src="https://unpkg.com/swagger-ui-dist@4/swagger-ui-bundle.js"></script>
        <script>
        const ui = SwaggerUIBundle({
            url: "/openapi.json",
            dom_id: '#swagger-ui',
            requestInterceptor: (req) => {
                const token = document.cookie.split(';').find(c => c.trim().startsWith('admin_token='));
                if (token) {
                    req.headers.Authorization = 'Bearer ' + token.split('=')[1];
                }
                return req;
            }
        });
        </script>
    </body>
    </html>
    """)

@app.get("/openapi.json")
def admin_openapi(request: Request):
    auth = verify_token_from_cookie(request)
    if not auth:
        raise HTTPException(status_code=401, detail="Não autenticado")
    return app.openapi()

@app.get("/")
def root():
    return {"message": "CrecheNow API rodando", "docs": "/docs-login"}
