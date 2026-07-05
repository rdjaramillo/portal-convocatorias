"""Schemas Pydantic para request/response del Portal de Convocatorias."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional
from pydantic import BaseModel, EmailStr, Field, model_validator


# ── Auth ────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=72)


class UserLogin(BaseModel):
    username: str  # email
    password: str


class UserResponse(BaseModel):
    id: int
    email: str
    name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = 86400
    user: UserResponse


# ── Convocatorias ────────────────────────────────────────────────────────────

class ConvocatoriaLista(BaseModel):
    """Campos resumidos de una convocatoria (lista de resultados)."""
    id: str
    titulo: Optional[str] = None
    descripcion: Optional[str] = None
    entidad: Optional[str] = None
    departamento: Optional[str] = None
    ciudad: Optional[str] = None
    modalidad: Optional[str] = None
    estado: Optional[str] = None
    fase: Optional[str] = None
    precio_base: Optional[float] = None
    moneda: str = "COP"
    fecha_publicacion: Optional[str] = None
    fecha_ultima_actualizacion: Optional[str] = None
    url_secop: Optional[str] = None
    adjudicado: Optional[bool] = None
    valor_adjudicado: Optional[float] = None
    proveedor: Optional[str] = None
    duracion: Optional[float] = None
    unidad_duracion: Optional[str] = None
    tipo_contrato: Optional[str] = None
    categoria_unspsc: Optional[str] = None
    is_bookmarked: bool = False
    bookmark_id: Optional[int] = None


class ConvocatoriaDetalle(ConvocatoriaLista):
    """Campos extendidos para la vista de detalle."""
    nit_entidad: Optional[str] = None
    orden: Optional[str] = None
    subtipo_contrato: Optional[str] = None
    categorias_adicionales: Optional[str] = None
    fecha_adjudicacion: Optional[str] = None
    nit_proveedor: Optional[str] = None
    id_adjudicacion: Optional[str] = None
    lotes: Optional[int] = None
    proveedores_invitados: Optional[int] = None
    codigo_entidad: Optional[int] = None
    id_portafolio: Optional[str] = None
    estado_apertura: Optional[str] = None


class ConvSearchParams(BaseModel):
    """Parametros de busqueda de convocatorias."""
    q: Optional[str] = Field(default=None, max_length=200)
    departamento: Optional[str] = None
    entidad: Optional[str] = None
    modalidad: Optional[str] = None
    estado: Optional[str] = None
    fecha_desde: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    fecha_hasta: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    cuantia_min: Optional[float] = Field(default=None, ge=0)
    cuantia_max: Optional[float] = Field(default=None, ge=0)
    adjudicado: Optional[str] = Field(default=None, pattern=r"^(SI|NO)$")
    page: int = Field(default=1, ge=1)
    limit: int = Field(default=50, ge=1, le=100)

    @model_validator(mode="after")
    def check_fechas(self) -> "ConvSearchParams":
        if self.fecha_desde and self.fecha_hasta and self.fecha_desde > self.fecha_hasta:
            raise ValueError("fecha_desde debe ser <= fecha_hasta")
        if self.cuantia_min and self.cuantia_max and self.cuantia_min > self.cuantia_max:
            raise ValueError("cuantia_min debe ser <= cuantia_max")
        return self


class SearchResponse(BaseModel):
    total: int
    page: int
    limit: int
    pages: int
    items: list[ConvocatoriaLista]


class FacetasResponse(BaseModel):
    departamentos: list[str]
    modalidades: list[str]
    estados: list[str]
    ordenes: list[dict[str, str]]
    updated_at: str
    warning: Optional[str] = None


# ── Bookmarks ────────────────────────────────────────────────────────────────

class BookmarkCreate(BaseModel):
    proceso_id: str = Field(min_length=1, max_length=50)
    nota: Optional[str] = Field(default=None, max_length=500)


class BookmarkResponse(BaseModel):
    id: int
    proceso_id: str
    nota: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class BookmarkStatus(BaseModel):
    is_bookmarked: bool
    bookmark_id: Optional[int] = None
    nota: Optional[str] = None
    created_at: Optional[datetime] = None


class BookmarkLista(BaseModel):
    bookmark_id: int
    proceso_id: str
    nota: Optional[str] = None
    created_at: datetime
    convocatoria: Optional[ConvocatoriaLista] = None
    no_disponible: bool = False
    mensaje: Optional[str] = None


class BookmarkListResponse(BaseModel):
    total: int
    items: list[BookmarkLista]


# ── Saved Searches ───────────────────────────────────────────────────────────

class SavedSearchCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    filtros_json: dict[str, Any]

    @model_validator(mode="after")
    def check_filtros(self) -> "SavedSearchCreate":
        filtros = self.filtros_json
        filtrable = {k: v for k, v in filtros.items()
                     if v is not None and v != "" and k in (
                         "q", "departamento", "entidad", "modalidad",
                         "estado", "fecha_desde", "fecha_hasta",
                         "cuantia_min", "cuantia_max", "adjudicado"
                     )}
        if not filtrable:
            raise ValueError("La busqueda debe tener al menos un filtro activo")
        return self


class SavedSearchUpdate(BaseModel):
    nombre: Optional[str] = Field(default=None, min_length=1, max_length=100)
    filtros_json: Optional[dict[str, Any]] = None


class SavedSearchResponse(BaseModel):
    id: int
    nombre: Optional[str] = None
    filtros_json: Any
    created_at: datetime

    model_config = {"from_attributes": True}


class SavedSearchListResponse(BaseModel):
    total: int
    items: list[SavedSearchResponse]


# ── Comunes ──────────────────────────────────────────────────────────────────

class ErrorResponse(BaseModel):
    error: str
    detail: Any
    timestamp: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    timestamp: str
    services: dict[str, str]
    version: str
