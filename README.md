# Portal de Convocatorias Publicas de Colombia

**Busqueda, filtrado y seguimiento de procesos de contratacion publica desde SECOP II.**

Aplicacion web full-stack que permite a ciudadanos, empresas y periodistas buscar convocatorias publicas colombianas, filtrarlas por departamento, modalidad, estado, fechas y cuantias, guardar procesos como bookmarks y crear busquedas guardadas para monitoreo recurrente. Datos en tiempo real desde SECOP II (~8.7 millones de registros) via la API Socrata de datos.gov.co.

---

## Arquitectura

```
┌──────────────────────┐     HTTP REST       ┌─────────────────────┐     HTTPS/SoQL      ┌──────────────────┐
│   Frontend SPA       │ ──────────────────> │  Backend FastAPI     │ ──────────────────> │  datos.gov.co    │
│   (Vanilla JS)       │ <────────────────── │  (Uvicorn :8000)     │ <────────────────── │  (SECOP II)      │
│   (http-server :3000)│                     │                      │                     │  dataset p6dx-   │
└──────────────────────┘                     └────────┬────────────┘                     │  8zbt, ~8.7M     │
                                                      │                                  │  registros       │
                                                      │ SQL (SQLAlchemy)                 └──────────────────┘
                                                      ▼
                                              ┌───────────────┐
                                              │    SQLite     │
                                              │  (portal.db)  │
                                              │  3 tablas:    │
                                              │  users        │
                                              │  bookmarks    │
                                              │  saved_       │
                                              │  searches     │
                                              └───────────────┘
```

| Capa | Tecnologia | Proposito |
|------|-----------|-----------|
| Backend | Python 3.12 + FastAPI | API REST, autenticacion JWT, proxy SECOP |
| ORM | SQLAlchemy 2.0 | Capa de datos sobre SQLite |
| Base de datos | SQLite | Usuarios, bookmarks, busquedas guardadas |
| Auth | JWT HS256 + bcrypt (passlib) | Registro, login, proteccion de rutas |
| HTTP client | httpx | Llamadas a la API Socrata de datos.gov.co |
| Frontend | HTML5 + CSS3 + Vanilla JS | SPA con hash routing, 5 vistas, sin frameworks |
| Fuente externa | SECOP II (datos.gov.co) | Dataset p6dx-8zbt via Socrata Open Data API |

---

## Requisitos previos

- **Python 3.10 o superior** (desarrollado sobre 3.12)
- **pip** (gestor de paquetes de Python)
- **Conexion a internet** (para acceder a datos.gov.co)
- **Navegador web moderno** (Chrome, Firefox, Edge)

No requiere Node.js, npm, Docker ni ninguna otra dependencia externa.

---

## Instrucciones para ejecutar localmente

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd portal-convocatorias
```

### 2. Iniciar el backend (puerto 8000)

```bash
cd backend

# Crear y activar entorno virtual
python3 -m venv venv
source venv/bin/activate   # En Linux/Mac
# venv\Scripts\activate    # En Windows

# Instalar dependencias
pip install -r requirements.txt

# (Opcional) Configurar variables de entorno
cp .env.example .env
# Editar .env si necesitas cambiar SECRET_KEY, puerto, etc.

# Iniciar el servidor
python main.py
```

El backend estara disponible en `http://localhost:8000`.
Documentacion interactiva (Swagger UI): `http://localhost:8000/docs`

### 3. Iniciar el frontend (puerto 3000)

```bash
cd frontend
python3 -m http.server 3000
```

El frontend estara disponible en `http://localhost:3000`

### 4. Abrir en el navegador

Navega a `http://localhost:3000`. Registrate con tu email, inicia sesion y comienza a buscar convocatorias publicas colombianas.

### Variables de entorno (backend/.env)

| Variable | Valor por defecto | Descripcion |
|----------|-------------------|-------------|
| `SECRET_KEY` | `dev-secret-...` | Clave para firmar tokens JWT (cambiar en produccion) |
| `SECOP_API_BASE_URL` | `https://www.datos.gov.co/resource/p6dx-8zbt.json` | Endpoint de SECOP II |
| `APP_TOKEN` | *(vacio)* | Token opcional de datos.gov.co para mayor rate limit |
| `DATABASE_URL` | `sqlite:///./portal.db` | URL de conexion a base de datos |
| `HOST` | `0.0.0.0` | Host del servidor |
| `PORT` | `8000` | Puerto del servidor |
| `DEBUG` | `false` | Modo debug |
| `SECOP_CACHE_TTL` | `300` | TTL del cache de busquedas (segundos) |
| `SECOP_TIMEOUT` | `10` | Timeout para llamadas a SECOP (segundos) |

---

## Endpoints de la API

| Metodo | Ruta | Descripcion | Auth |
|--------|------|-------------|------|
| `GET` | `/health` | Estado del servicio | No |
| `POST` | `/api/auth/register` | Registrar usuario (`email`, `name`, `password`) | No |
| `POST` | `/api/auth/login` | Iniciar sesion (`username`, `password`) → JWT | No |
| `GET` | `/api/auth/me` | Obtener perfil del usuario autenticado | JWT |
| `GET` | `/api/convocatorias/search` | Buscar convocatorias con filtros | Opcional |
| `GET` | `/api/convocatorias/{id}` | Detalle de una convocatoria por ID | Opcional |
| `GET` | `/api/convocatorias/facetas` | Valores para filtros (deptos, modalidades, estados) | No |
| `POST` | `/api/bookmarks` | Guardar un bookmark (`proceso_id`) | JWT |
| `GET` | `/api/bookmarks` | Listar bookmarks del usuario | JWT |
| `DELETE` | `/api/bookmarks/{id}` | Eliminar un bookmark | JWT |
| `POST` | `/api/saved-searches` | Guardar una busqueda (`nombre`, `filtros_json`) | JWT |
| `GET` | `/api/saved-searches` | Listar busquedas guardadas | JWT |
| `GET` | `/api/saved-searches/{id}/execute` | Ejecutar una busqueda guardada | JWT |
| `DELETE` | `/api/saved-searches/{id}` | Eliminar una busqueda guardada | JWT |

### Parametros de busqueda (`GET /api/convocatorias/search`)

| Parametro | Tipo | Descripcion |
|-----------|------|-------------|
| `q` | string | Texto libre (busca en titulo y descripcion) |
| `departamento` | string | Filtrar por departamento |
| `modalidad` | string | Filtrar por modalidad de contratacion |
| `estado` | string | Filtrar por estado del proceso |
| `fecha_desde` | date (YYYY-MM-DD) | Fecha de publicacion minima |
| `fecha_hasta` | date (YYYY-MM-DD) | Fecha de publicacion maxima |
| `cuantia_min` | number | Cuantia minima en COP |
| `cuantia_max` | number | Cuantia maxima en COP |
| `adjudicado` | string (SI/NO) | Filtrar por estado de adjudicacion |
| `page` | integer | Numero de pagina (default: 1) |
| `limit` | integer | Resultados por pagina (default: 50, max: 100) |

---

## Integracion con SECOP II

El backend actua como proxy entre el frontend y la API Socrata de datos.gov.co:

- **Dataset:** `p6dx-8zbt` — SECOP II - Procesos de Contratacion
- **Endpoint:** `https://www.datos.gov.co/resource/p6dx-8zbt.json`
- **API:** Socrata Open Data API v2.1 (SoQL)
- **Registros:** ~8.7 millones de procesos de contratacion publica
- **Rate limit:** ~1,000 solicitudes/hora sin App Token, mayor con token
- **Cache:** El backend cachea busquedas por 5 minutos y facetas por 24 horas para reducir llamadas a la API externa

### Obtener un App Token (opcional pero recomendado)

1. Ir a `https://datos.gov.co/signup`
2. Crear una cuenta gratuita
3. Ir a `https://datos.gov.co/profile/edit/developer_settings`
4. Generar un App Token
5. Agregarlo al archivo `backend/.env`: `APP_TOKEN=tu_token_aqui`

---

## Estructura del proyecto

```
portal-convocatorias/
├── README.md                    # Este archivo
├── SOUL.md                      # Bitacora del proceso AI-First
├── docs/
│   ├── SPEC.md                  # Especificacion funcional completa (1,858 lineas)
│   └── AI_FIRST_RESUMEN_*.md    # Resumen ejecutivo para entregable
├── backend/                     # API REST — 12 archivos Python, 1,502 lineas
│   ├── main.py                  # App FastAPI, CORS, health, routers
│   ├── auth.py                  # JWT, bcrypt, HTTPBearer
│   ├── models.py                # SQLAlchemy: User, Bookmark, SavedSearch
│   ├── schemas.py               # Pydantic: 15+ modelos request/response
│   ├── database.py              # SQLite engine + session
│   ├── requirements.txt         # 10 dependencias
│   ├── .env.example             # Template de variables de entorno
│   ├── routers/
│   │   ├── auth.py              # Register, login, /me
│   │   ├── convocatorias.py     # Search, detail, facetas
│   │   ├── bookmarks.py         # CRUD bookmarks
│   │   └── saved_searches.py    # CRUD + execute saved searches
│   └── services/
│       └── secop.py             # Proxy SECOP: SoQL builder, cache, paginacion
└── frontend/                    # SPA vanilla — 9 archivos, 1,597 lineas
    ├── index.html               # Shell SPA (41 lineas)
    ├── css/
    │   └── style.css            # Estilos completos, responsive (524 lineas)
    └── js/
        ├── app.js               # Router hash, auth state, navbar (123 lineas)
        ├── api.js               # Cliente HTTP con JWT (61 lineas)
        ├── login.js             # Login/Register (138 lineas)
        ├── search.js            # Busqueda + filtros + save search (390 lineas)
        ├── detail.js            # Vista detalle 20+ campos (92 lineas)
        ├── bookmarks.js         # CRUD bookmarks (111 lineas)
        └── saved-searches.js    # Listar/ejecutar/eliminar busquedas (117 lineas)
```

---

## Vistas del frontend

| Vista | Ruta hash | Funcionalidad |
|-------|-----------|---------------|
| Login / Register | `#login` | Autenticacion con pestañas y validacion client-side |
| Busqueda | `#search` | Sidebar con filtros dinamicos (33 deptos, 8 modalidades, 6 estados), resultados paginados, boton "Guardar busqueda" |
| Detalle | `#detail/{id}` | 20+ campos de la convocatoria, link externo a SECOP II |
| Bookmarks | `#bookmarks` | Listar procesos guardados, ver detalle, eliminar |
| Busquedas Guardadas | `#saved-searches` | Listar, ejecutar (redirige a busqueda), eliminar |

---

## Pruebas

### Backend: 32/32 PASS

Suite automatica con `requests` cubriendo health, registro, login, auth, busqueda, detalle, facetas, bookmarks y busquedas guardadas.

### Frontend: 15/15 verificaciones

Verificacion manual en navegador: login, busqueda con filtros, detalle, bookmarks, busquedas guardadas, responsive, manejo de errores, estados vacios, formato COP.

---

## Construido con paradigma AI-First

Este proyecto fue desarrollado completamente bajo el paradigma AI-First: **cero lineas de codigo fueron escritas manualmente.** Todo el codigo — backend (1,502 lineas Python), frontend (1,597 lineas HTML/CSS/JS), especificacion (1,858 lineas) y pruebas — fue generado, corregido y verificado exclusivamente mediante prompts dirigidos a Hermes usando DeepSeek V4 como modelo. El proceso completo esta documentado en [SOUL.md](SOUL.md).

---

## Licencia

MIT — Ruben Dario Jaramillo, 2026.

---

## Autor

**Ruben Dario Jaramillo**
Track DEV — Programa AI-First, Fase 1
Reto: Portal de Convocatorias Publicas de Colombia
