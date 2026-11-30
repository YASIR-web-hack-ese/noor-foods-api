import logging
import time
from collections.abc import Awaitable, Callable
from importlib import import_module
from pathlib import Path

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from .config import configure_logging, get_settings
from .routers import categories, orders, products

configure_logging(debug=get_settings().debug)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Noor Foods API",
    description="Products, orders and stock for Noor Foods.",
)

app.include_router(categories.router)
app.include_router(products.router)
app.include_router(orders.router)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
FRONTEND_INDEX = PROJECT_ROOT / "index.html"
FRONTEND_STYLES = PROJECT_ROOT / "styles.css"
FRONTEND_SCRIPT = PROJECT_ROOT / "app.js"
FRONTEND_IMAGES = PROJECT_ROOT / "images"

app.mount("/images", StaticFiles(directory=FRONTEND_IMAGES), name="images")


app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(
    request: Request,
    call_next: Callable[[Request], Awaitable[Response]],
) -> Response:
    start_time = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        process_time = (time.perf_counter() - start_time) * 1000
        logger.exception(
            "%s %s failed after %.2fms",
            request.method,
            request.url.path,
            process_time,
        )
        raise

    process_time = (time.perf_counter() - start_time) * 1000
    logger.info(
        "%s %s completed in %.2fms with status code %s",
        request.method,
        request.url.path,
        process_time,
        response.status_code,
    )
    return response


def handle_integrity_error(
    request: Request, exc: Exception
) -> JSONResponse:
    logger.warning(
        "Integrity error on %s: %s", request.url.path, getattr(exc, "orig", exc)
    )
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={
            "detail": "This conflicts with existing data, such as a "
            "duplicate value or a row that is still in use."
        },
    )


try:
    integrity_error = import_module("sqlalchemy.exc").IntegrityError
except ModuleNotFoundError:
    integrity_error = None

if integrity_error is not None:
    app.add_exception_handler(integrity_error, handle_integrity_error)


@app.get("/", include_in_schema=False)
def read_root() -> FileResponse:
    return FileResponse(FRONTEND_INDEX, media_type="text/html")


@app.get("/styles.css", include_in_schema=False)
def serve_stylesheet() -> FileResponse:
    return FileResponse(FRONTEND_STYLES, media_type="text/css")


@app.get("/app.js", include_in_schema=False)
def serve_frontend_script() -> FileResponse:
    return FileResponse(FRONTEND_SCRIPT, media_type="application/javascript")
