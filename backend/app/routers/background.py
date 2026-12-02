import asyncio
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, Response
from starlette.datastructures import UploadFile

from app.core import config
from app.services import bg_model, bg_remove
from app.services import media as mediamod

router = APIRouter()
RASTER = ("image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/tiff")


@router.get("/background/model")
def model_status() -> dict:
    return bg_model.status()


@router.post("/background/model", status_code=202)
def model_install() -> dict:
    return bg_model.start()


@router.delete("/background/model")
async def model_remove() -> dict:
    return await asyncio.to_thread(bg_model.remove)


async def _source(request: Request) -> tuple[bytes, str]:
    if request.headers.get("content-type", "").startswith("multipart/form-data"):
        form = await request.form()
        upload = form.get("file")
        if not isinstance(upload, UploadFile):
            raise HTTPException(400, "Send the picture as a file field named file.")
        data = await upload.read()
        if len(data) > config.MAX_UPLOAD_BYTES:
            raise HTTPException(413, f"{upload.filename or 'That file'} is larger than 1 GB")
        return data, upload.filename or "picture"
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "Send JSON {media: <media id>} or a picture as a file field named file.") from None
    media_id = str((body or {}).get("media") or "") if isinstance(body, dict) else ""
    store = mediamod.store()
    path = store.path(media_id)
    info = store.info(media_id) if path else None
    if path is None or info is None:
        raise HTTPException(404, "no such media")
    if info.get("mime") not in RASTER:
        raise HTTPException(415, "Only PNG, JPEG, WebP, GIF, BMP and TIFF pictures can have their background removed.")
    return await asyncio.to_thread(path.read_bytes), str(info.get("name") or "picture")


@router.post("/background/remove", response_model=None)
async def remove_background(request: Request, format: str = "") -> Response | dict:
    data, name = await _source(request)
    started = time.monotonic()
    try:
        png, cover, _size = await asyncio.to_thread(bg_remove.cut, data)
    except bg_remove.Missing as exc:
        raise HTTPException(409, str(exc), headers={bg_model.HEADER: bg_model.ID}) from None
    except bg_remove.Unavailable as exc:
        raise HTTPException(503, str(exc)) from None
    except bg_remove.TooLarge as exc:
        raise HTTPException(413, str(exc)) from None
    except bg_remove.Unreadable as exc:
        raise HTTPException(415, str(exc)) from None
    ms = round((time.monotonic() - started) * 1000)
    if format == "png":
        return Response(png, media_type="image/png", headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"})
    meta = await asyncio.to_thread(mediamod.store().put, png, f"{Path(name).stem or 'picture'} (no background).png", "image/png")
    return {"media": meta, "coverage": round(cover, 4), "ms": ms}
