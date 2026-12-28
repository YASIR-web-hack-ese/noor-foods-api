import mimetypes
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Response, status
from sqlalchemy import text

from ..dependencies import SessionDep

router = APIRouter(prefix="/images", tags=["images"])
IMAGES_DIR = Path(__file__).resolve().parents[3] / "images"


@router.get("")
def list_images(session: SessionDep) -> list[dict[str, Any]]:
    rows = session.exec(
        text(
            "SELECT filename, content_type, octet_length(data) "
            "FROM product_images ORDER BY filename"
        )
    ).all()
    return [
        {
            "filename": row[0],
            "content_type": row[1],
            "size_bytes": row[2],
            "url": f"/images/{row[0]}",
        }
        for row in rows
    ]


@router.get("/{filename}")
def get_image(filename: str, session: SessionDep) -> Response:
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image filename",
        )

    row = session.exec(
        text(
            "SELECT content_type, data FROM product_images "
            "WHERE filename = :filename"
        ),
        params={"filename": filename},
    ).first()

    if row is not None:
        return Response(
            content=bytes(row[1]),
            media_type=row[0],
            headers={"Cache-Control": "public, max-age=86400"},
        )

    local_path = IMAGES_DIR / filename
    if local_path.is_file():
        media_type, _ = mimetypes.guess_type(local_path.name)
        return Response(
            content=local_path.read_bytes(),
            media_type=media_type or "application/octet-stream",
            headers={"Cache-Control": "public, max-age=86400"},
        )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Image not found",
    )
