# AI First - Resumen Ejecutivo y Técnico

**Autor:** Ruben Dario Jaramillo  
**Fecha:** 2026-07-03  
**Track:** DEV - Portal de Convocatorias Públicas

---

## 1. Resumen Ejecutivo

### Objetivo
Desarrollar el **Portal de Convocatorias Públicas de Colombia**, una aplicación web full-stack que permite buscar, filtrar y gestionar convocatorias de contratación pública desde SECOP II (datos.gov.co), con autenticación JWT, bookmarks y búsquedas guardadas.

### Estado actual: **Backend completo y probado. Frontend completo y verificado.**

- **Backend:** 14 endpoints REST implementados, 32/32 pruebas automáticas pasando, 0 errores 500.
- **Frontend:** SPA vanilla con 5 vistas (login/registro, búsqueda, detalle, bookmarks, búsquedas guardadas), verificado end-to-end en navegador.
- **Integración SECOP:** Datos reales desde datos.gov.co fluyendo correctamente (797+ resultados por búsqueda).

### Entregables generados

| Entregable | Estado | Archivos |
|-----------|--------|----------|
| Backend FastAPI | ✅ Completo | 12 archivos Python (~1,502 líneas) |
| Frontend SPA | ✅ Completo | 9 archivos (~1,519 líneas HTML/CSS/JS) |
| Especificación | ✅ Base | `docs/SPEC.md` (1,858 líneas) |
| Pruebas | ✅ 32/32 | Suite automática con requests |
| SOUL.md | ⬜ Pendiente | — |
| README.md | ⬜ Pendiente | — |
| Demo | ⬜ Pendiente | Guion + grabación |

---

## 2. Decisiones Técnicas

### Stack seleccionado

| Componente | Tecnología | Justificación |
|-----------|-----------|---------------|
| **Backend** | Python 3.12 + FastAPI | Rápido desarrollo, validación Pydantic, OpenAPI automático, async-capable |
| **Base de datos** | SQLite (SQLAlchemy ORM) | Cero configuración, portable, suficiente para el alcance del reto |
| **Auth** | JWT HS256 (python-jose) + bcrypt (passlib) | Estándar, sin dependencia externa de auth server |
| **SECOP** | httpx → Socrata Open Data API | Cliente HTTP moderno, timeout/retry, SoQL queries |
| **Frontend** | HTML5 + CSS3 + JavaScript vanilla | Sin frameworks, SPA con hash routing, fetch() nativo |
| **Dependencias** | 10 paquetes (ver `requirements.txt`) | Mínimas, todas estables |

### Arquitectura

```
Frontend (SPA vanilla, :3000)  →  Backend (FastAPI, :8000)  →  SECOP II (datos.gov.co)
       ↑                                  ↑
  localStorage (JWT)            SQLite (users, bookmarks, saved_searches)
```

- **Backend** actúa como proxy de SECOP: recibe filtros del portal → construye query SoQL → llama a datos.gov.co → transforma respuesta → retorna JSON normalizado.
- **Frontend** nunca llama directamente a SECOP (evita CORS, protege App Token).
- **Auth:** JWT en header `Authorization: Bearer <token>`, token almacenado en `localStorage`.
- **Cache:** Búsquedas cacheadas 5 min, facetas 24 h (en memoria del backend).

### Integraciones externas

- **datos.gov.co** (Socrata API): dataset `p6dx-8zbt` (~8.7M registros SECOP II). Rate limit ~1,000 req/h sin App Token. Sin token configurado en desarrollo.
- **Autenticación:** `HTTPBearer` (no OAuth2) — evita popup OAuth2 en Swagger UI y permite pegar el token Bearer directamente.

---

## 3. Avances y Evidencias

### 3.1 Backend: Endpoints implementados

| # | Método | Ruta | Auth | Estado |
|---|--------|------|------|--------|
| 1 | GET | `/health` | No | ✅ 200 |
| 2 | POST | `/api/auth/register` | No | ✅ 201/409/422 |
| 3 | POST | `/api/auth/login` | No | ✅ 200/401 |
| 4 | GET | `/api/auth/me` | JWT | ✅ 200/401 |
| 5 | GET | `/api/convocatorias/search` | Opcional | ✅ 200/422 |
| 6 | GET | `/api/convocatorias/{id}` | Opcional | ✅ 200/404 |
| 7 | GET | `/api/convocatorias/facetas` | No | ✅ 200 |
| 8 | POST | `/api/bookmarks` | JWT | ✅ 201/409/422 |
| 9 | GET | `/api/bookmarks` | JWT | ✅ 200 |
| 10 | DELETE | `/api/bookmarks/{id}` | JWT | ✅ 204/404 |
| 11 | POST | `/api/saved-searches` | JWT | ✅ 201/409/422 |
| 12 | GET | `/api/saved-searches` | JWT | ✅ 200 |
| 13 | GET | `/api/saved-searches/{id}/execute` | JWT | ✅ 200/404 |
| 14 | DELETE | `/api/saved-searches/{id}` | JWT | ✅ 204/404 |

### 3.2 Pruebas: 32/32 PASS (automáticas)

Suite ejecutada con `requests` desde Python, cubriendo todos los endpoints:

| Categoría | Pruebas | Resultado |
|-----------|---------|-----------|
| Health | 1 | ✅ |
| Register (éxito, duplicado, 3× inválido) | 5 | ✅ |
| Login (éxito + token, wrong password) | 2 | ✅ |
| Auth /me (con token, sin token, token inválido) | 3 | ✅ |
| Search (con q, sin filtros, por depto, paginación) | 4 | ✅ |
| Detalle (existente, inexistente) | 2 | ✅ |
| Facetas | 1 | ✅ |
| Bookmarks (crear, duplicado, 422, 401, listar, eliminar, ya eliminado) | 7 | ✅ |
| Saved Searches (crear, duplicado, 422, listar, ejecutar, eliminar, ya eliminado) | 7 | ✅ |

### 3.3 Bugs encontrados y corregidos

| # | Bug | Causa | Archivo | Fix |
|---|-----|-------|---------|-----|
| 1 | `password cannot be longer than 72 bytes` (500) | bcrypt limita a 72 bytes, pero `hash_password` no truncaba | `auth.py` | `password[:72]` en `hash_password` y `verify_password` |
| 2 | `max_length=128` permitía passwords >72 chars | Pydantic validaba 128, bcrypt rechazaba | `schemas.py` | `max_length=72` |
| 3 | `AttributeError: 'NoneType' has no 'rsplit'` (500) | `token=None` llegaba a `jwt.decode` sin validar | `auth.py` | Guard `if token is None` antes de `decode_access_token` |
| 4 | Swagger UI mostraba popup OAuth2 en vez de campo Bearer | `OAuth2PasswordBearer` fuerza UI OAuth2 | `auth.py` | Cambiado a `HTTPBearer` con `HTTPAuthorizationCredentials` |
| 5 | `GET /api/convocatorias/noexiste` devolvía 200 en vez de 404 | `_build_soql` ignoraba el `$where` raw | `services/secop.py` | 4 líneas para preservar `$where` en `where_clauses` |
| 6 | `GET /api/convocatorias/facetas` devolvía 404 | `/{proceso_id}` capturaba "facetas" como ID | `routers/convocatorias.py` | Movida ruta `/facetas` antes de `/{proceso_id}` |
| 7 | `email-validator` faltaba como dependencia | Pydantic `EmailStr` requiere `email-validator` | `requirements.txt` | Agregado `email-validator` |

### 3.4 Frontend

**5 vistas implementadas, verificadas end-to-end en navegador:**

1. **Login/Register** — Pestañas, validación client-side, redirección post-login, manejo de errores.
2. **Search** — Sidebar con filtros cargados dinámicamente desde `/api/convocatorias/facetas` (33 departamentos, 8 modalidades, 6 estados). Resultados paginados con tarjetas (entidad, depto, modalidad, precio formateado COP, estado). Botón "Guardar/Quitar bookmark" inline.
3. **Detail** — 20 campos renderizados, link externo a SECOP II, valores monetarios formateados, fechas en español.
4. **Bookmarks** — Listar con datos frescos de SECOP, eliminar con confirmación, estado "no disponible" para convocatorias eliminadas de SECOP.
5. **Saved Searches** — Listar, ejecutar (redirige a búsqueda con filtros precargados), eliminar.

### 3.5 Evidencia visual (logs de pruebas)

```
======================================================================
                       FINAL TEST REPORT
======================================================================
  ✓ 01 health 200
  ✓ 02 register 201
  ... (32 líneas) ...
  ✓ 32 ss del 404
----------------------------------------------------------------------
  TOTAL: 32  |  ✓ PASS: 32  |  ✗ FAIL: 0  |  ⚠ ERROR: 0
======================================================================
```

---

## 4. Aprendizajes

### Lo que funcionó bien

- **FastAPI + Pydantic:** Validación automática de requests eliminó toda una clase de bugs. Los modelos Pydantic actuaron como contrato vivo entre frontend y backend.
- **Pruebas automáticas iterativas:** Ejecutar → fallar → leer error → corregir fuente → re-ejecutar. Este ciclo (3 iteraciones) permitió encontrar y arreglar 7 bugs sin debugging manual.
- **Vanilla JS SPA:** Sin frameworks, el frontend quedó en ~1,000 líneas de JS. Hash routing con `hashchange` fue simple y efectivo. `fetch()` nativo cubrió todo.
- **HTTPBearer sobre OAuth2PasswordBearer:** Cambio pequeño (5 líneas) que resolvió un problema grande de UX en Swagger UI y simplificó el contrato de auth.
- **Prompting directo:** Las instrucciones claras y específicas ("modifica este archivo, cambia esta línea, no toques nada más") produjeron los resultados más precisos.

### Dificultades encontradas

| Dificultad | Solución |
|-----------|----------|
| bcrypt 72-byte limit → 500 en registro | Truncar `password[:72]` + bajar `max_length` de 128 a 72 |
| `OAuth2PasswordBearer` → popup confuso en Swagger | Migrar a `HTTPBearer` |
| SECOP API ignoraba `$where` por ID → IDs inexistentes devolvían datos | Parchear `_build_soql` para preservar `$where` raw |
| Orden de rutas FastAPI → `/facetas` capturada por `/{proceso_id}` | Mover ruta literal antes de ruta con path param |
| `email-validator` no instalado → `EmailStr` fallaba | Agregar a `requirements.txt` |

### Lecciones AI-First

- **Iterar con pruebas es más rápido que debuggear:** 32 pruebas automáticas revelaron 7 bugs en ~30 minutos. Sin pruebas, cada bug habría requerido un ciclo manual de "abrir Swagger → probar → leer traceback → adivinar".
- **Cambios pequeños y específicos:** Los prompts que pedían "modifica la línea X del archivo Y para hacer Z" fueron los más exitosos. Los prompts amplios ("arregla la autenticación") requerían más ciclos.
- **El frontend fue más directo que el backend:** Una vez que el backend pasó 32/32 pruebas, el frontend se generó en un solo prompt con 0 bugs de integración. Tener una API probada es el mejor contrato para el frontend.

---

## 5. Bloqueos y Pendientes

### Sin bloqueos activos

Todos los errores 500 fueron resueltos. No hay endpoints rotos. El frontend consume el backend sin errores.

### Pendientes (4-6 julio)

| Tarea | Prioridad | Estimación |
|-------|-----------|------------|
| **SOUL.md** — Documentar proceso, decisiones, herramientas AI usadas | 🔴 Alta | 2-3 h |
| **README.md** — Instrucciones para ejecutar el proyecto localmente | 🔴 Alta | 1 h |
| **Guion de demo** — 5-7 min: flujo login → búsqueda → detalle → bookmark → saved search | 🔴 Alta | 1-2 h |
| **Grabación de demo** | 🔴 Alta | 1 h |
| **Subir a GitHub** — Repositorio público con los 3 entregables | 🟡 Media | 30 min |
| **Mejoras estéticas frontend** (pulido visual) | 🟢 Baja | 1-2 h |
| **Añadir botón "Guardar búsqueda" en search.js** (ya está en el backend, falta UI) | 🟢 Baja | 1 h |

### Riesgos

| Riesgo | Mitigación |
|--------|-----------|
| SECOP API rate limit (1,000 req/h sin token) | No es problema en desarrollo. Para demo, el cache de 5 min reduce llamadas. |
| Tiempo ajustado (quedan 3-4 días) | Backend y frontend ya están funcionales. Solo falta documentación y demo. |
| Dependencia de datos externos | Las facetas tienen fallback estático. Si SECOP no responde, la app sigue funcionando con datos cacheados. |

---

## 6. Próximos Pasos

### Plan día a día

| Día | Objetivo |
|-----|----------|
| **Viernes 4 julio** | Escribir SOUL.md (proceso, herramientas, aprendizajes). Preparar guion de demo. Subir repo a GitHub. |
| **Sábado 5 julio** | Escribir README.md. Ensayar demo. Pulir frontend si hay tiempo. |
| **Domingo 6 julio** | Última revisión de entregables. Prueba completa final. Ajustes de guion. |
| **Lunes 7 julio** | Demo day. Presentación 5-7 min con el flujo completo. |

### Estructura de la demo (5-7 min)

1. **(1 min)** Contexto: Portal de Convocatorias Públicas, qué hace, por qué.
2. **(1 min)** Arquitectura: Backend FastAPI + Frontend vanilla + SECOP II.
3. **(3 min)** Demo en vivo:
   - Registro → Login
   - Búsqueda con filtros (datos reales de SECOP)
   - Vista de detalle + link a SECOP II
   - Guardar bookmark, ver en lista, eliminar
   - Crear búsqueda guardada, ejecutarla
4. **(1-2 min)** Lecciones aprendidas, herramientas usadas, proceso AI-First.

---

## 7. Enlace a Entregables

| Entregable | Estado | Ubicación |
|-----------|--------|-----------|
| **Repositorio** | ⬜ Pendiente de subir | GitHub (por crear) |
| **Código backend** | ✅ | `portal-convocatorias/backend/` (12 archivos, 1,502 líneas) |
| **Código frontend** | ✅ | `portal-convocatorias/frontend/` (9 archivos, 1,519 líneas) |
| **Especificación** | ✅ | `docs/SPEC.md` (1,858 líneas) |
| **SOUL.md** | ⬜ En proceso | `docs/SOUL.md` |
| **README.md** | ⬜ Pendiente | `README.md` |
| **Demo** | ⬜ En preparación | Guion + grabación |

---

*Documento generado el 3 de julio de 2026 a las ~16:30 COT. Refleja el estado real del proyecto al cierre de la sesión de trabajo.*
