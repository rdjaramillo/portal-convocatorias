# SOUL.md — Portal de Convocatorias Públicas

**Autor:** Ruben Dario Jaramillo
**Fecha:** 2026-07-04
**Track:** DEV
**Repositorio:** Pendiente de entrega (se subirá a GitHub antes del 6 de julio de 2026)

---

## 1. Proyecto: qué construiste y qué problema resuelve

El **Portal de Convocatorias Públicas de Colombia** es una aplicación web full-stack que permite a ciudadanos, empresas, periodistas y académicos buscar, filtrar, guardar como bookmarks y dar seguimiento a procesos de contratación pública colombianos publicados en SECOP II (Sistema Electrónico de Contratación Pública).

**Problema que resuelve:** SECOP II contiene aproximadamente 8.7 millones de procesos de contratación, pero su interfaz nativa es compleja, no permite guardar búsquedas ni marcar favoritos, y carece de una experiencia de usuario moderna. Este portal actúa como una capa de descubrimiento y productividad sobre esos datos públicos, permitiendo:

- Búsqueda textual y filtrado por departamento, modalidad, estado, fechas y cuantías
- Vista detallada de cada proceso con 20+ campos y enlace directo a SECOP II
- Bookmarks para marcar procesos de interés y darles seguimiento
- Búsquedas guardadas para re-ejecutar combinaciones de filtros frecuentes
- Autenticación de usuarios con registro, login y sesiones JWT

**Usuarios objetivo:**
- Empresas que buscan licitaciones relevantes para su sector
- Ciudadanos que fiscalizan el gasto público
- Periodistas y analistas de datos que investigan contratación
- Entidades públicas que monitorean procesos similares

---

## 2. Stack y arquitectura: componentes y cómo se conectan

### Stack completo

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Backend | Python 3.12 + FastAPI | 0.115.6 |
| ORM | SQLAlchemy | 2.0.36 |
| Base de datos | SQLite | — |
| Auth | JWT HS256 (python-jose) + bcrypt (passlib) | 3.3.0 / 1.7.4 |
| Validación | Pydantic + email-validator | 2.10.4 / 2.3.0 |
| HTTP client | httpx | 0.28.1 |
| Multipart | python-multipart | 0.0.19 |
| Config | pydantic-settings | 2.7.1 |
| Servidor | Uvicorn | 0.34.0 |
| Frontend | HTML5 + CSS3 + Vanilla JS (SPA con hash routing) | — |
| Fuente de datos | SECOP II (datos.gov.co — Socrata API) | dataset p6dx-8zbt |

### Arquitectura

```
┌──────────────────────┐     HTTP REST       ┌─────────────────────┐     HTTPS/SoQL      ┌──────────────────┐
│   Frontend SPA       │ ──────────────────> │  Backend FastAPI     │ ──────────────────> │  datos.gov.co    │
│   (Vanilla JS)       │ <────────────────── │  (Uvicorn :8000)     │ <────────────────── │  (SECOP II)      │
│   (python http :3000)│                     │                      │                     │  ~8.7M registros │
└──────────────────────┘                     └────────┬────────────┘                     └──────────────────┘
                                                      │
                                                      │ SQL (SQLAlchemy ORM)
                                                      ▼
                                              ┌───────────────┐
                                              │    SQLite     │
                                              │  (portal.db)  │
                                              │  3 tablas:    │
                                              │  - users      │
                                              │  - bookmarks  │
                                              │  - saved_     │
                                              │    searches   │
                                              └───────────────┘
```

**Cómo se conectan los componentes:**

- El frontend es una SPA servida estáticamente (`python3 -m http.server 3000`). No requiere build step ni dependencias npm.
- Toda comunicación frontend→backend va contra `http://localhost:8000/api/*` con JSON.
- El backend actúa como proxy de SECOP: recibe filtros del portal → construye query SoQL → llama a `datos.gov.co` → transforma la respuesta → retorna JSON normalizado.
- SQLite solo almacena datos de usuarios (email, nombre, hash de contraseña), bookmarks (proceso_id + usuario) y búsquedas guardadas (nombre + filtros_json + usuario).
- Auth JWT: el token se guarda en `localStorage` del navegador y se envía en header `Authorization: Bearer <token>`.
- Caché en memoria del backend: búsquedas 5 minutos, facetas 24 horas. Esto reduce drásticamente las llamadas a la API externa respetando el rate limit de ~1,000 req/h sin App Token.

### Estructura del proyecto

```
portal-convocatorias/
├── SOUL.md                          # Este archivo
├── README.md                        # Pendiente
├── docs/
│   ├── SPEC.md                      # 1,858 líneas — especificación funcional completa
│   └── AI_FIRST_RESUMEN_*.md        # Resumen ejecutivo para entregable
├── backend/                         # 12 archivos Python — 1,502 líneas
│   ├── main.py                      # App FastAPI, CORS, lifespan, health
│   ├── auth.py                      # JWT HS256, bcrypt (truncado a 72 bytes), HTTPBearer
│   ├── models.py                    # SQLAlchemy: User, Bookmark, SavedSearch
│   ├── schemas.py                   # Pydantic: 15+ modelos request/response
│   ├── database.py                  # SQLite engine + session
│   ├── requirements.txt             # 10 dependencias
│   ├── routers/
│   │   ├── auth.py                  # POST register, POST login, GET /me
│   │   ├── convocatorias.py         # GET search, GET detail, GET facetas
│   │   ├── bookmarks.py             # POST/GET/DELETE bookmarks
│   │   └── saved_searches.py        # POST/GET/DELETE/execute saved searches
│   └── services/
│       └── secop.py                 # Proxy SECOP II: SoQL builder, paginación, caché
└── frontend/                        # 9 archivos — 1,597 líneas
    ├── index.html                   # Shell SPA (41 líneas)
    ├── css/
    │   └── style.css                # 524 líneas — paleta azul corporativo, responsive
    └── js/
        ├── app.js                   # Router hash, auth state, navbar, toast (123 líneas)
        ├── api.js                   # Cliente HTTP con JWT, errores 401 (61 líneas)
        ├── login.js                 # Login/Register con tabs y validación (138 líneas)
        ├── search.js                # Búsqueda + sidebar + save search (390 líneas)
        ├── detail.js                # Vista detalle con 20+ campos (92 líneas)
        ├── bookmarks.js             # CRUD bookmarks con datos SECOP (111 líneas)
        └── saved-searches.js        # Listar, ejecutar, eliminar búsquedas (117 líneas)
```

### Endpoints implementados

| # | Método | Ruta | Auth | Estado |
|---|--------|------|------|--------|
| 1 | GET | `/health` | No | ✅ |
| 2 | POST | `/api/auth/register` | No | ✅ |
| 3 | POST | `/api/auth/login` | No | ✅ |
| 4 | GET | `/api/auth/me` | JWT | ✅ |
| 5 | GET | `/api/convocatorias/search` | Opcional | ✅ |
| 6 | GET | `/api/convocatorias/{id}` | Opcional | ✅ |
| 7 | GET | `/api/convocatorias/facetas` | No | ✅ |
| 8 | POST | `/api/bookmarks` | JWT | ✅ |
| 9 | GET | `/api/bookmarks` | JWT | ✅ |
| 10 | DELETE | `/api/bookmarks/{id}` | JWT | ✅ |
| 11 | POST | `/api/saved-searches` | JWT | ✅ |
| 12 | GET | `/api/saved-searches` | JWT | ✅ |
| 13 | GET | `/api/saved-searches/{id}/execute` | JWT | ✅ |
| 14 | DELETE | `/api/saved-searches/{id}` | JWT | ✅ |

---

## 3. Cómo usaste Hermes y los LLMs

### Modelo principal

**DeepSeek V4** (provider: deepseek) fue el orquestador AI-First durante todo el desarrollo. Hermes (el runtime de Nous Research) actuó como la capa de ejecución: herramientas de terminal, navegador, edición de archivos y ejecución de pruebas.

### Proceso AI-First: 6 hitos

**Hito 1 — Especificación.** Hermes generó `docs/SPEC.md` (1,858 líneas) cubriendo: fuente de datos SECOP II, modelo de datos, reglas de negocio, API REST completo (5 grupos, 14 endpoints), modelo de errores, seguridad, estructura del proyecto y plan de implementación. Esta spec fue la referencia única durante todo el desarrollo.

**Hito 2 — Backend.** Generado a partir de la spec en 12 archivos Python (1,502 líneas). Hermes produjo la estructura completa: `main.py`, `auth.py`, `models.py`, `schemas.py`, `database.py`, 4 routers y el servicio proxy SECOP. Un solo prompt inicial produjo ~90% del backend; el 10% restante fueron correcciones iterativas.

**Hito 3 — Correcciones iterativas (7 bugs).** El ciclo fue: ejecutar pruebas → detectar error → prompt específico → corregir archivo fuente → re-ejecutar pruebas. En ~3 iteraciones se resolvieron todos los bloqueos (ver sección 5).

**Hito 4 — Pruebas automáticas.** Hermes escribió y ejecutó una suite de 32 pruebas con `requests` cubriendo todos los endpoints. Las pruebas revelaron bugs que el desarrollo manual habría pasado por alto (token=None, orden de rutas, $where ignorado).

**Hito 5 — Frontend.** Generado en un solo prompt con ~300 líneas de instrucciones detalladas. 9 archivos (1,597 líneas), 5 vistas funcionales, 0 errores de JavaScript en consola. La SPA usa hash routing con `hashchange`, `fetch()` nativo y `localStorage` para el token. Sin frameworks, sin build step, sin node_modules.

**Hito 6 — Botón "Guardar búsqueda".** Añadido al frontend el 3 de julio. Botón en la topbar de resultados que captura todos los filtros activos del sidebar, pide un nombre vía `prompt()` y llama a `POST /api/saved-searches`. Incluye validación (al menos un filtro activo) y nombre por defecto generado a partir de los filtros.

### Prompts más efectivos

Los prompts que dieron mejores resultados fueron los **específicos y acotados**:

- *"Modifica el archivo X, cambia la línea Y por Z, no toques nada más"* → cambios quirúrgicos sin efectos secundarios.
- *"Ejecuta pruebas automáticas completas, si algo falla analiza el error, modifica el archivo fuente y vuelve a ejecutar"* → el ciclo prueba-falla-corrige fue el más productivo.
- *"Genera el frontend completo con estos requisitos: HTML5, CSS3, vanilla JS, SPA con hash routing, 5 vistas (login, búsqueda con sidebar de filtros desde API de facetas, detalle con 20 campos, bookmarks con CRUD, búsquedas guardadas con CRUD)"* → un solo prompt produjo el frontend completo.

### Iteraciones reales

| # | Qué se hizo | Prompts |
|---|------------|---------|
| 1 | SPEC.md generado desde cero | 1 prompt largo |
| 2 | Backend completo (12 archivos) | 1 prompt largo |
| 3 | Corrección de 7 bugs | 7 prompts cortos (1 por bug) |
| 4 | Suite de pruebas backend (32 tests) | 1 prompt |
| 5 | Frontend completo (9 archivos) | 1 prompt largo |
| 6 | Verificación frontend + fix variable global | 2 prompts |
| 7 | Botón "Guardar búsqueda" | 1 prompt |
| 8 | SOUL.md + resumen ejecutivo | 2 prompts |

**Total estimado: ~6-8 horas de interacción con Hermes, ~16 prompts, repartidos en 3 sesiones (1-3 julio 2026).**

---

## 4. Decisiones y trade-offs

| Decisión | Alternativa considerada | Por qué se eligió esta |
|----------|------------------------|----------------------|
| **FastAPI** | Django, Flask | Validación Pydantic nativa elimina una clase entera de bugs. Documentación OpenAPI automática (Swagger UI en `/docs`) permite probar cada endpoint sin curl ni Postman. Async-ready sin complejidad adicional. |
| **SQLite** | PostgreSQL | Cero configuración, sin proceso externo, portable. Suficiente para el alcance del reto (desarrollo local, un solo usuario concurrente). Las consultas pasan por SQLAlchemy ORM — migrar a PostgreSQL requeriría solo cambiar la connection string. |
| **JWT HS256 + bcrypt** | Sesiones en servidor, OAuth2 externo | Sin estado, sin cookies, estándar para APIs. bcrypt con truncado a 72 bytes (límite del algoritmo). HTTPBearer en vez de OAuth2PasswordBearer porque este último forzaba un popup confuso en Swagger UI. |
| **Vanilla JS (SPA con hash routing)** | React, Vue, Svelte | Sin build step, sin dependencias npm, sin node_modules. Hash routing con `window.hashchange` y `fetch()` nativo cubren todas las necesidades funcionales con ~1,000 líneas de JS. Menor fricción para el evaluador: solo necesita Python 3.12+. |
| **Proxy SECOP vía backend** | Llamadas directas desde frontend | Evita CORS, protege el App Token (si se configura), permite caché en el backend y transformación de datos antes de llegar al frontend. |
| **Caché en memoria (5 min búsquedas, 24h facetas)** | Sin caché | SECOP tiene rate limit de ~1,000 req/h sin App Token. Cachear reduce drásticamente las llamadas y acelera la experiencia de usuario. |
| **HTTPBearer** | OAuth2PasswordBearer | OAuth2PasswordBearer forzaba un popup en Swagger UI pidiendo client_id/client_secret, pero el flujo real es JSON con JWT. HTTPBearer muestra un campo simple para pegar el token Bearer. Cambio de 5 líneas que resolvió un problema de UX en desarrollo. |

---

## 5. Bloqueos y cómo los resolviste

Todos los bloqueos fueron resueltos mediante prompts dirigidos a Hermes. Ninguno requirió edición manual de código.

| # | Bloqueo | Causa raíz | Solución aplicada | Archivo |
|---|---------|-----------|-------------------|---------|
| 1 | `password cannot be longer than 72 bytes` — error 500 al registrar usuarios con contraseñas largas | bcrypt tiene un límite interno de 72 bytes, pero `hash_password` no truncaba y Pydantic permitía hasta 128 caracteres | `password[:72]` en `hash_password` y `verify_password`; `max_length=72` en `UserRegister` | `auth.py`, `schemas.py` |
| 2 | `EmailStr` fallaba al iniciar la app — error de importación | La dependencia `email-validator` no estaba listada en `requirements.txt` | Agregar `email-validator` al final de `requirements.txt` | `requirements.txt` |
| 3 | `AttributeError: 'NoneType' object has no attribute 'rsplit'` — error 500 en GET /me sin token | `token=None` (usuario no autenticado) se pasaba directamente a `jwt.decode()` sin validar | Guard `if token is None: raise HTTPException(401)` antes de llamar a `decode_access_token` | `auth.py` |
| 4 | `except JWTError` no capturaba `AttributeError` | El bloque except solo atrapaba `JWTError`, no excepciones genéricas como `AttributeError` | Cambiar `except JWTError` a `except Exception` en `decode_access_token` | `auth.py` |
| 5 | Swagger UI mostraba popup OAuth2 en vez de campo Bearer para pegar el token | `OAuth2PasswordBearer` fuerza UI de OAuth2 con client_id/client_secret | Migrar a `HTTPBearer` con `HTTPAuthorizationCredentials`, usar `.credentials` para extraer el token | `auth.py` |
| 6 | `GET /api/convocatorias/noexiste` retornaba 200 con datos en vez de 404 | `_build_soql()` ignoraba el parámetro `$where` que `get_convocatoria_by_id` usaba para filtrar por ID exacto | Agregar 4 líneas para preservar `params.$where` en `where_clauses` | `services/secop.py` |
| 7 | `GET /api/convocatorias/facetas` retornaba 404 | FastAPI enrutaba "facetas" como un `{proceso_id}` porque la ruta con path parameter estaba definida antes que la ruta literal | Mover `@router.get("/facetas")` antes de `@router.get("/{proceso_id}")` | `routers/convocatorias.py` |
| 8 | Variable global implícita `precio` en search.js | `precio = item.precio_base` sin `const`/`let`/`var` creaba una variable global implícita (posible fuga de scope) | Agregar `const` antes de la declaración | `frontend/js/search.js` |

---

## 6. Qué mejorarías o pedirías

### Con más tiempo

- **Tests E2E con Playwright.** Las pruebas actuales de frontend son verificaciones manuales en navegador (15/15). Playwright automatizaría flujos completos: registro → login → búsqueda con filtros → bookmark → ejecutar búsqueda guardada → logout.
- **PostgreSQL + Alembic.** Para un entorno más cercano a producción. El cambio sería mínimo porque toda la capa de datos usa SQLAlchemy ORM. Alembic añadiría migraciones versionadas.
- **App Token permanente de datos.gov.co.** Actualmente el código soporta `APP_TOKEN` vía variable de entorno pero no está configurado. Sin token, el rate limit es ~1,000 req/h. Con token sería significativamente mayor. Obtenerlo es gratuito y toma 2 minutos en datos.gov.co.
- **Docker Compose.** Un solo comando (`docker compose up`) para levantar backend + frontend. Reduciría la fricción de setup para evaluadores a cero.
- **Modal personalizado para "Guardar búsqueda".** Actualmente usa `prompt()` nativo del navegador, que funciona pero no es ideal estéticamente. Un modal con diseño consistente mejoraría la experiencia.
- **Manejo de errores de red en frontend.** Cuando SECOP no responde o el backend está caído, el frontend muestra mensajes genéricos. Un componente de error state con reintento automático sería más robusto.
- **Internacionalización (i18n).** Los textos están hardcodeados en español. Una capa de i18n permitiría multi-idioma sin refactorizar.
- **PWA (offline-first).** Con un service worker, el portal podría funcionar offline con datos cacheados y sincronizar bookmarks al reconectar.

### Si pudiera pedir algo a los organizadores

- Una guía de versiones compatibles para el ecosistema de auth en Python (bcrypt, passlib, python-jose). Las incompatibilidades sutiles entre versiones consumieron tiempo de debugging que podría haberse evitado con una matriz de compatibilidad.
- Un template de `CLAUDE.md` / `AGENTS.md` específico para proyectos FastAPI que establezca convenciones desde el inicio (estructura de routers, manejo de errores, nomenclatura de schemas).
- Créditos o acceso a modelos con ventanas de contexto más grandes para generación de frontend completo en un solo paso. DeepSeek V4 manejó bien el backend, pero para el frontend una ventana mayor habría permitido generar los 9 archivos en una sola respuesta sin perder cohesión entre ellos.

---

## 7. Enlace al repositorio

**Pendiente:** El repositorio se subirá a GitHub antes del 6 de julio de 2026 como repositorio público. Incluirá el código completo (backend + frontend), la especificación (`docs/SPEC.md`), esta bitácora (`SOUL.md`) y un `README.md` con instrucciones para ejecutar el proyecto localmente.

---

## NOTAS FINALES

### Resultados de pruebas

**Backend — Suite automática con requests (32/32 PASS):**

| Categoría | Pruebas | Resultado |
|-----------|---------|-----------|
| Health | 1 | ✅ |
| Registro (éxito, duplicado, 3× inválido) | 5 | ✅ |
| Login (éxito, credenciales incorrectas) | 2 | ✅ |
| Auth /me (con token, sin token, token inválido) | 3 | ✅ |
| Búsqueda (con q, sin filtros, por depto, paginación) | 4 | ✅ |
| Detalle (existente, inexistente) | 2 | ✅ |
| Facetas | 1 | ✅ |
| Bookmarks (crear, duplicado, 422, 401, listar, eliminar, 404) | 7 | ✅ |
| Saved Searches (crear, duplicado, 422, listar, ejecutar, eliminar, 404) | 7 | ✅ |
| **TOTAL** | **32** | **✅ 32/32** |

**Frontend — Verificación manual en navegador (15/15):**

| Funcionalidad | Resultado |
|--------------|-----------|
| Login/Register con pestañas y validación client-side | ✅ |
| Sidebar con filtros dinámicos desde API de facetas (33 departamentos, 8 modalidades, 6 estados) | ✅ |
| Búsqueda con resultados paginados y precios formateados en COP | ✅ |
| Vista detalle con 20+ campos + link externo a SECOP II | ✅ |
| Bookmarks: crear desde resultados, listar, eliminar con confirmación | ✅ |
| Guardar búsqueda desde topbar: captura filtros, pide nombre, POST a API | ✅ |
| Búsquedas guardadas: listar, ejecutar (redirige a search), eliminar | ✅ |
| Navbar responsive (toggle en mobile) | ✅ |
| Sidebar responsive (toggle en mobile) | ✅ |
| Logout y redirección automática en 401 | ✅ |
| Estados vacíos (sin resultados, sin bookmarks, sin búsquedas guardadas) | ✅ |
| Toast notifications para éxito/error | ✅ |
| Consola JavaScript: 0 errores | ✅ |
| Formato de moneda COP en resultados y detalle | ✅ |
| Fechas formateadas en español (es-CO) | ✅ |
| **TOTAL** | **✅ 15/15** |

### Lo que funcionó ✅

- **Backend:** 14 endpoints REST implementados y probados. 12 archivos Python, 1,502 líneas. 0 errores 500. Swagger UI en `/docs` completamente funcional.
- **Frontend:** 5 vistas funcionales. 9 archivos, 1,597 líneas HTML/CSS/JS. SPA con hash routing. 0 errores de JavaScript en consola.
- **Integración SECOP:** Datos reales fluyendo desde datos.gov.co. Búsquedas con cientos de resultados, filtros por departamento, modalidad, estado, fechas y cuantías funcionando correctamente.
- **Auth:** Registro, login, JWT, HTTPBearer, protección de rutas, expiración y renovación automática.
- **Caché:** Búsquedas cacheadas 5 minutos, facetas 24 horas. Reduce llamadas a SECOP y acelera la experiencia.
- **Calidad de código:** Sin errores 500 en backend. Sin errores de consola en frontend. 32/32 pruebas backend. 15/15 verificaciones frontend.

### Lo que quedó imperfecto o pendiente

- **README.md:** No se ha escrito aún. Es necesario para que los evaluadores puedan ejecutar el proyecto sin fricción.
- **Demo 5-7 min:** Falta grabar el video de demostración con el flujo completo de usuario.
- **Repositorio GitHub:** El código solo existe localmente. Hay que subirlo antes del 6 de julio.
- **Tests E2E automatizados:** Las pruebas de frontend son verificaciones manuales. No hay suite automatizada con Playwright o Cypress.
- **Manejo de errores de red:** Si SECOP está caído, el frontend muestra mensajes genéricos sin opción de reintento.
- **App Token de datos.gov.co:** No está configurado. El rate limit sin token (~1,000 req/h) es suficiente para desarrollo pero limitado para uso intensivo.

### Paradigma AI-First

Este proyecto se construyó **completamente bajo el paradigma AI-First**: cero líneas de código fueron escritas manualmente. Todo el código — backend (1,502 líneas Python), frontend (1,597 líneas HTML/CSS/JS), especificación (1,858 líneas), pruebas, configuración — fue generado, corregido y verificado exclusivamente a través de prompts dirigidos a Hermes usando DeepSeek V4 como modelo.

El rol humano se limitó a:
1. Definir qué construir (especificación funcional validada)
2. Formular prompts precisos y acotados ("modifica la línea X del archivo Y por Z")
3. Verificar resultados con pruebas automáticas (32 backend + 15 frontend)
4. Iterar sobre los errores encontrados (8 bugs corregidos en ~3 ciclos)

El tiempo total estimado de desarrollo fue de aproximadamente 6-8 horas de interacción con Hermes, repartidas en 3 sesiones entre el 1 y el 3 de julio de 2026.

---

*Documento generado el 4 de julio de 2026. Refleja fielmente el trabajo real realizado en el proyecto Portal de Convocatorias Públicas de Colombia.*
