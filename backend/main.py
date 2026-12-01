from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
import os

security = HTTPBearer()
SECRET_KEY = os.getenv("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY não configurada")

def verify_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        person_id = payload.get("sub")
        role = payload.get("role")
        if not person_id or role != "secretary":
            raise HTTPException(status_code=403, detail="Acesso restrito")
        return {"person_id": person_id, "role": role}
    except JWTError:
        raise HTTPException(status_code=401, detail="Token inválido")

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

@app.get("/docs")
def admin_docs(admin=Depends(verify_admin)):
    from fastapi.responses import HTMLResponse
    return HTMLResponse(content="""
    <!DOCTYPE html>
    <html><head><title>Docs</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@4/swagger-ui.css">
    </head><body><div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@4/swagger-ui-bundle.js"></script>
    <script>SwaggerUIBundle({url: "/openapi.json", dom_id: '#swagger-ui'})</script>
    </body></html>""")

@app.get("/openapi.json")
def admin_openapi(admin=Depends(verify_admin)):
    return app.openapi()

@app.get("/")
def root():
    return {"message": "CrecheNow API rodando"}
