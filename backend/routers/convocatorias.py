"""Router de convocatorias: busqueda, detalle y facetas desde SECOP II."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from auth import get_optional_user
from database import get_db
from models import Bookmark, User
from schemas import (
    ConvocatoriaDetalle,
    ConvSearchParams,
    ErrorResponse,
    FacetasResponse,
    SearchResponse,
)
from services.secop import (
    SecopError,
    get_convocatoria_by_id,
    get_facetas,
    search_convocatorias,
)

router = APIRouter(prefix="/api/convocatorias", tags=["convocatorias"])


@router.get(
    "/search",
    response_model=SearchResponse,
    responses={
        422: {"model": ErrorResponse, "description": "Parametros invalidos"},
        502: {"model": ErrorResponse, "description": "SECOP no disponible"},
        503: {"model": ErrorResponse, "description": "Rate limit SECOP"},
        504: {"model": ErrorResponse, "description": "Timeout SECOP"},
    },
)
def search(
    params: ConvSearchParams = Depends(),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Busca convocatorias en SECOP II aplicando filtros."""
    # Validar que haya al menos un filtro
    has_filter = any([
        params.q, params.departamento, params.entidad,
        params.modalidad, params.estado, params.fecha_desde,
        params.fecha_hasta, params.cuantia_min, params.cuantia_max,
        params.adjudicado,
    ])
    if not has_filter:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Debe especificar al menos un criterio de busqueda",
        )

    try:
        result = search_convocatorias(params.model_dump(exclude_none=True))
    except SecopError as e:
        raise HTTPException(status_code=e.status_code, detail=e.detail)

    # Marcar bookmarks si el usuario esta autenticado
    if current_user:
        proceso_ids = [item["id"] for item in result["items"] if item.get("id")]
        if proceso_ids:
            bookmarks = (
                db.query(Bookmark)
                .filter(
                    Bookmark.user_id == current_user.id,
                    Bookmark.proceso_id.in_(proceso_ids),
                )
                .all()
            )
            bm_map = {b.proceso_id: b for b in bookmarks}
            for item in result["items"]:
                bm = bm_map.get(item["id"])
                if bm:
                    item["is_bookmarked"] = True
                    item["bookmark_id"] = bm.id

    return result


@router.get(
    "/facetas",
    response_model=FacetasResponse,
)
def facetas():
    """Retorna los valores disponibles para los filtros del portal."""
    return get_facetas()


@router.get(
    "/{proceso_id}",
    response_model=ConvocatoriaDetalle,
    responses={
        404: {"model": ErrorResponse, "description": "Convocatoria no encontrada"},
    },
)
def detalle(
    proceso_id: str,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    """Obtiene el detalle completo de una convocatoria por su ID."""
    try:
        conv = get_convocatoria_by_id(proceso_id)
    except SecopError as e:
        raise HTTPException(status_code=e.status_code, detail=e.detail)

    if conv is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Convocatoria {proceso_id} no encontrada en SECOP",
        )

    # Marcar bookmark
    if current_user:
        bm = (
            db.query(Bookmark)
            .filter(
                Bookmark.user_id == current_user.id,
                Bookmark.proceso_id == proceso_id,
            )
            .first()
        )
        if bm:
            conv["is_bookmarked"] = True
            conv["bookmark_id"] = bm.id

    return conv
