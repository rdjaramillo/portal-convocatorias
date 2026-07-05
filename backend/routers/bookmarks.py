"""Router de bookmarks: guardar, listar y eliminar convocatorias guardadas."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import Bookmark, User
from schemas import (
    BookmarkCreate,
    BookmarkLista,
    BookmarkListResponse,
    BookmarkResponse,
    BookmarkStatus,
    ErrorResponse,
)
from services.secop import SecopError, get_convocatoria_by_id, search_convocatorias

router = APIRouter(prefix="/api/bookmarks", tags=["bookmarks"])


@router.get(
    "",
    response_model=BookmarkListResponse,
    responses={401: {"model": ErrorResponse}},
)
def list_bookmarks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Lista los bookmarks del usuario autenticado."""
    bookmarks = (
        db.query(Bookmark)
        .filter(Bookmark.user_id == current_user.id)
        .order_by(Bookmark.created_at.desc())
        .all()
    )

    items = []
    for bm in bookmarks:
        entry = BookmarkLista(
            bookmark_id=bm.id,
            proceso_id=bm.proceso_id,
            nota=bm.nota,
            created_at=bm.created_at,
        )
        try:
            conv = get_convocatoria_by_id(bm.proceso_id)
            if conv:
                entry.convocatoria = conv  # type: ignore
            else:
                entry.no_disponible = True
                entry.mensaje = "Esta convocatoria ya no esta disponible en SECOP"
        except SecopError:
            entry.no_disponible = True
            entry.mensaje = "No se pudo consultar SECOP en este momento"

        items.append(entry)

    return BookmarkListResponse(total=len(items), items=items)


@router.post(
    "",
    response_model=BookmarkResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def create_bookmark(
    body: BookmarkCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Guarda una convocatoria como bookmark."""
    # Validar limite
    count = db.query(Bookmark).filter(Bookmark.user_id == current_user.id).count()
    if count >= 500:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Has alcanzado el limite de 500 bookmarks",
        )

    # Verificar duplicado
    existing = (
        db.query(Bookmark)
        .filter(
            Bookmark.user_id == current_user.id,
            Bookmark.proceso_id == body.proceso_id,
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya tienes guardada la convocatoria {body.proceso_id}",
        )

    bookmark = Bookmark(
        user_id=current_user.id,
        proceso_id=body.proceso_id,
        nota=body.nota,
    )
    db.add(bookmark)
    db.commit()
    db.refresh(bookmark)
    return bookmark


@router.delete(
    "/{bookmark_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
    },
)
def delete_bookmark(
    bookmark_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Elimina un bookmark por su ID."""
    bookmark = (
        db.query(Bookmark)
        .filter(
            Bookmark.id == bookmark_id,
            Bookmark.user_id == current_user.id,
        )
        .first()
    )
    if not bookmark:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Bookmark con id {bookmark_id} no encontrado",
        )
    db.delete(bookmark)
    db.commit()
    return None


@router.get(
    "/check/{proceso_id}",
    response_model=BookmarkStatus,
    responses={401: {"model": ErrorResponse}},
)
def check_bookmark(
    proceso_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Verifica si una convocatoria esta en los bookmarks del usuario."""
    bm = (
        db.query(Bookmark)
        .filter(
            Bookmark.user_id == current_user.id,
            Bookmark.proceso_id == proceso_id,
        )
        .first()
    )
    if bm:
        return BookmarkStatus(
            is_bookmarked=True,
            bookmark_id=bm.id,
            nota=bm.nota,
            created_at=bm.created_at,
        )
    return BookmarkStatus(is_bookmarked=False)
