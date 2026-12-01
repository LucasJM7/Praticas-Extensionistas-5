# 🏫 CrecheNow

Sistema web completo para comunicação entre creches, responsáveis e equipe pedagógica. Desenvolvido como projeto de Práticas Extensionistas, com foco em segurança de dados (LGPD), usabilidade e comunicação eficiente.

## 📋 Sobre o Projeto

O CrecheNow substitui os bilhetes físicos e comunicações informais por uma plataforma digital segura, onde:

- **Responsáveis** recebem comunicados, acompanham a rotina diária e trocam mensagens com professores
- **Professores** registram presença, rotinas pedagógicas e enviam atividades
- **Secretaria** gerencia cadastros, cardápios, calendário escolar e comunicados gerais
- **Alunos** são cadastrados com dados de saúde (alergias) e vínculos familiares

## 🎯 Funcionalidades Principais

### Para Responsáveis
- Visualização de comunicados (eventos, avisos, bilhetes)
- Resposta a comunicados (sim/não ou mensagem escrita)
- Acompanhamento da rotina diária do filho
- Visualização de agenda semanal, cardápio e calendário
- Envio de recados para professores e secretaria
- Exportação de dados pessoais (LGPD)

### Para Professores
- Registro de presença e rotina pedagógica diária
- 4 perguntas de acompanhamento (atenção, deveres, colegas, alimentação)
- Comentários sobre o dia
- Visualização de alunos da turma
- Envio de recados aos responsáveis
- Agenda da turma

### Para Secretaria
- Cadastro completo de usuários (alunos, pais, professores, secretários)
- Criação de logins com senhas seguras (hash bcrypt)
- Gestão de comunicados com respostas
- Edição de cardápio semanal
- Calendário escolar com dias letivos e eventos
- Controle de permissões de acesso ao calendário
- Dashboard administrativo completo

## 🏗️ Arquitetura
┌─────────────────────────────────────────────────────────────┐
│ FRONTEND (GitHub Pages) │
│ https://LucasJM7.github.io/Praticas-Extensionistas-5/ │
│ HTML + CSS + JavaScript vanilla + Bootstrap 5 │
└──────────────────────┬──────────────────────────────────────┘
│ HTTPS (fetch API)
▼
┌─────────────────────────────────────────────────────────────┐
│ BACKEND (Render - Oregon, US West) │
│ https://crechenow-api.onrender.com │
│ FastAPI + Python 3.11 + SQLAlchemy │
│ Autenticação JWT com bcrypt │
└──────────────────────┬──────────────────────────────────────┘
│ PostgreSQL (SSL)
▼
┌─────────────────────────────────────────────────────────────┐
│ BANCO DE DADOS (Neon - São Paulo, Brazil) │
│ PostgreSQL serverless │
│ Estrutura normalizada com integridade referencial │
└─────────────────────────────────────────────────────────────┘

## 🛠️ Tecnologias Utilizadas

### Backend
- **Python 3.11**
- **FastAPI 0.115.6** — framework web assíncrono
- **SQLAlchemy 2.0.36** — ORM
- **python-jose** — JWT tokens
- **passlib + bcrypt** — hash de senhas
- **psycopg2-binary** — driver PostgreSQL
- **Pydantic 2.10.4** — validação de dados

### Frontend
- **HTML5 + CSS3 + JavaScript (ES6+)**
- **Bootstrap 5.3.2** — interface responsiva
- **Fetch API** — comunicação com backend
- **PWA** (Progressive Web App) — suporte offline

### Infraestrutura
- **Render** — hospedagem do backend (plano Free, região Oregon)
- **Neon** — banco PostgreSQL serverless (região São Paulo)
- **GitHub Pages** — hospedagem do frontend

## 🌐 URLs do Projeto

| Serviço | URL | Região |
|---------|-----|--------|
| **Frontend** | https://LucasJM7.github.io/Praticas-Extensionistas-5/ | GitHub (Global) |
| **API Backend** | https://crechenow-api.onrender.com | Oregon, US West |
| **Banco de Dados** | Neon PostgreSQL | São Paulo, Brazil |
| **Repositório** | https://github.com/LucasJM7/Praticas-Extensionistas-5 | GitHub |

### Como Acessar

1. Abra o site: https://LucasJM7.github.io/Praticas-Extensionistas-5/
2. Aceite a política de privacidade (LGPD)
3. Insira email e senha
4. Será redirecionado para o dashboard correspondente ao seu perfil
PS: Ainda está em fases de testes, então logins novos não funcionam.

## Como Executar Localmente

```bash
### Backend

cd backend
python -m venv venv
source venv/bin/activate  # ou venv\Scripts\activate no Windows
pip install -r requirements.txt

# Configurar variáveis de ambiente
export DATABASE_URL="postgresql://..."
export SECRET_KEY="sua-chave-secreta"

uvicorn main:app --reload

### Frontend

# Servir arquivos estáticos
python -m http.server 8000
# Acessar http://localhost:8000
```
