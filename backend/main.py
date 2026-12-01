from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from jose import jwt, JWTError
import os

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


def _verify_token(token: str) -> dict | None:
    """Verifica token JWT e retorna payload se for secretário válido."""
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
        person_id = payload.get("sub")
        role = payload.get("role")
        if not person_id or role != "secretary":
            return None
        return payload
    except JWTError:
        return None


@app.get("/docs")
def admin_docs(token: str = None):
    """Documentação Swagger — acessível apenas com token válido na URL."""
    if not _verify_token(token):
        return HTMLResponse(
            status_code=401,
            content="""
            <!DOCTYPE html>
            <html><head><title>Acesso negado</title></head>
            <body style="font-family:Arial;max-width:400px;margin:100px auto;padding:20px;">
                <h2 style="color:red;">❌ Acesso negado</h2>
                <p>Token inválido ou expirado. Faça login novamente no painel da secretaria.</p>
            </body></html>
            """,
        )

    return HTMLResponse(
        content=f"""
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
            SwaggerUIBundle({{
                url: "/openapi.json?token={token}",
                dom_id: '#swagger-ui',
                requestInterceptor: (req) => {{
                    req.headers.Authorization = 'Bearer {token}';
                    return req;
                }}
            }});
            </script>
        </body>
        </html>
        """
    )


@app.get("/openapi.json")
def admin_openapi(token: str = None):
    """Schema OpenAPI — acessível apenas com token válido na URL."""
    if not _verify_token(token):
        raise HTTPException(status_code=401, detail="Token inválido ou ausente")
    return app.openapi()


@app.get("/")
def root():
    return {"message": "CrecheNow API rodando"}
