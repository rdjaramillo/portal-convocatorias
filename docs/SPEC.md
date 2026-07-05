# Portal de Convocatorias Públicas de Colombia — Especificación Funcional Detallada

> **Versión:** 2.0 — Especificación funcional completa  
> **Stack:** Python 3.12+ / FastAPI / SQLite / HTML+CSS+JS vanilla  
> **Fuente de datos:** SECOP II (datos.gov.co — Socrata Open Data API)  
> **Auth:** JWT HS256, 24h expiry, bcrypt para contraseñas

---

## Tabla de Contenidos

1. [Fuente de Datos: SECOP II](#1-fuente-de-datos-secop-ii)
2. [Modelo de Datos Local (SQLite)](#2-modelo-de-datos-local-sqlite)
3. [Reglas de Negocio](#3-reglas-de-negocio)
4. [Integración con SECOP](#4-integración-con-secop)
5. [API REST — Especificación Completa](#5-api-rest--especificación-completa)
   - 5.1 [Health](#51-health)
   - 5.2 [Autenticación](#52-autenticación)
   - 5.3 [Convocatorias](#53-convocatorias)
   - 5.4 [Bookmarks](#54-bookmarks)
   - 5.5 [Búsquedas Guardadas](#55-búsquedas-guardadas)
6. [Modelo de Errores](#6-modelo-de-errores)
7. [Seguridad](#7-seguridad)
8. [Estructura del Proyecto](#8-estructura-del-proyecto)
9. [Configuración](#9-configuración)
10. [Dependencias](#10-dependencias)
11. [Flujos de Usuario](#11-flujos-de-usuario)
12. [Plan de Implementación](#12-plan-de-implementación)
13. [Riesgos y Mitigaciones](#13-riesgos-y-mitigaciones)

---

## 1. Fuente de Datos: SECOP II

### 1.1 Dataset Principal

| Propiedad | Valor |
|---|---|
| **Dataset ID** | `p6dx-8zbt` |
| **Nombre** | SECOP II - Procesos de Contratación |
| **Registros** | ~8.700.000 |
| **Endpoint** | `https://www.datos.gov.co/resource/p6dx-8zbt.json` |
| **API** | Socrata Open Data API v2.1 (SoQL) |
| **Método** | GET |
| **Formato respuesta** | JSON array |
| **Autenticación** | Ninguna (opcional: App Token para mayor rate limit) |

### 1.2 Dataset Complementario (Contratos Adjudicados)

| Propiedad | Valor |
|---|---|
| **Dataset ID** | `jbjy-vk9h` |
| **Nombre** | SECOP II - Contratos Electrónicos |
| **Registros** | ~5.700.000 |
| **Endpoint** | `https://www.datos.gov.co/resource/jbjy-vk9h.json` |
| **Uso** | Enriquecer detalle de convocatorias ya adjudicadas |

### 1.3 Campos del Dataset de Procesos

Cada registro del endpoint `p6dx-8zbt` contiene los siguientes campos. Se indica cuáles expone el portal y cómo se mapean.

| # | Campo API (SoQL) | Tipo Socrata | Campo Portal | Tipo Portal | Filtrable | Descripción |
|---|---|---|---|---|---|---|
| 1 | `id_del_proceso` | text | `id` | string | — | ID único. Formato: `CO1.REQ.` seguido de 7 dígitos |
| 2 | `nombre_del_procedimiento` | text | `titulo` | string | Búsqueda texto | Título de la convocatoria |
| 3 | `descripci_n_del_procedimiento` | text | `descripcion` | string | Búsqueda texto | Descripción detallada |
| 4 | `entidad` | text | `entidad` | string | — | Nombre de la entidad contratante |
| 5 | `nit_entidad` | text | `nit_entidad` | string | — | NIT de la entidad |
| 6 | `departamento_entidad` | text | `departamento` | string | Sí (exacto) | 33 departamentos + Bogotá DC |
| 7 | `ciudad_entidad` | text | `ciudad` | string | — | Ciudad/Municipio |
| 8 | `ordenentidad` | text | `orden` | string | — | Nacional / Territorial |
| 9 | `modalidad_de_contratacion` | text | `modalidad` | string | Sí (exacto) | Ej: Licitación pública, Mínima cuantía |
| 10 | `estado_del_procedimiento` | text | `estado` | string | Sí (exacto) | Publicado, Seleccionado, Evaluación, Cancelado, Abierto, Borrador |
| 11 | `fase` | text | `fase` | string | — | Fase actual del proceso |
| 12 | `precio_base` | number | `precio_base` | integer (COP) | Sí (rango) | Presupuesto base en pesos colombianos |
| 13 | `fecha_de_publicacion_del` | calendar_date | `fecha_publicacion` | date (ISO) | Sí (rango) | Fecha de publicación inicial |
| 14 | `urlproceso` | url | `url_secop` | string (URL) | — | Link al detalle en SECOP.gov.co |
| 15 | `adjudicado` | text | `adjudicado` | boolean | Sí (SI/NO) | Indica si el proceso fue adjudicado |
| 16 | `valor_total_adjudicacion` | number | `valor_adjudicado` | integer (COP) | — | Valor total adjudicado |
| 17 | `nombre_del_proveedor` | text | `proveedor` | string | — | Nombre del proveedor adjudicado |
| 18 | `nit_del_proveedor_adjudicado` | text | `nit_proveedor` | string | — | NIT del proveedor |
| 19 | `tipo_de_contrato` | text | `tipo_contrato` | string | — | Tipo de contrato |
| 20 | `codigo_principal_de_categoria` | text | `categoria_unspsc` | string | — | Código UNSPSC |
| 21 | `duracion` | number | `duracion` | integer | — | Duración numérica |
| 22 | `unidad_de_duracion` | text | `unidad_duracion` | string | — | Unidad: día(s), mes(es), año(s) |
| 23 | `numero_de_lotes` | number | `lotes` | integer | — | Cantidad de lotes |
| 24 | `proveedores_invitados` | number | `proveedores_invitados` | integer | — | Cantidad de proveedores invitados |
| 25 | `codigo_entidad` | number | `codigo_entidad` | integer | — | Código de la entidad |
| 26 | `id_adjudicacion` | text | `id_adjudicacion` | string | — | ID de la adjudicación |
| 27 | `id_del_portafolio` | text | `id_portafolio` | string | — | ID del portafolio |
| 28 | `fecha_de_ultima_publicaci` | calendar_date | `fecha_ultima_actualizacion` | date (ISO) | — | Última modificación |
| 29 | `fecha_adjudicacion` | calendar_date | `fecha_adjudicacion` | date (ISO) | — | Fecha de adjudicación |
| 30 | `estado_de_apertura_del_proceso` | text | `estado_apertura` | string | — | Estado de apertura |
| 31 | `categorias_adicionales` | text | `categorias_adicionales` | string | — | Códigos UNSPSC adicionales |
| 32 | `subtipo_de_contrato` | text | `subtipo_contrato` | string | — | Subtipo del contrato |

### 1.4 Capacidades SoQL Relevantes

```sql
-- Búsqueda full-text (busca en todos los campos de texto indexados)
$q=construccion+colegio

-- Filtro exacto
$where=departamento_entidad='Antioquia'

-- Filtro numérico (rango)
$where=precio_base >= 50000000 AND precio_base <= 500000000

-- Filtro por fecha (rango)
$where=fecha_de_publicacion_del >= '2025-01-01T00:00:00'

-- Múltiples condiciones (AND lógico)
$where=departamento_entidad='Antioquia' AND modalidad_de_contratacion='Licitación pública'

-- Ordenamiento
$order=fecha_de_publicacion_del DESC
$order=precio_base ASC

-- Selección de columnas (reduce payload)
$select=id_del_proceso,nombre_del_procedimiento,entidad,precio_base,departamento_entidad

-- Paginación
$limit=50&$offset=100

-- Conteo (para totales de paginación)
$select=count(*)
```

### 1.5 Rate Limiting de datos.gov.co

| Escenario | Límite | Ventana |
|---|---|---|
| Sin App Token (IP-based) | ~1.000 requests | Por hora |
| Con App Token (token-based) | ~1.000 requests | Por hora |
| Con App Token + usuario autenticado | Mayor (no documentado) | Por hora |

**App Token:** Se obtiene gratis en `datos.gov.co` → Perfil → API Key. Se envía como header HTTP `X-App-Token: <token>`.

---

## 2. Modelo de Datos Local (SQLite)

### 2.1 Diagrama Entidad-Relación

```
┌──────────────┐       ┌──────────────────┐       ┌─────────────────────┐
│    users     │       │    bookmarks      │       │   saved_searches    │
├──────────────┤       ├──────────────────┤       ├─────────────────────┤
│ id (PK)      │──┐    │ id (PK)          │       │ id (PK)             │
│ email (UQ)   │  │    │ user_id (FK)     │──┐    │ user_id (FK)        │──┐
│ name         │  ├───<│ proceso_id       │  │    │ name                │  │
│ password     │  │    │ nota (nullable)  │  │    │ query_json          │  │
│ created_at   │  │    │ created_at       │  ├───<│ notify              │  ├───<
│ updated_at   │  │    └──────────────────┘  │    │ created_at          │  │
└──────────────┘  │                          │    └─────────────────────┘  │
                  │                          │                             │
       ┌──────────┘                          └─────────────────────────────┘
       │ FK: user_id → users(id) ON DELETE CASCADE
       └── Ambas tablas hijas usan integridad referencial
```

### 2.2 Tabla `users`

```sql
CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT    NOT NULL,
    name        TEXT    NOT NULL,
    password    TEXT    NOT NULL,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email);
```

**Reglas y restricciones:**

| Campo | Tipo | Restricción | Validación |
|---|---|---|---|
| `id` | INTEGER | PK, autoincrement | Generado por SQLite |
| `email` | TEXT | NOT NULL, UNIQUE | Formato email válido (regex), máximo 254 caracteres, almacenado en minúsculas |
| `name` | TEXT | NOT NULL | 1-100 caracteres, trimmed |
| `password` | TEXT | NOT NULL | Hash bcrypt (nunca el texto plano). Longitud del hash: 60 caracteres |
| `created_at` | TEXT | NOT NULL, DEFAULT now | ISO 8601 (`YYYY-MM-DD HH:MM:SS` en UTC) |
| `updated_at` | TEXT | NOT NULL, DEFAULT now | ISO 8601, actualizado en cada modificación del registro |

### 2.3 Tabla `bookmarks`

```sql
CREATE TABLE IF NOT EXISTS bookmarks (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    proceso_id  TEXT    NOT NULL,
    nota        TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, proceso_id)
);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);
```

**Reglas y restricciones:**

| Campo | Tipo | Restricción | Validación |
|---|---|---|---|
| `id` | INTEGER | PK, autoincrement | Generado por SQLite |
| `user_id` | INTEGER | NOT NULL, FK → users(id) | Debe existir en users |
| `proceso_id` | TEXT | NOT NULL | Debe coincidir con el formato `CO1.REQ.` seguido de 7 dígitos, o `CO1.BDOS.` |
| `nota` | TEXT | NULLABLE | Máximo 500 caracteres |
| `created_at` | TEXT | NOT NULL, DEFAULT now | ISO 8601 |
| `(user_id, proceso_id)` | — | UNIQUE | Un usuario no puede guardar la misma convocatoria dos veces |

### 2.4 Tabla `saved_searches`

```sql
CREATE TABLE IF NOT EXISTS saved_searches (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    name        TEXT    NOT NULL,
    query_json  TEXT    NOT NULL,
    notify      INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE(user_id, name)
);

CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON saved_searches(user_id);
```

**Reglas y restricciones:**

| Campo | Tipo | Restricción | Validación |
|---|---|---|---|
| `id` | INTEGER | PK, autoincrement | Generado por SQLite |
| `user_id` | INTEGER | NOT NULL, FK → users(id) | Debe existir en users |
| `name` | TEXT | NOT NULL | 1-100 caracteres, trimmed |
| `query_json` | TEXT | NOT NULL | JSON válido con la estructura `SavedSearchQuery` (ver abajo) |
| `notify` | INTEGER | NOT NULL, DEFAULT 0 | 0 (sin notificación) o 1 (notificar — reservado para fase futura) |
| `created_at` | TEXT | NOT NULL, DEFAULT now | ISO 8601 |
| `(user_id, name)` | — | UNIQUE | No puede haber dos búsquedas con el mismo nombre para el mismo usuario |

### 2.5 Estructura `SavedSearchQuery` (query_json)

```json
{
  "q": "string | null",
  "departamento": "string | null",
  "modalidad": "string | null",
  "estado": "string | null",
  "precio_min": "integer | null",
  "precio_max": "integer | null",
  "fecha_desde": "string | null  (YYYY-MM-DD)",
  "fecha_hasta": "string | null  (YYYY-MM-DD)",
  "adjudicado": "string | null  ('SI' | 'NO')",
  "orden": "string  (default: 'fecha_desc')"
}
```

**Reglas de validación para `query_json`:**

- `q`: Si se proporciona, string no vacío, máximo 200 caracteres
- `departamento`: Si se proporciona, debe ser uno de los 34 valores válidos (ver sección 5.3.3)
- `modalidad`: Si se proporciona, string no vacío
- `estado`: Si se proporciona, uno de: `Publicado`, `Seleccionado`, `Evaluación`, `Cancelado`, `Abierto`, `Borrador`
- `precio_min`, `precio_max`: Si se proporcionan, enteros positivos. Si ambos se proporcionan, `precio_min <= precio_max`
- `fecha_desde`, `fecha_hasta`: Si se proporcionan, formato `YYYY-MM-DD` válido. Si ambas, `fecha_desde <= fecha_hasta`
- `adjudicado`: Si se proporciona, exactamente `"SI"` o `"NO"`
- `orden`: String, uno de: `fecha_desc`, `fecha_asc`, `precio_desc`, `precio_asc`. Default: `fecha_desc`
- Al menos un filtro debe ser no-nulo (no se permiten búsquedas vacías)

---

## 3. Reglas de Negocio

### 3.1 Autenticación y Autorización

| ID | Regla | Descripción |
|---|---|---|
| AUTH-001 | Email único | No puede existir dos usuarios con el mismo email (case-insensitive) |
| AUTH-002 | Email normalizado | Al registrarse, el email se convierte a minúsculas y se trimmea |
| AUTH-003 | Contraseña mínima | Mínimo 8 caracteres |
| AUTH-004 | Hash bcrypt | Las contraseñas NUNCA se almacenan en texto plano. Se usa bcrypt con 12 rondas |
| AUTH-005 | Token JWT | Al hacer login exitoso, se genera un JWT HS256 con payload `{sub, email, exp}` |
| AUTH-006 | Expiración token | 24 horas desde emisión (configurable) |
| AUTH-007 | Token en header | El JWT se envía como `Authorization: Bearer <token>` |
| AUTH-008 | Endpoints opcionales | `/convocatorias` y `/convocatorias/{id}` aceptan usuario anónimo y autenticado |
| AUTH-009 | Endpoints protegidos | `/bookmarks`, `/saved-searches`, `/auth/me` requieren JWT válido |
| AUTH-010 | Token expirado | Si el JWT expiró, se retorna 401 con mensaje "Token expirado" |
| AUTH-011 | Token inválido | Si el JWT está malformado o la firma no coincide, se retorna 401 con mensaje "Token inválido" |

### 3.2 Convocatorias

| ID | Regla | Descripción |
|---|---|---|
| CONV-001 | Búsqueda con filtros | Se requiere al menos un filtro no vacío para ejecutar búsqueda. No se permite listar sin filtros |
| CONV-002 | Límite de resultados | Máximo 50 resultados por página (page_size fijo) |
| CONV-003 | Paginación máxima | El offset máximo está limitado por la API SECOP (típicamente 50.000 registros). Si `page * 50 > 50000`, se retorna 422 |
| CONV-004 | Orden por defecto | Si no se especifica `orden`, se ordena por `fecha_desc` (más recientes primero) |
| CONV-005 | Texto de búsqueda | El parámetro `q` se sanitiza: se trimmea, se escapan caracteres especiales de SoQL, máximo 200 caracteres |
| CONV-006 | Traducción de campos | El backend traduce los nombres de campo snake_case de SECOP a camelCase/snake_case del portal |
| CONV-007 | Valores monetarios | Los valores en COP se retornan como enteros (sin decimales) |
| CONV-008 | Fechas ISO | Las fechas se retornan en formato `YYYY-MM-DD` (sin hora) |
| CONV-009 | Enlace externo | Cada convocatoria incluye la URL original de SECOP para ver el proceso completo |
| CONV-010 | Adjudicado como booleano | Internamente SECOP usa "SI"/"NO" (texto). El portal lo expone como booleano (`true`/`false`) |

### 3.3 Bookmarks

| ID | Regla | Descripción |
|---|---|---|
| BM-001 | Unicidad | Un usuario no puede guardar la misma convocatoria dos veces. Si se intenta, se retorna 409 |
| BM-002 | Validación de proceso_id | El `proceso_id` debe tener formato válido: `CO1.REQ.` + 7 dígitos o `CO1.BDOS.` + 7 dígitos |
| BM-003 | Nota opcional | El campo `nota` es opcional. Si se envía, máximo 500 caracteres |
| BM-004 | Datos frescos | Al listar bookmarks, se consulta la API SECOP en tiempo real para obtener datos actualizados de cada convocatoria |
| BM-005 | Convocatoria eliminada | Si una convocatoria bookmarkeada ya no existe en SECOP, se muestra con estado `"no_disponible": true` y los datos que se tengan del último fetch |
| BM-006 | Cascada | Si se elimina un usuario, se eliminan todos sus bookmarks (ON DELETE CASCADE) |
| BM-007 | Límite bookmarks | Máximo 500 bookmarks por usuario. Si se excede, retorna 422 |

### 3.4 Búsquedas Guardadas

| ID | Regla | Descripción |
|---|---|---|
| SS-001 | Nombre único por usuario | El nombre de la búsqueda debe ser único para ese usuario |
| SS-002 | Query JSON válido | `query_json` debe ser un JSON válido que cumpla con la estructura `SavedSearchQuery` (sección 2.5) |
| SS-003 | Al menos un filtro | El `query_json` debe contener al menos un filtro no nulo |
| SS-004 | Límite búsquedas | Máximo 50 búsquedas guardadas por usuario |
| SS-005 | Notificaciones deshabilitadas | El campo `notify` se acepta pero no tiene efecto en esta fase (funcionalidad futura) |

---

## 4. Integración con SECOP

### 4.1 Arquitectura de Integración

```
┌──────────┐     HTTP/JSON      ┌──────────────┐     HTTPS/JSON     ┌─────────────────┐
│ Frontend │ ──────────────────> │   Backend    │ ─────────────────> │  datos.gov.co   │
│ (SPA)    │ <────────────────── │  (FastAPI)   │ <───────────────── │  (Socrata API)  │
└──────────┘                     └──────────────┘                    └─────────────────┘
                                        │
                                        │ SQL
                                        ▼
                                 ┌──────────┐
                                 │  SQLite  │
                                 │  (local) │
                                 └──────────┘
```

- El frontend NUNCA llama directamente a datos.gov.co (evita CORS, protege el App Token)
- El backend es un proxy: recibe parámetros del portal → construye query SoQL → llama a SECOP → transforma respuesta → retorna al frontend
- SQLite solo almacena datos de usuarios, bookmarks y búsquedas guardadas

### 4.2 Construcción de URLs SECOP

El servicio `secop_service.py` toma los parámetros de búsqueda del portal y construye la URL de Socrata:

```python
BASE_URL = "https://www.datos.gov.co/resource/p6dx-8zbt.json"

# 1. Construir $select (solo los campos que necesita el portal)
SELECT_FIELDS = [
    "id_del_proceso", "nombre_del_procedimiento",
    "descripci_n_del_procedimiento", "entidad", "nit_entidad",
    "departamento_entidad", "ciudad_entidad", "ordenentidad",
    "modalidad_de_contratacion", "estado_del_procedimiento", "fase",
    "precio_base", "fecha_de_publicacion_del", "fecha_de_ultima_publicaci",
    "urlproceso", "adjudicado", "valor_total_adjudicacion",
    "nombre_del_proveedor", "nit_del_proveedor_adjudicado",
    "tipo_de_contrato", "codigo_principal_de_categoria",
    "duracion", "unidad_de_duracion", "numero_de_lotes",
    "proveedores_invitados", "codigo_entidad", "id_adjudicacion",
    "id_del_portafolio"
]

# 2. Construir $where combinando filtros con AND
# 3. Agregar $q si hay búsqueda de texto
# 4. Agregar $order, $limit, $offset
```

### 4.3 Mapeo de Filtros Portal → SoQL

| Parámetro Portal | Operador SoQL | Ejemplo de cláusula |
|---|---|---|
| `departamento=Antioquia` | `=` | `departamento_entidad='Antioquia'` |
| `modalidad=Licitación pública` | `=` | `modalidad_de_contratacion='Licitación pública'` |
| `estado=Publicado` | `=` | `estado_del_procedimiento='Publicado'` |
| `precio_min=50000000` | `>=` | `precio_base >= 50000000` |
| `precio_max=500000000` | `<=` | `precio_base <= 500000000` |
| `fecha_desde=2025-01-01` | `>=` | `fecha_de_publicacion_del >= '2025-01-01T00:00:00'` |
| `fecha_hasta=2025-06-30` | `<=` | `fecha_de_publicacion_del <= '2025-06-30T00:00:00'` |
| `adjudicado=SI` | `=` | `adjudicado='SI'` |
| `q=construccion+colegio` | `$q=` | `$q=construccion colegio` (param separado, no en $where) |

### 4.4 Estrategia de Caché

| Tipo | Mecanismo | TTL | Scope |
|---|---|---|---|
| **Cache de búsquedas** | Diccionario en memoria: `{(query_hash): (timestamp, result)}` | 5 minutos | Por instancia del backend |
| **Cache de facetas** | Variable global en memoria | 24 horas | Por instancia del backend |
| **Cache de detalle** | No se cachea (se consulta siempre fresco) | N/A | N/A |

**Algoritmo de cache de búsquedas:**

1. Calcular `cache_key = sha256(query_string_completa)`
2. Si `cache_key` existe y `now - timestamp < 300s` → retornar cache
3. Si no → consultar SECOP → guardar en cache → retornar
4. El cache se limpia periódicamente de entradas expiradas (cada 100 búsquedas o cada 10 minutos)

**Invalidación manual:** Endpoint `POST /admin/cache/clear` (protegido, solo para desarrollo) limpia todo el cache.

### 4.5 Manejo de Errores de SECOP

| Error SECOP | Código HTTP | Respuesta al frontend |
|---|---|---|
| Timeout (>10s) | 504 | `{"error": "secop_timeout", "detail": "La consulta a SECOP excedió el tiempo límite"}` |
| 429 (rate limit) | 503 | `{"error": "secop_rate_limited", "detail": "Límite de consultas alcanzado. Intente de nuevo en unos minutos"}` |
| 5xx (error servidor) | 502 | `{"error": "secop_unavailable", "detail": "El servicio SECOP no está disponible en este momento"}` |
| 4xx (bad request) | 422 | `{"error": "secop_bad_request", "detail": "Error en los parámetros de búsqueda: <detalle>"}` |
| Conexión rechazada | 502 | `{"error": "secop_unreachable", "detail": "No se pudo conectar al servicio SECOP"}` |
| Respuesta malformada | 502 | `{"error": "secop_bad_response", "detail": "SECOP retornó una respuesta inesperada"}` |

**Política de reintentos:** 2 reintentos con exponential backoff (1s, 2s) para errores 5xx y de conexión. No se reintenta para 4xx ni 429.

---

## 5. API REST — Especificación Completa

**Base URL:** `http://localhost:8000/api/v1`  
**Content-Type:** `application/json` para requests y responses  
**Charset:** UTF-8

### 5.1 Health

#### `GET /health`

Verifica que el servidor, la base de datos y la API SECOP estén operativos.

**Autenticación:** No requerida  
**Rate limit:** Ilimitado

**Response `200 OK`:**
```json
{
  "status": "ok",
  "timestamp": "2026-07-02T14:30:00Z",
  "services": {
    "database": "connected",
    "secop_api": "reachable"
  },
  "version": "1.0.0"
}
```

**Response `503 Service Unavailable`** (si SECOP no responde):
```json
{
  "status": "degraded",
  "timestamp": "2026-07-02T14:30:00Z",
  "services": {
    "database": "connected",
    "secop_api": "unreachable"
  },
  "version": "1.0.0"
}
```

---

### 5.2 Autenticación

#### `POST /api/v1/auth/register`

Registra un nuevo usuario en el sistema.

**Autenticación:** No requerida  
**Rate limit:** 5 requests/minuto por IP (ventana deslizante)

**Request Body:**
```json
{
  "email": "juan.perez@example.com",
  "name": "Juan Pérez",
  "password": "MiClaveSegura2025"
}
```

| Campo | Tipo | Requerido | Validación |
|---|---|---|---|
| `email` | string | Sí | Formato email válido (RFC 5322 simplificado), máximo 254 caracteres. Se almacena en minúsculas |
| `name` | string | Sí | 1-100 caracteres, se trimmea |
| `password` | string | Sí | Mínimo 8 caracteres, máximo 128 |

**Response `201 Created`:**
```json
{
  "id": 1,
  "email": "juan.perez@example.com",
  "name": "Juan Pérez",
  "created_at": "2026-07-02T14:30:00Z"
}
```

**Response `409 Conflict`** (email ya registrado):
```json
{
  "error": "email_exists",
  "detail": "Ya existe un usuario registrado con el email juan.perez@example.com"
}
```

**Response `422 Unprocessable Entity`** (validación):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "password",
      "message": "La contraseña debe tener al menos 8 caracteres"
    }
  ]
}
```

**Response `429 Too Many Requests`** (rate limit):
```json
{
  "error": "rate_limit",
  "detail": "Demasiados intentos de registro. Intente de nuevo en 1 minuto",
  "retry_after_seconds": 45
}
```

---

#### `POST /api/v1/auth/login`

Autentica un usuario y retorna un token JWT.

**Autenticación:** No requerida  
**Rate limit:** 10 requests/minuto por IP

**Request Body:**
```json
{
  "username": "juan.perez@example.com",
  "password": "MiClaveSegura2025"
}
```

| Campo | Tipo | Requerido | Notas |
|---|---|---|---|
| `username` | string | Sí | El email del usuario (FastAPI OAuth2PasswordRequestForm usa `username`) |
| `password` | string | Sí | Contraseña en texto plano (se compara contra hash bcrypt) |

**Response `200 OK`:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImVtYWlsIjoianVhbi5wZXJlekBleGFtcGxlLmNvbSIsImV4cCI6MTc1MTQ3MDgwMH0.abc123def456ghi789",
  "token_type": "bearer",
  "expires_in": 86400,
  "user": {
    "id": 1,
    "email": "juan.perez@example.com",
    "name": "Juan Pérez"
  }
}
```

**Response `401 Unauthorized`:**
```json
{
  "error": "invalid_credentials",
  "detail": "Email o contraseña incorrectos"
}
```

**Response `422 Unprocessable Entity`:**
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "username",
      "message": "El email es obligatorio"
    }
  ]
}
```

---

#### `GET /api/v1/auth/me`

Retorna el perfil del usuario autenticado.

**Autenticación:** Requerida (JWT)  
**Rate limit:** Ilimitado

**Headers:**
```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

**Response `200 OK`:**
```json
{
  "id": 1,
  "email": "juan.perez@example.com",
  "name": "Juan Pérez",
  "created_at": "2026-07-01T10:00:00Z",
  "stats": {
    "bookmarks_count": 12,
    "saved_searches_count": 3
  }
}
```

**Response `401 Unauthorized`:**
```json
{
  "error": "unauthorized",
  "detail": "Token inválido o expirado"
}
```

---

### 5.3 Convocatorias

#### `GET /api/v1/convocatorias`

Busca convocatorias en SECOP II aplicando filtros. Actúa como proxy de la API Socrata.

**Autenticación:** Opcional (si hay JWT, se incluye info de bookmarks en la respuesta)  
**Rate limit:** Ilimitado (pero sujeto al rate limit de SECOP)

**Query Parameters:**

| Parámetro | Tipo | Requerido | Default | Validación |
|---|---|---|---|---|
| `q` | string | No | — | Texto libre, máximo 200 caracteres |
| `departamento` | string | No | — | Debe ser uno de los departamentos válidos de Colombia |
| `modalidad` | string | No | — | Texto libre |
| `estado` | string | No | — | `Publicado`, `Seleccionado`, `Evaluación`, `Cancelado`, `Abierto`, `Borrador` |
| `precio_min` | integer | No | — | ≥ 0 |
| `precio_max` | integer | No | — | ≥ 0. Si ambos: precio_min ≤ precio_max |
| `fecha_desde` | string (date) | No | — | Formato `YYYY-MM-DD` |
| `fecha_hasta` | string (date) | No | — | Formato `YYYY-MM-DD`. Si ambas: fecha_desde ≤ fecha_hasta |
| `adjudicado` | string | No | — | `"SI"` o `"NO"` |
| `orden` | string | No | `fecha_desc` | `fecha_desc`, `fecha_asc`, `precio_desc`, `precio_asc` |
| `page` | integer | No | 1 | ≥ 1, máximo 1000 (offset máximo = 50000) |

**Regla de negocio:** Al menos UNO de los siguientes debe ser no-vacío: `q`, `departamento`, `modalidad`, `estado`, `fecha_desde`. Si todos son vacíos, se retorna 422.

**Ejemplo de request:**
```
GET /api/v1/convocatorias?q=construcción&departamento=Antioquia&precio_min=50000000&precio_max=200000000&estado=Publicado&orden=fecha_desc&page=1
```

**Response `200 OK`:**
```json
{
  "total": 142,
  "page": 1,
  "page_size": 50,
  "pages": 3,
  "filters_applied": {
    "q": "construcción",
    "departamento": "Antioquia",
    "precio_min": 50000000,
    "precio_max": 200000000,
    "estado": "Publicado",
    "orden": "fecha_desc"
  },
  "items": [
    {
      "id": "CO1.REQ.5521098",
      "titulo": "CONSTRUCCIÓN DE PLACA HUELLA EN LA VEREDA EL CARMELO",
      "descripcion": "Construcción de placa huella en la vereda El Carmelo del municipio de San Carlos...",
      "entidad": "ALCALDÍA MUNICIPAL DE SAN CARLOS",
      "departamento": "Antioquia",
      "ciudad": "San Carlos",
      "orden": "Territorial",
      "modalidad": "Licitación pública",
      "estado": "Publicado",
      "fase": "Presentación de oferta",
      "precio_base": 185000000,
      "moneda": "COP",
      "fecha_publicacion": "2026-06-15",
      "fecha_ultima_actualizacion": "2026-06-20",
      "url_secop": "https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.5521098&isFromPublicArea=True",
      "adjudicado": false,
      "valor_adjudicado": null,
      "proveedor": null,
      "duracion": 120,
      "unidad_duracion": "día(s)",
      "tipo_contrato": "Obra pública",
      "categoria_unspsc": "V1.72140000",
      "is_bookmarked": true,
      "bookmark_id": 42
    }
  ]
}
```

**Nota sobre `is_bookmarked` y `bookmark_id`:** Solo se incluyen si el request incluye un JWT válido. `is_bookmarked` es `true` si el usuario tiene esa convocatoria en sus bookmarks; `bookmark_id` es el ID del bookmark si existe.

**Response `200 OK` (sin resultados):**
```json
{
  "total": 0,
  "page": 1,
  "page_size": 50,
  "pages": 0,
  "filters_applied": {
    "departamento": "Amazonas",
    "estado": "Publicado"
  },
  "items": []
}
```

**Response `422 Unprocessable Entity`** (sin filtros):
```json
{
  "error": "validation_error",
  "detail": "Debe especificar al menos un criterio de búsqueda (q, departamento, estado, o fecha_desde)"
}
```

**Response `422 Unprocessable Entity`** (rango de precio inválido):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "precio_min",
      "message": "precio_min (500000000) debe ser menor o igual a precio_max (100000000)"
    }
  ]
}
```

**Response `502 Bad Gateway`** (SECOP no disponible):
```json
{
  "error": "secop_unavailable",
  "detail": "El servicio SECOP no está disponible en este momento. Intente de nuevo más tarde."
}
```

**Response `503 Service Unavailable`** (rate limit de SECOP):
```json
{
  "error": "secop_rate_limited",
  "detail": "Límite de consultas a SECOP alcanzado. Intente de nuevo en unos minutos.",
  "retry_after_seconds": 300
}
```

**Response `504 Gateway Timeout`** (timeout de SECOP):
```json
{
  "error": "secop_timeout",
  "detail": "La consulta a SECOP excedió el tiempo límite de 10 segundos. Intente con filtros más específicos."
}
```

---

#### `GET /api/v1/convocatorias/{proceso_id}`

Obtiene el detalle completo de una convocatoria específica.

**Autenticación:** Opcional (si hay JWT, se incluye info de bookmark)  
**Rate limit:** Ilimitado

**Path Parameters:**

| Parámetro | Tipo | Validación |
|---|---|---|
| `proceso_id` | string | Formato: `CO1.REQ.` + 7 dígitos, o `CO1.BDOS.` + 7 dígitos |

**Ejemplo de request:**
```
GET /api/v1/convocatorias/CO1.REQ.5521098
```

**Response `200 OK`:**
```json
{
  "id": "CO1.REQ.5521098",
  "titulo": "CONSTRUCCIÓN DE PLACA HUELLA EN LA VEREDA EL CARMELO",
  "descripcion": "Construcción de placa huella en la vereda El Carmelo del municipio de San Carlos, Antioquia, incluyendo obras de drenaje y señalización...",
  "entidad": "ALCALDÍA MUNICIPAL DE SAN CARLOS",
  "nit_entidad": "890900286",
  "departamento": "Antioquia",
  "ciudad": "San Carlos",
  "orden": "Territorial",
  "modalidad": "Licitación pública",
  "estado": "Publicado",
  "fase": "Presentación de oferta",
  "precio_base": 185000000,
  "moneda": "COP",
  "tipo_contrato": "Obra pública",
  "subtipo_contrato": null,
  "categoria_unspsc": "V1.72140000",
  "categorias_adicionales": null,
  "fecha_publicacion": "2026-06-15",
  "fecha_ultima_actualizacion": "2026-06-20",
  "fecha_adjudicacion": null,
  "url_secop": "https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.5521098&isFromPublicArea=True",
  "adjudicado": false,
  "valor_adjudicado": null,
  "proveedor": null,
  "nit_proveedor": null,
  "id_adjudicacion": null,
  "duracion": 120,
  "unidad_duracion": "día(s)",
  "lotes": 1,
  "proveedores_invitados": 5,
  "codigo_entidad": 701234567,
  "id_portafolio": "CO1.BDOS.5500123",
  "estado_apertura": "Abierto",
  "is_bookmarked": false,
  "bookmark_id": null
}
```

**Response `404 Not Found`:**
```json
{
  "error": "not_found",
  "detail": "Convocatoria CO1.REQ.9999999 no encontrada en SECOP"
}
```

**Response `422 Unprocessable Entity`** (ID inválido):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "proceso_id",
      "message": "Formato inválido. Debe ser CO1.REQ. seguido de 7 dígitos"
    }
  ]
}
```

---

#### `GET /api/v1/convocatorias/facetas`

Retorna los valores disponibles para los filtros del portal (departamentos, modalidades, estados, opciones de orden). Los datos se cachean en memoria por 24 horas.

**Autenticación:** No requerida  
**Rate limit:** Ilimitado (usa cache)

**Response `200 OK`:**
```json
{
  "departamentos": [
    "Amazonas",
    "Antioquia",
    "Arauca",
    "Atlántico",
    "Bolívar",
    "Boyacá",
    "Caldas",
    "Caquetá",
    "Casanare",
    "Cauca",
    "Cesar",
    "Chocó",
    "Córdoba",
    "Cundinamarca",
    "Distrito Capital de Bogotá",
    "Guainía",
    "Guaviare",
    "Huila",
    "La Guajira",
    "Magdalena",
    "Meta",
    "Nariño",
    "Norte de Santander",
    "Putumayo",
    "Quindío",
    "Risaralda",
    "San Andrés, Providencia y Santa Catalina",
    "Santander",
    "Sucre",
    "Tolima",
    "Valle del Cauca",
    "Vaupés",
    "Vichada"
  ],
  "modalidades": [
    "Contratación directa",
    "Contratación régimen especial",
    "Mínima cuantía",
    "Selección Abreviada de Menor Cuantía",
    "Selección abreviada subasta inversa",
    "Licitación pública",
    "Concurso de méritos abierto",
    "Licitación pública Obra Publica",
    "Contratación régimen especial (con ofertas)",
    "Contratación Directa (con ofertas)",
    "Solicitud de información a los Proveedores",
    "Licitación Pública Acuerdo Marco de Precios"
  ],
  "estados": [
    "Publicado",
    "Seleccionado",
    "Evaluación",
    "Cancelado",
    "Abierto",
    "Borrador"
  ],
  "ordenes": [
    {"value": "fecha_desc", "label": "Más recientes primero"},
    {"value": "fecha_asc", "label": "Más antiguos primero"},
    {"value": "precio_desc", "label": "Mayor presupuesto primero"},
    {"value": "precio_asc", "label": "Menor presupuesto primero"}
  ],
  "updated_at": "2026-07-02T08:00:00Z"
}
```

**Nota:** Las listas de `modalidades` y `estados` se obtienen de la primera carga (se inicializan con valores predefinidos y se actualizan desde SECOP vía `$select + $group`). Si SECOP no está disponible, se usan los valores cacheados.

**Response `200 OK` (fallback — SECOP no disponible, usando cache):**
```json
{
  "departamentos": ["Antioquia", "Distrito Capital de Bogotá", "..."],
  "modalidades": ["Licitación pública", "..."],
  "estados": ["Publicado", "..."],
  "ordenes": [...],
  "updated_at": "2026-07-01T08:00:00Z",
  "warning": "Usando datos en caché. La conexión con SECOP no está disponible."
}
```

---

### 5.4 Bookmarks

#### `GET /api/v1/bookmarks`

Lista todos los bookmarks del usuario autenticado, incluyendo los datos actualizados de cada convocatoria desde SECOP.

**Autenticación:** Requerida (JWT)  
**Rate limit:** Ilimitado

**Response `200 OK`:**
```json
{
  "total": 2,
  "items": [
    {
      "bookmark_id": 42,
      "proceso_id": "CO1.REQ.5521098",
      "nota": "Revisar fecha límite de presentación de ofertas",
      "created_at": "2026-06-20T15:30:00Z",
      "convocatoria": {
        "id": "CO1.REQ.5521098",
        "titulo": "CONSTRUCCIÓN DE PLACA HUELLA EN LA VEREDA EL CARMELO",
        "entidad": "ALCALDÍA MUNICIPAL DE SAN CARLOS",
        "departamento": "Antioquia",
        "modalidad": "Licitación pública",
        "estado": "Publicado",
        "precio_base": 185000000,
        "fecha_publicacion": "2026-06-15",
        "url_secop": "https://community.secop.gov.co/..."
      }
    },
    {
      "bookmark_id": 43,
      "proceso_id": "CO1.REQ.4492105",
      "nota": null,
      "created_at": "2026-06-18T10:00:00Z",
      "convocatoria": null,
      "no_disponible": true,
      "mensaje": "Esta convocatoria ya no está disponible en SECOP"
    }
  ]
}
```

**Notas:**
- Los bookmarks se retornan ordenados por `created_at` descendente (más recientes primero)
- Si una convocatoria ya no existe en SECOP, `convocatoria` es `null` y `no_disponible` es `true`
- Los datos de `convocatoria` son un subconjunto de campos (los más relevantes para la vista de lista)
- Si hay más de 50 bookmarks, se pagina igual que `/convocatorias` con `?page=N`

**Response `401 Unauthorized`:**
```json
{
  "error": "unauthorized",
  "detail": "Se requiere autenticación para ver bookmarks"
}
```

---

#### `POST /api/v1/bookmarks`

Guarda una convocatoria como bookmark para el usuario autenticado.

**Autenticación:** Requerida (JWT)  
**Rate limit:** Ilimitado

**Request Body:**
```json
{
  "proceso_id": "CO1.REQ.5521098",
  "nota": "Revisar fecha límite de presentación de ofertas"
}
```

| Campo | Tipo | Requerido | Validación |
|---|---|---|---|
| `proceso_id` | string | Sí | Formato `CO1.REQ.` + 7 dígitos o `CO1.BDOS.` + 7 dígitos |
| `nota` | string | No | Máximo 500 caracteres. Si no se envía, se almacena como null |

**Response `201 Created`:**
```json
{
  "id": 42,
  "proceso_id": "CO1.REQ.5521098",
  "nota": "Revisar fecha límite de presentación de ofertas",
  "created_at": "2026-07-02T14:35:00Z"
}
```

**Response `409 Conflict`** (ya existe):
```json
{
  "error": "bookmark_exists",
  "detail": "Ya tienes guardada la convocatoria CO1.REQ.5521098",
  "bookmark_id": 42
}
```

**Response `422 Unprocessable Entity`** (límite excedido):
```json
{
  "error": "limit_exceeded",
  "detail": "Has alcanzado el límite de 500 bookmarks. Elimina algunos para guardar nuevos."
}
```

**Response `422 Unprocessable Entity`** (ID inválido):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "proceso_id",
      "message": "Formato inválido. Debe ser CO1.REQ. o CO1.BDOS. seguido de 7 dígitos"
    }
  ]
}
```

**Response `422 Unprocessable Entity`** (nota muy larga):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "nota",
      "message": "La nota no puede exceder 500 caracteres (actual: 512)"
    }
  ]
}
```

---

#### `DELETE /api/v1/bookmarks/{proceso_id}`

Elimina un bookmark por `proceso_id`.

**Autenticación:** Requerida (JWT)

**Path Parameters:**

| Parámetro | Tipo | Validación |
|---|---|---|
| `proceso_id` | string | El ID de la convocatoria a des-bookmarkear |

**Response `204 No Content`:**
```
(empty body)
```

**Response `404 Not Found`:**
```json
{
  "error": "not_found",
  "detail": "No tienes guardada la convocatoria CO1.REQ.9999999"
}
```

---

#### `GET /api/v1/bookmarks/{proceso_id}`

Verifica si una convocatoria está en los bookmarks del usuario. Útil para mostrar el estado del botón "Guardar" en la UI.

**Autenticación:** Requerida (JWT)

**Response `200 OK`** (está guardada):
```json
{
  "is_bookmarked": true,
  "bookmark_id": 42,
  "nota": "Revisar fecha límite",
  "created_at": "2026-07-02T14:35:00Z"
}
```

**Response `200 OK`** (no está guardada):
```json
{
  "is_bookmarked": false,
  "bookmark_id": null,
  "nota": null,
  "created_at": null
}
```

---

### 5.5 Búsquedas Guardadas

#### `GET /api/v1/saved-searches`

Lista todas las búsquedas guardadas del usuario autenticado.

**Autenticación:** Requerida (JWT)

**Response `200 OK`:**
```json
{
  "total": 2,
  "items": [
    {
      "id": 1,
      "name": "Licitaciones Antioquia construcción",
      "query_json": {
        "q": "construcción",
        "departamento": "Antioquia",
        "modalidad": "Licitación pública",
        "estado": null,
        "precio_min": null,
        "precio_max": null,
        "fecha_desde": null,
        "fecha_hasta": null,
        "adjudicado": null,
        "orden": "fecha_desc"
      },
      "notify": false,
      "created_at": "2026-06-15T09:00:00Z"
    },
    {
      "id": 2,
      "name": "Consultoría Bogotá 2026",
      "query_json": {
        "q": "consultoría",
        "departamento": "Distrito Capital de Bogotá",
        "modalidad": null,
        "estado": "Publicado",
        "precio_min": 100000000,
        "precio_max": null,
        "fecha_desde": "2026-01-01",
        "fecha_hasta": null,
        "adjudicado": null,
        "orden": "precio_desc"
      },
      "notify": false,
      "created_at": "2026-06-10T14:00:00Z"
    }
  ]
}
```

---

#### `POST /api/v1/saved-searches`

Guarda una nueva búsqueda para el usuario autenticado.

**Autenticación:** Requerida (JWT)

**Request Body:**
```json
{
  "name": "Licitaciones Antioquia construcción",
  "query_json": {
    "q": "construcción",
    "departamento": "Antioquia",
    "modalidad": "Licitación pública",
    "estado": null,
    "precio_min": null,
    "precio_max": null,
    "fecha_desde": null,
    "fecha_hasta": null,
    "adjudicado": null,
    "orden": "fecha_desc"
  }
}
```

| Campo | Tipo | Requerido | Validación |
|---|---|---|---|
| `name` | string | Sí | 1-100 caracteres, trimmed |
| `query_json` | object | Sí | Debe cumplir la estructura `SavedSearchQuery` (sección 2.5). Al menos un filtro no nulo |

**Response `201 Created`:**
```json
{
  "id": 3,
  "name": "Licitaciones Antioquia construcción",
  "query_json": {
    "q": "construcción",
    "departamento": "Antioquia",
    "modalidad": "Licitación pública",
    "estado": null,
    "precio_min": null,
    "precio_max": null,
    "fecha_desde": null,
    "fecha_hasta": null,
    "adjudicado": null,
    "orden": "fecha_desc"
  },
  "notify": false,
  "created_at": "2026-07-02T14:40:00Z"
}
```

**Response `409 Conflict`** (nombre duplicado):
```json
{
  "error": "search_name_exists",
  "detail": "Ya tienes una búsqueda guardada con el nombre 'Licitaciones Antioquia construcción'"
}
```

**Response `422 Unprocessable Entity`** (límite excedido):
```json
{
  "error": "limit_exceeded",
  "detail": "Has alcanzado el límite de 50 búsquedas guardadas. Elimina algunas para crear nuevas."
}
```

**Response `422 Unprocessable Entity`** (query_json vacío):
```json
{
  "error": "validation_error",
  "detail": "La búsqueda debe tener al menos un filtro activo"
}
```

**Response `422 Unprocessable Entity`** (query_json inválido):
```json
{
  "error": "validation_error",
  "detail": [
    {
      "field": "query_json.orden",
      "message": "Valor inválido. Debe ser: fecha_desc, fecha_asc, precio_desc, precio_asc"
    }
  ]
}
```

---

#### `GET /api/v1/saved-searches/{id}`

Obtiene una búsqueda guardada específica.

**Autenticación:** Requerida (JWT)

**Response `200 OK`:**
```json
{
  "id": 1,
  "name": "Licitaciones Antioquia construcción",
  "query_json": {
    "q": "construcción",
    "departamento": "Antioquia",
    "modalidad": "Licitación pública",
    "estado": null,
    "precio_min": null,
    "precio_max": null,
    "fecha_desde": null,
    "fecha_hasta": null,
    "adjudicado": null,
    "orden": "fecha_desc"
  },
  "notify": false,
  "created_at": "2026-06-15T09:00:00Z"
}
```

**Response `404 Not Found`:**
```json
{
  "error": "not_found",
  "detail": "Búsqueda guardada con id 999 no encontrada"
}
```

---

#### `PUT /api/v1/saved-searches/{id}`

Actualiza una búsqueda guardada existente.

**Autenticación:** Requerida (JWT)

**Request Body:**
```json
{
  "name": "Licitaciones Antioquia construcción actualizado",
  "query_json": {
    "q": "construcción obra",
    "departamento": "Antioquia",
    "modalidad": "Licitación pública",
    "estado": "Publicado",
    "precio_min": 100000000,
    "precio_max": null,
    "fecha_desde": "2026-01-01",
    "fecha_hasta": null,
    "adjudicado": null,
    "orden": "precio_desc"
  }
}
```

| Campo | Tipo | Requerido | Validación |
|---|---|---|---|
| `name` | string | Sí | 1-100 caracteres, único para el usuario (puede ser el mismo si no cambia) |
| `query_json` | object | Sí | Igual validación que en POST |

**Response `200 OK`:**
```json
{
  "id": 1,
  "name": "Licitaciones Antioquia construcción actualizado",
  "query_json": {
    "q": "construcción obra",
    "departamento": "Antioquia",
    "modalidad": "Licitación pública",
    "estado": "Publicado",
    "precio_min": 100000000,
    "precio_max": null,
    "fecha_desde": "2026-01-01",
    "fecha_hasta": null,
    "adjudicado": null,
    "orden": "precio_desc"
  },
  "notify": false,
  "created_at": "2026-06-15T09:00:00Z"
}
```

**Response `404 Not Found`:**
```json
{
  "error": "not_found",
  "detail": "Búsqueda guardada con id 999 no encontrada"
}
```

**Response `409 Conflict`** (nombre duplicado):
```json
{
  "error": "search_name_exists",
  "detail": "Ya tienes una búsqueda guardada con el nombre 'Licitaciones Antioquia construcción actualizado'"
}
```

---

#### `DELETE /api/v1/saved-searches/{id}`

Elimina una búsqueda guardada.

**Autenticación:** Requerida (JWT)

**Response `204 No Content`:**
```
(empty body)
```

**Response `404 Not Found`:**
```json
{
  "error": "not_found",
  "detail": "Búsqueda guardada con id 999 no encontrada"
}
```

---

## 6. Modelo de Errores

### 6.1 Estructura Uniforme de Error

Toda respuesta de error (4xx, 5xx) sigue esta estructura:

```json
{
  "error": "string",
  "detail": "string | array",
  "timestamp": "2026-07-02T14:30:00Z"
}
```

| Campo | Tipo | Descripción |
|---|---|---|
| `error` | string | Código de error legible por máquina (snake_case) |
| `detail` | string o array | Descripción para el desarrollador/usuario. En errores 422 es un array de objetos `{field, message}` |
| `timestamp` | string | ISO 8601 UTC del momento del error |

### 6.2 Catálogo de Códigos de Error

| Código | HTTP | Significado |
|---|---|---|
| `validation_error` | 422 | Request malformado o no pasa validaciones |
| `unauthorized` | 401 | Token JWT faltante, inválido o expirado |
| `invalid_credentials` | 401 | Email o contraseña incorrectos en login |
| `email_exists` | 409 | Email ya registrado |
| `bookmark_exists` | 409 | Convocatoria ya guardada por el usuario |
| `search_name_exists` | 409 | Nombre de búsqueda duplicado para el usuario |
| `not_found` | 404 | Recurso no encontrado |
| `limit_exceeded` | 422 | Límite de bookmarks (500) o búsquedas (50) excedido |
| `rate_limit` | 429 | Rate limit del backend excedido |
| `secop_unavailable` | 502 | SECOP no responde |
| `secop_rate_limited` | 503 | Rate limit de SECOP alcanzado |
| `secop_timeout` | 504 | Timeout consultando SECOP |
| `secop_bad_request` | 422 | SECOP rechazó la consulta |
| `secop_bad_response` | 502 | SECOP retornó datos malformados |
| `secop_unreachable` | 502 | No se pudo establecer conexión con SECOP |
| `internal_error` | 500 | Error inesperado del servidor |

---

## 7. Seguridad

### 7.1 Flujo JWT

```
1. POST /auth/login  →  validación credenciales  →  genera JWT
                         payload: { sub: user_id, email: str, exp: timestamp, iat: timestamp }
                         firmado con HS256(JWT_SECRET)

2. Cliente guarda token en localStorage

3. Requests autenticados:
   Authorization: Bearer eyJhbGciOiJIUzI1NiIs...

4. Backend:
   - Extrae token del header
   - Verifica firma con JWT_SECRET
   - Verifica expiración (exp > now)
   - Extrae user_id (sub)
   - Busca usuario en BD (verifica que existe)
   - Inyecta user en el contexto del request

5. Token expirado → 401 { error: "unauthorized", detail: "Token expirado" }
   Token inválido → 401 { error: "unauthorized", detail: "Token inválido" }
```

### 7.2 Configuración JWT

```python
# config.py
JWT_SECRET: str          # Clave secreta (mínimo 256 bits). En dev: valor por defecto. En prod: requerido
JWT_ALGORITHM: str = "HS256"
JWT_EXPIRATION_HOURS: int = 24
```

### 7.3 Contraseñas

- Hash: bcrypt via `passlib.hash.bcrypt`
- Rondas: 12 (cost factor)
- Validación en registro: 8 caracteres mínimo, 128 máximo
- Nunca se loguean contraseñas (ni en texto plano ni hasheadas)
- El endpoint `/auth/me` nunca retorna el campo `password`

### 7.4 Rate Limiting (Backend)

Implementado con diccionario en memoria `{ip: [(timestamp, endpoint)]}`.

| Endpoint | Límite | Ventana |
|---|---|---|
| `POST /auth/register` | 5 requests | 1 minuto (ventana deslizante) |
| `POST /auth/login` | 10 requests | 1 minuto (ventana deslizante) |

Headers en respuesta 429:
```
Retry-After: 45
X-RateLimit-Limit: 5
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1751463100
```

### 7.5 CORS

En producción (frontend servido desde el mismo backend): CORS no es necesario (mismo origen).

En desarrollo (frontend en puerto diferente):
```python
origins = [
    "http://localhost:3000",  # React dev server
    "http://localhost:5173",  # Vite dev server
    "http://127.0.0.1:3000",
]
```

### 7.6 SQL Injection

- SQLite queries usan consultas parametrizadas (`?` placeholders)
- Nunca se concatenan strings para construir queries SQL
- Los parámetros de búsqueda SECOP se sanitizan (caracteres especiales de SoQL escapados)

### 7.7 Headers de Seguridad HTTP

El backend incluye los siguientes headers en todas las respuestas:

```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'
```

---

## 8. Estructura del Proyecto

```
portal-convocatorias/
│
├── backend/
│   ├── main.py                    # Punto de entrada: crea app FastAPI, monta routers, CORS, static files
│   ├── config.py                  # Settings con pydantic-settings (lee .env)
│   ├── database.py                # init_db(): crea tablas, get_db(): devuelve conexión
│   │
│   ├── models/
│   │   ├── __init__.py
│   │   ├── user.py                # UserCreate, UserResponse, UserInDB, create_user(), get_user_by_email(), get_user_by_id()
│   │   ├── bookmark.py            # BookmarkCreate, BookmarkResponse, BookmarkWithConvocatoria, CRUD
│   │   └── saved_search.py        # SavedSearchCreate, SavedSearchUpdate, SavedSearchResponse, CRUD
│   │
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── convocatoria.py        # ConvocatoriaListItem, ConvocatoriaDetail, ConvocatoriaSearchParams, FacetasResponse
│   │   └── common.py              # PaginatedResponse, ErrorResponse, HealthResponse
│   │
│   ├── routers/
│   │   ├── __init__.py
│   │   ├── auth.py                # router = APIRouter(prefix="/api/v1/auth")
│   │   ├── convocatorias.py       # router = APIRouter(prefix="/api/v1/convocatorias")
│   │   ├── bookmarks.py           # router = APIRouter(prefix="/api/v1/bookmarks")
│   │   └── saved_searches.py      # router = APIRouter(prefix="/api/v1/saved-searches")
│   │
│   ├── services/
│   │   ├── __init__.py
│   │   ├── auth_service.py        # hash_password(), verify_password(), create_token(), decode_token(), get_current_user()
│   │   └── secop_service.py       # search_convocatorias(), get_convocatoria_by_id(), get_facetas(), build_soql_query()
│   │
│   ├── middleware/
│   │   ├── __init__.py
│   │   ├── rate_limiter.py        # RateLimiter class (in-memory sliding window)
│   │   └── security_headers.py    # Middleware para headers de seguridad HTTP
│   │
│   └── requirements.txt
│
├── frontend/
│   ├── index.html                 # Shell SPA: <div id="app">, carga CSS y JS
│   ├── css/
│   │   └── style.css              # CSS custom properties, layout, componentes, responsive
│   └── js/
│       ├── app.js                 # Router SPA (hash-based), init, manejo de estado global
│       ├── api.js                 # apiClient: fetch wrapper con JWT, manejo de errores
│       ├── auth.js                # Estado de auth, login(), logout(), getToken(), isAuthenticated()
│       ├── pages/
│       │   ├── home.js            # Landing page pública
│       │   ├── search.js          # Búsqueda con filtros y resultados
│       │   ├── detalle.js         # Vista detalle de convocatoria
│       │   ├── bookmarks.js       # Lista de bookmarks del usuario
│       │   └── alertas.js         # Lista de búsquedas guardadas
│       └── components/
│           ├── navbar.js          # Navbar responsive: logo, links, login/register/user menu
│           ├── filtros.js         # Panel de filtros: departamento, modalidad, estado, precio, fechas
│           ├── card.js            # Card de convocatoria individual
│           ├── paginacion.js      # Barra de paginación
│           └── bookmark-btn.js    # Botón toggle bookmark (guardar/quitar)
│
├── data/
│   └── .gitkeep                   # Directorio para SQLite (creado en runtime si no existe)
│
├── .env.example
├── .gitignore
└── README.md
```

---

## 9. Configuración

### 9.1 Variables de Entorno (.env)

```env
# ===== JWT =====
JWT_SECRET=dev-secret-change-in-production-min-32-chars
JWT_EXPIRATION_HOURS=24

# ===== SECOP API =====
SECOP_API_BASE_URL=https://www.datos.gov.co/resource/p6dx-8zbt.json
SECOP_API_TIMEOUT=10
SECOP_APP_TOKEN=
SECOP_CACHE_TTL=300
SECOP_MAX_RETRIES=2

# ===== Server =====
HOST=0.0.0.0
PORT=8000
CORS_ORIGINS=http://localhost:3000,http://localhost:5173

# ===== Database =====
DATABASE_PATH=./data/portal.db

# ===== Rate Limiting =====
RATE_LIMIT_REGISTER=5
RATE_LIMIT_LOGIN=10
RATE_LIMIT_WINDOW=60

# ===== App =====
APP_NAME=Portal de Convocatorias Públicas
APP_VERSION=1.0.0
DEBUG=false
```

### 9.2 Clase Config (config.py)

```python
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # JWT
    jwt_secret: str = "dev-secret-change-in-production-min-32-chars"
    jwt_expiration_hours: int = 24

    # SECOP
    secop_api_base_url: str = "https://www.datos.gov.co/resource/p6dx-8zbt.json"
    secop_api_timeout: int = 10
    secop_app_token: str = ""
    secop_cache_ttl: int = 300
    secop_max_retries: int = 2

    # Server
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    # Database
    database_path: str = "./data/portal.db"

    # Rate limiting
    rate_limit_register: int = 5
    rate_limit_login: int = 10
    rate_limit_window: int = 60

    # App
    app_name: str = "Portal de Convocatorias Públicas"
    app_version: str = "1.0.0"
    debug: bool = False

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}
```

---

## 10. Dependencias

### 10.1 requirements.txt

```
fastapi==0.115.6
uvicorn[standard]==0.34.0
python-jose[cryptography]==3.3.0
passlib[bcrypt]==1.7.4
httpx==0.28.1
pydantic-settings==2.7.1
python-multipart==0.0.19
```

### 10.2 Justificación de cada dependencia

| Paquete | Uso |
|---|---|
| `fastapi` | Framework web, routers, validación con Pydantic, OpenAPI docs automáticas |
| `uvicorn[standard]` | Servidor ASGI para desarrollo y producción |
| `python-jose[cryptography]` | Creación y verificación de tokens JWT (HS256) |
| `passlib[bcrypt]` | Hashing de contraseñas con bcrypt (12 rondas) |
| `httpx` | Cliente HTTP async para consultar la API de SECOP |
| `pydantic-settings` | Carga de configuración desde `.env` con validación de tipos |
| `python-multipart` | Soporte para OAuth2PasswordRequestForm (login con form data) |

---

## 11. Flujos de Usuario

### 11.1 Registro

```
1. Usuario visita "/" → ve landing page con botón "Registrarse"
2. Click en "Registrarse" → navega a #/register
3. Formulario: email, nombre, contraseña
4. Validación frontend:
   - Email formato válido
   - Nombre no vacío
   - Contraseña ≥ 8 caracteres
5. POST /api/v1/auth/register
6. Si 201 → redirige a #/login con mensaje "Registro exitoso. Inicia sesión."
7. Si 409 → muestra "Este email ya está registrado"
8. Si 422 → muestra errores de validación específicos
```

### 11.2 Login

```
1. Usuario en #/login
2. Formulario: email, contraseña
3. POST /api/v1/auth/login
4. Si 200:
   - Guarda access_token en localStorage
   - Guarda user info (id, name, email) en memoria
   - Actualiza navbar: muestra nombre de usuario, links "Mis Bookmarks", "Mis Alertas"
   - Redirige a #/explorar
5. Si 401 → muestra "Email o contraseña incorrectos"
```

### 11.3 Búsqueda de Convocatorias

```
1. Usuario visita #/explorar
2. Carga inicial:
   - GET /api/v1/convocatorias/facetas → llena dropdowns de filtros
   - No se ejecuta búsqueda hasta que el usuario aplique al menos un filtro
3. Estado inicial: mensaje "Selecciona al menos un filtro para buscar convocatorias"
4. Usuario aplica filtros (ej: Departamento = Antioquia, Estado = Publicado)
5. Click en "Buscar" o Enter en campo de texto
6. GET /api/v1/convocatorias?departamento=Antioquia&estado=Publicado&page=1
7. Muestra resultados como grid de cards
8. Usuario puede:
   - Cambiar filtros → nueva búsqueda (resetea a page=1)
   - Cambiar página → GET con page=N
   - Click en card → navega a #/convocatoria/{id}
   - Click en bookmark → POST /api/v1/bookmarks (si autenticado)
9. Debounce de 500ms en el campo de texto libre (q)
```

### 11.4 Gestión de Bookmarks

```
1. Usuario autenticado en #/bookmarks
2. GET /api/v1/bookmarks
3. Muestra lista de cards con:
   - Datos de la convocatoria
   - Nota personal (si tiene)
   - Fecha en que se guardó
   - Botón "Quitar"
4. Click en card → #/convocatoria/{id}
5. Click en "Quitar" → confirmación → DELETE /api/v1/bookmarks/{id} → remueve de la lista
6. Desde vista de detalle (#/convocatoria/{id}):
   - GET /api/v1/bookmarks/{id} → determina estado del botón
   - Si no está guardada: botón "Guardar" → POST /api/v1/bookmarks
   - Si ya está guardada: botón "Quitar" → DELETE /api/v1/bookmarks/{id}
```

### 11.5 Búsquedas Guardadas

```
1. Usuario autenticado en #/alertas
2. GET /api/v1/saved-searches
3. Muestra lista con:
   - Nombre de la búsqueda
   - Resumen de filtros (ej: "Antioquia · Licitación pública · Publicado")
   - Botones: "Ejecutar", "Editar", "Eliminar"
4. Click en "Ejecutar" → redirige a #/explorar?nombre_busqueda → carga los filtros y ejecuta búsqueda
5. Click en "Editar" → modal con formulario (nombre + filtros) → PUT /api/v1/saved-searches/{id}
6. Click en "Eliminar" → confirmación → DELETE /api/v1/saved-searches/{id}
7. Desde #/explorar (con filtros aplicados):
   - Botón "Guardar búsqueda" → modal pide nombre → POST /api/v1/saved-searches
```

---

## 12. Plan de Implementación

### Fase 1: Backend Core (8 tareas)

| # | Tarea | Archivos | Descripción |
|---|---|---|---|
| 1 | Setup del proyecto | `backend/main.py`, `backend/config.py`, `backend/database.py`, `backend/requirements.txt` | FastAPI app, config con .env, init SQLite con 3 tablas |
| 2 | Modelos de datos | `backend/models/user.py`, `bookmark.py`, `saved_search.py` | Pydantic models + funciones CRUD contra SQLite |
| 3 | Auth service | `backend/services/auth_service.py` | hash_password, verify_password, create_token, decode_token |
| 4 | Router auth | `backend/routers/auth.py` | POST register, POST login, GET me |
| 5 | SECOP service | `backend/services/secop_service.py` | Cliente httpx, build SoQL query, cache TTL, retry logic |
| 6 | Router convocatorias | `backend/routers/convocatorias.py` | GET search (con filtros + paginación), GET detalle, GET facetas |
| 7 | Router bookmarks | `backend/routers/bookmarks.py` | CRUD bookmarks, enriquecer con datos SECOP |
| 8 | Router saved searches | `backend/routers/saved_searches.py` | CRUD saved searches, validación query_json |

### Fase 2: Frontend (8 tareas)

| # | Tarea | Archivos | Descripción |
|---|---|---|---|
| 9 | Shell y CSS base | `frontend/index.html`, `frontend/css/style.css` | HTML shell, CSS custom properties, layout responsive, sistema de colores |
| 10 | Router y API client | `frontend/js/app.js`, `frontend/js/api.js` | Hash-based SPA router, fetch wrapper con JWT, manejo de errores |
| 11 | Auth UI | `frontend/js/auth.js`, `frontend/js/pages/home.js` | Login/registro, gestión de estado auth, navbar dinámico |
| 12 | Página de búsqueda | `frontend/js/pages/search.js`, `frontend/js/components/filtros.js` | Sidebar de filtros, barra de búsqueda, grid de resultados |
| 13 | Card de convocatoria | `frontend/js/components/card.js` | Componente card con datos clave, link a detalle |
| 14 | Página de detalle | `frontend/js/pages/detalle.js`, `frontend/js/components/bookmark-btn.js` | Vista completa, botón bookmark toggle |
| 15 | Página de bookmarks | `frontend/js/pages/bookmarks.js` | Lista de bookmarks con datos frescos y opción de quitar |
| 16 | Página de alertas | `frontend/js/pages/alertas.js` | Lista de búsquedas guardadas, ejecutar/editar/eliminar |

### Fase 3: Pulido (3 tareas)

| # | Tarea | Descripción |
|---|---|---|
| 17 | Estados y edge cases | Loading skeletons, empty states, mensajes de error, timeouts, SECOP no disponible |
| 18 | Responsive final | Mobile-first: filtros colapsables, cards 1-col, menú hamburguesa |
| 19 | README y docs | README.md con setup, ejecución, variables de entorno, despliegue |

---

## 13. Riesgos y Mitigaciones

| Riesgo | Probabilidad | Impacto | Mitigación |
|---|---|---|---|
| Rate limit de SECOP | Media | Alto | Cache TTL 5min, App Token, reintentos con backoff, mensaje claro al usuario |
| SECOP no disponible | Baja | Crítico | Cache de último recurso, mensaje "servicio no disponible", el portal sigue funcional para bookmarks |
| ~8.7M registros sin filtros | Alta | Medio | No se permite búsqueda sin filtros. Mensaje: "Selecciona al menos un criterio" |
| Convocatoria eliminada de SECOP | Media | Bajo | Bookmark muestra estado "no disponible". El usuario puede eliminarlo |
| JWT en localStorage (XSS) | Baja | Alto | Documentado. Alternativa futura: httpOnly cookies. CSP headers mitigan XSS |
| SQLite concurrencia | Baja | Bajo | FastAPI es single-threaded por defecto. SQLite con WAL mode si se necesita |
| App Token expuesto en frontend | Nula | — | El App Token solo existe en el backend (variables de entorno). El frontend nunca lo ve |

