"""Load product images into PostgreSQL and update product image_url fields."""

import mimetypes
from pathlib import Path

from sqlalchemy import text

from noor_foods_api.database import get_engine

ROOT_DIR = Path(__file__).resolve().parents[1]
IMAGES_DIR = ROOT_DIR / "images"
MAPPING_SQL = ROOT_DIR / "db" / "03-product-images.sql"
ALLOWED_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS product_images (
    filename TEXT PRIMARY KEY,
    content_type TEXT NOT NULL,
    data BYTEA NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
"""

UPSERT_IMAGE_SQL = """
INSERT INTO product_images (filename, content_type, data, updated_at)
VALUES (:filename, :content_type, :data, now())
ON CONFLICT (filename) DO UPDATE SET
    content_type = EXCLUDED.content_type,
    data = EXCLUDED.data,
    updated_at = now();
"""


def main() -> None:
    engine = get_engine()
    files = sorted(
        path
        for path in IMAGES_DIR.iterdir()
        if path.is_file() and path.suffix.lower() in ALLOWED_SUFFIXES
    )
    sql_mapping = MAPPING_SQL.read_text(encoding="utf-8")

    with engine.begin() as conn:
        conn.execute(text(CREATE_TABLE_SQL))
        for path in files:
            content_type, _ = mimetypes.guess_type(path.name)
            if content_type is None:
                content_type = (
                    "image/webp"
                    if path.suffix.lower() == ".webp"
                    else "application/octet-stream"
                )
            conn.execute(
                text(UPSERT_IMAGE_SQL),
                {
                    "filename": path.name,
                    "content_type": content_type,
                    "data": path.read_bytes(),
                },
            )
        result = conn.execute(text(sql_mapping))

    print(
        f"Synced {len(files)} images into product_images; "
        f"updated {result.rowcount} products."
    )


if __name__ == "__main__":
    main()
