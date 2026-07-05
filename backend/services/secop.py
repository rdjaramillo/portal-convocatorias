"""Servicio de integracion con SECOP II via API Socrata de datos.gov.co."""

import hashlib
import json
import os
import time
from typing import Any

import httpx

# ── Config ───────────────────────────────────────────────────────────────────

SECOP_BASE_URL = os.getenv(
    "SECOP_API_BASE_URL",
    "https://www.datos.gov.co/resource/p6dx-8zbt.json",
)
APP_TOKEN = os.getenv("APP_TOKEN", "")
SECOP_TIMEOUT = int(os.getenv("SECOP_TIMEOUT", "10"))
CACHE_TTL = int(os.getenv("SECOP_CACHE_TTL", "300"))  # 5 minutos

# ── Cache en memoria ─────────────────────────────────────────────────────────

_cache: dict[str, tuple[float, dict]] = {}


def _cache_key(query: str) -> str:
    return hashlib.sha256(query.encode()).hexdigest()


def _cache_get(key: str) -> dict | None:
    entry = _cache.get(key)
    if entry is None:
        return None
    ts, data = entry
    if time.time() - ts > CACHE_TTL:
        del _cache[key]
        return None
    return data


def _cache_set(key: str, data: dict) -> None:
    _cache[key] = (time.time(), data)
    # Limpieza periodica de entradas expiradas
    if len(_cache) > 500:
        now = time.time()
        expired = [k for k, (ts, _) in _cache.items() if now - ts > CACHE_TTL]
        for k in expired:
            _cache.pop(k, None)


# ── Mapeo de campos ──────────────────────────────────────────────────────────

SECOP_TO_PORTAL = {
    "id_del_proceso": "id",
    "nombre_del_procedimiento": "titulo",
    "descripci_n_del_procedimiento": "descripcion",
    "entidad": "entidad",
    "nit_entidad": "nit_entidad",
    "departamento_entidad": "departamento",
    "ciudad_entidad": "ciudad",
    "ordenentidad": "orden",
    "modalidad_de_contratacion": "modalidad",
    "estado_del_procedimiento": "estado",
    "fase": "fase",
    "precio_base": "precio_base",
    "fecha_de_publicacion_del": "fecha_publicacion",
    "fecha_de_ultima_publicaci": "fecha_ultima_actualizacion",
    "urlproceso": "url_secop",
    "adjudicado": "adjudicado",
    "valor_total_adjudicacion": "valor_adjudicado",
    "nombre_del_proveedor": "proveedor",
    "nit_del_proveedor_adjudicado": "nit_proveedor",
    "tipo_de_contrato": "tipo_contrato",
    "codigo_principal_de_categoria": "categoria_unspsc",
    "duracion": "duracion",
    "unidad_de_duracion": "unidad_duracion",
    "numero_de_lotes": "lotes",
    "proveedores_invitados": "proveedores_invitados",
    "codigo_entidad": "codigo_entidad",
    "id_adjudicacion": "id_adjudicacion",
    "id_del_portafolio": "id_portafolio",
    "fecha_adjudicacion": "fecha_adjudicacion",
    "estado_de_apertura_del_proceso": "estado_apertura",
    "categorias_adicionales": "categorias_adicionales",
    "subtipo_de_contrato": "subtipo_contrato",
}

SELECT_FIELDS = list(SECOP_TO_PORTAL.keys())


def _translate_record(record: dict) -> dict:
    """Traduce un registro de nombres SECOP a nombres del portal."""
    result = {}
    for secop_key, portal_key in SECOP_TO_PORTAL.items():
        val = record.get(secop_key)
        if val is not None:
            result[portal_key] = val
    # Casts
    if result.get("adjudicado") is not None:
        result["adjudicado"] = str(result["adjudicado"]).upper() == "SI"
    if result.get("url_secop") and isinstance(result["url_secop"], dict):
        result["url_secop"] = result["url_secop"].get("url", "")
    if "precio_base" in result and result["precio_base"] is not None:
        try:
            result["precio_base"] = float(result["precio_base"])
        except (ValueError, TypeError):
            pass
    result["moneda"] = "COP"
    return result


# ── Construccion de consulta SoQL ────────────────────────────────────────────

def _build_soql(params: dict) -> str:
    """Construye los parametros de query para la API Socrata."""
    query_params = {}

    # $select
    query_params["$select"] = ",".join(SELECT_FIELDS)

    # $where
    where_clauses = []

    if params.get("departamento"):
        where_clauses.append(f"departamento_entidad='{_escape(params['departamento'])}'")
    if params.get("entidad"):
        where_clauses.append(f"entidad='{_escape(params['entidad'])}'")
    if params.get("modalidad"):
        where_clauses.append(f"modalidad_de_contratacion='{_escape(params['modalidad'])}'")
    if params.get("estado"):
        where_clauses.append(f"estado_del_procedimiento='{_escape(params['estado'])}'")
    if params.get("fecha_desde"):
        where_clauses.append(f"fecha_de_publicacion_del >= '{params['fecha_desde']}T00:00:00'")
    if params.get("fecha_hasta"):
        where_clauses.append(f"fecha_de_publicacion_del <= '{params['fecha_hasta']}T23:59:59'")
    if params.get("cuantia_min") is not None:
        where_clauses.append(f"precio_base >= {params['cuantia_min']}")
    if params.get("cuantia_max") is not None:
        where_clauses.append(f"precio_base <= {params['cuantia_max']}")
    if params.get("adjudicado"):
        # SECOP usa "Si"/"No" (i minúscula), no "SI"/"NO"
        adj_value = "Si" if params["adjudicado"] == "SI" else "No"
        where_clauses.append(f"adjudicado='{adj_value}'")

    # Preservar $where raw (usado por get_convocatoria_by_id)
    raw_where = params.get("$where")
    if raw_where:
        where_clauses.append(raw_where)

    if where_clauses:
        query_params["$where"] = " AND ".join(where_clauses)

    # $q (full-text search)
    if params.get("q"):
        query_params["$q"] = params["q"]

    # $order
    orden = params.get("orden", "fecha_desc")
    order_map = {
        "fecha_desc": "fecha_de_publicacion_del DESC",
        "fecha_asc": "fecha_de_publicacion_del ASC",
        "precio_desc": "precio_base DESC",
        "precio_asc": "precio_base ASC",
    }
    query_params["$order"] = order_map.get(orden, "fecha_de_publicacion_del DESC")

    # $limit y $offset
    limit = params.get("limit", 50)
    page = params.get("page", 1)
    offset = (page - 1) * limit
    query_params["$limit"] = str(limit)
    query_params["$offset"] = str(offset)

    return query_params


def _escape(value: str) -> str:
    """Escapa caracteres especiales para SoQL."""
    return value.replace("'", "''")


# ── Cliente HTTP ─────────────────────────────────────────────────────────────

def _get_headers() -> dict:
    headers = {"Accept": "application/json"}
    if APP_TOKEN:
        headers["X-App-Token"] = APP_TOKEN
    return headers


def _secop_get(params: dict) -> dict:
    """Llama a la API SECOP y retorna los datos parseados."""
    query_params = _build_soql(params)
    cache_key = _cache_key(json.dumps(query_params, sort_keys=True))

    cached = _cache_get(cache_key)
    if cached is not None:
        return cached

    last_error = None
    for attempt in range(3):
        try:
            response = httpx.get(
                SECOP_BASE_URL,
                params=query_params,
                headers=_get_headers(),
                timeout=SECOP_TIMEOUT,
            )

            if response.status_code == 200:
                data = response.json()
                _cache_set(cache_key, {"raw": data, "count": len(data)})
                return {"raw": data, "count": len(data)}

            if response.status_code == 429:
                if attempt < 2:
                    time.sleep(2 ** attempt)
                    continue
                raise SecopError(
                    "secop_rate_limited",
                    "Limite de consultas a SECOP alcanzado. Intente en unos minutos.",
                    status_code=503,
                )

            if response.status_code >= 500:
                if attempt < 2:
                    time.sleep(2 ** attempt)
                    continue
                raise SecopError(
                    "secop_unavailable",
                    "El servicio SECOP no esta disponible en este momento.",
                    status_code=502,
                )

            if response.status_code >= 400:
                raise SecopError(
                    "secop_bad_request",
                    f"Error en parametros de busqueda: {response.text[:200]}",
                    status_code=422,
                )

        except httpx.TimeoutException:
            last_error = SecopError(
                "secop_timeout",
                "La consulta a SECOP excedio el tiempo limite.",
                status_code=504,
            )
            if attempt < 2:
                time.sleep(2 ** attempt)
                continue

        except httpx.ConnectError:
            last_error = SecopError(
                "secop_unreachable",
                "No se pudo conectar al servicio SECOP.",
                status_code=502,
            )
            if attempt < 2:
                time.sleep(2 ** attempt)
                continue

    raise last_error or SecopError("internal_error", "Error desconocido", status_code=500)


# ── API publica del servicio ─────────────────────────────────────────────────

class SecopError(Exception):
    def __init__(self, error_code: str, detail: str, status_code: int = 502):
        self.error_code = error_code
        self.detail = detail
        self.status_code = status_code
        super().__init__(detail)


def search_convocatorias(params: dict) -> dict:
    """Busca convocatorias en SECOP con los filtros dados.

    Retorna dict con keys: total, page, limit, pages, items
    """
    # Para obtener el total, hacemos una consulta de conteo
    count_params = _build_soql(params)
    count_only = {k: v for k, v in count_params.items()
                  if k not in ("$limit", "$offset", "$order")}
    count_only["$select"] = "count(*)"

    total = 0
    if "$where" in count_only or "$q" in count_only:
        try:
            resp = httpx.get(
                SECOP_BASE_URL,
                params=count_only,
                headers=_get_headers(),
                timeout=SECOP_TIMEOUT,
            )
            if resp.status_code == 200:
                count_data = resp.json()
                if count_data and isinstance(count_data, list):
                    total = int(count_data[0].get("count", 0))
        except Exception:
            total = 0

    # Consulta principal
    result = _secop_get(params)

    # Traducir registros
    items = [_translate_record(r) for r in result["raw"]]

    limit = params.get("limit", 50)
    page = params.get("page", 1)
    pages = max(1, (total + limit - 1) // limit) if total > 0 else 0

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
        "items": items,
    }


def get_convocatoria_by_id(proceso_id: str) -> dict | None:
    """Obtiene el detalle de una convocatoria por su ID."""
    params = {
        "q": "",
        "$where": f"id_del_proceso='{_escape(proceso_id)}'",
        "$select": ",".join(SELECT_FIELDS),
        "$limit": "1",
    }
    query_string = "&".join(f"{k}={v}" for k, v in params.items())
    query_params = {"$where": f"id_del_proceso='{_escape(proceso_id)}'"}

    result = _secop_get({"q": "", **query_params, "limit": 1, "page": 1})
    records = result.get("raw", [])
    if not records:
        return None
    return _translate_record(records[0])


# ── Facetas (cache 24h) ──────────────────────────────────────────────────────

_facetas_cache: tuple[float, dict] | None = None
FACETAS_TTL = 86400  # 24 horas

DEPARTAMENTOS_COLOMBIA = sorted([
    "Amazonas", "Antioquia", "Arauca", "Atlantico", "Bolivar",
    "Boyaca", "Caldas", "Caqueta", "Casanare", "Cauca", "Cesar",
    "Choco", "Cordoba", "Cundinamarca", "Distrito Capital de Bogota",
    "Guainia", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta",
    "Narino", "Norte de Santander", "Putumayo", "Quindio", "Risaralda",
    "San Andres, Providencia y Santa Catalina", "Santander", "Sucre",
    "Tolima", "Valle del Cauca", "Vaupes", "Vichada",
])


def get_facetas() -> dict:
    """Retorna las facetas (valores de filtros) desde cache o SECOP."""
    global _facetas_cache
    now = time.time()

    if _facetas_cache and (now - _facetas_cache[0]) < FACETAS_TTL:
        return _facetas_cache[1]

    # Intentar obtener de SECOP
    warning = None
    modalidades = []
    estados = []

    try:
        # Modalidades
        resp = httpx.get(
            SECOP_BASE_URL,
            params={
                "$select": "modalidad_de_contratacion,count(*)",
                "$group": "modalidad_de_contratacion",
                "$order": "count(*) DESC",
                "$limit": "50",
            },
            headers=_get_headers(),
            timeout=SECOP_TIMEOUT,
        )
        if resp.status_code == 200:
            data = resp.json()
            modalidades = [r["modalidad_de_contratacion"] for r in data
                          if r.get("modalidad_de_contratacion")]

        # Estados
        resp2 = httpx.get(
            SECOP_BASE_URL,
            params={
                "$select": "estado_del_procedimiento,count(*)",
                "$group": "estado_del_procedimiento",
                "$order": "count(*) DESC",
                "$limit": "20",
            },
            headers=_get_headers(),
            timeout=SECOP_TIMEOUT,
        )
        if resp2.status_code == 200:
            data2 = resp2.json()
            estados = [r["estado_del_procedimiento"] for r in data2
                      if r.get("estado_del_procedimiento")]
    except Exception:
        warning = "No se pudieron actualizar las facetas desde SECOP. Usando valores en cache."

    # Si no se obtuvieron de SECOP, usar valores predefinidos
    if not modalidades:
        modalidades = [
            "Contratacion directa", "Contratacion regimen especial",
            "Minima cuantia", "Seleccion Abreviada de Menor Cuantia",
            "Seleccion abreviada subasta inversa", "Licitacion publica",
            "Concurso de meritos abierto", "Licitacion publica Obra Publica",
        ]
    if not estados:
        estados = ["Publicado", "Seleccionado", "Evaluacion",
                   "Cancelado", "Abierto", "Borrador"]

    facetas = {
        "departamentos": DEPARTAMENTOS_COLOMBIA,
        "modalidades": sorted(modalidades),
        "estados": sorted(estados),
        "ordenes": [
            {"value": "fecha_desc", "label": "Mas recientes primero"},
            {"value": "fecha_asc", "label": "Mas antiguos primero"},
            {"value": "precio_desc", "label": "Mayor presupuesto primero"},
            {"value": "precio_asc", "label": "Menor presupuesto primero"},
        ],
        "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(now)),
    }
    if warning:
        facetas["warning"] = warning

    _facetas_cache = (now, facetas)
    return facetas
