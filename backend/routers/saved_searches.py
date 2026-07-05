"""Router de busquedas guardadas: CRUD y ejecucion."""

import json

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import SavedSearch, User
from schemas import (
    ErrorResponse,
    SavedSearchCreate,
    SavedSearchListResponse,
    SavedSearchResponse,
    SavedSearchUpdate,
    SearchResponse,
)
from services.secop import SecopError, search_convocatorias

router = APIRouter(prefix="/api/saved-searches", tags=["saved-searches"])


@router.get(
    "",
    response_model=SavedSearchListResponse,
    responses={401: {"model": ErrorResponse}},
)
def list_saved_searches(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lista las busquedas guardadas del usuario."""
    searches = (
        db.query(SavedSearch)
        .filter(SavedSearch.user_id == current_user.id)
        .order_by(SavedSearch.created_at.desc())
        .all()
    )
    items = []
    for s in searches:
        items.append(
            SavedSearchResponse(
                id=s.id,
                nombre=s.nombre,
                filtros_json=json.loads(s.filtros_json),
                created_at=s.created_at,
            )
        )
    return SavedSearchListResponse(total=len(items), items=items)


@router.post(
    "",
    response_model=SavedSearchResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def create_saved_search(
    body: SavedSearchCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Guarda una nueva busqueda."""
    # Validar limite
    count = (
        db.query(SavedSearch).filter(SavedSearch.user_id == current_user.id).count()
    )
    if count >= 50:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Has alcanzado el limite de 50 busquedas guardadas",
        )

    # Verificar nombre duplicado
    existing = (
        db.query(SavedSearch)
        .filter(
            SavedSearch.user_id == current_user.id,
            SavedSearch.nombre == body.nombre.strip(),
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya tienes una busqueda guardada con el nombre '{body.nombre}'",
        )

    search = SavedSearch(
        user_id=current_user.id,
        nombre=body.nombre.strip(),
        filtros_json=json.dumps(body.filtros_json),
    )
    db.add(search)
    db.commit()
    db.refresh(search)

    return SavedSearchResponse(
        id=search.id,
        nombre=search.nombre,
        filtros_json=json.loads(search.filtros_json),
        created_at=search.created_at,
    )


@router.get(
    "/{search_id}/execute",
    response_model=SearchResponse,
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
    },
)
def execute_saved_search(
    search_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Ejecuta una busqueda guardada y retorna los resultados actuales."""
    search = (
        db.query(SavedSearch)
        .filter(
            SavedSearch.id == search_id,
            SavedSearch.user_id == current_user.id,
        )
        .first()
    )
    if not search:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Busqueda guardada con id {search_id} no encontrada",
        )

    filtros = json.loads(search.filtros_json)
    # Asegurar valores por defecto
    filtros.setdefault("page", 1)
    filtros.setdefault("limit", 50)
    # Limpiar None y strings vacios
    clean = {k: v for k, v in filtros.items() if v is not None and v != ""}

    # Verificar que haya al menos un filtro
    filtrable = {
        k: v for k, v in clean.items()
        if k in ("q", "departamento", "entidad", "modalidad",
                 "estado", "fecha_desde", "fecha_hasta",
                 "cuantia_min", "cuantia_max", "adjudicado")
    }
    if not filtrable:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="La busqueda guardada no tiene filtros activos",
        )

    try:
        result = search_convocatorias(clean)
    except SecopError as e:
        raise HTTPException(status_code=e.status_code, detail=e.detail)

    return result


@router.delete(
    "/{search_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
    },
)
def delete_saved_search(
    search_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Elimina una busqueda guardada."""
    search = (
        db.query(SavedSearch)
        .filter(
            SavedSearch.id == search_id,
            SavedSearch.user_id == current_user.id,
        )
        .first()
    )
    if not search:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Busqueda guardada con id {search_id} no encontrada",
        )
    db.delete(search)
    db.commit()
    return None
