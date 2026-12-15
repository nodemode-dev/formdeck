import asyncio
import base64
import binascii
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.responses import FileResponse
from starlette.datastructures import UploadFile

from app.services import bg_model, bg_remove
from app.services import media as mediamod

router = APIRouter()
RASTER = ("image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/tiff")
TOO_BIG = f"The picture file is over {bg_remove.MAX_BYTES // (1024 * 1024)} MB, too large for removing its background."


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
        if (upload.size or 0) > bg_remove.MAX_BYTES:
            raise HTTPException(413, TOO_BIG)
        data = await upload.read()
        if len(data) > bg_remove.MAX_BYTES:
            raise HTTPException(413, TOO_BIG)
        return data, upload.filename or "picture"
    try:
        body = await request.json()
    except ValueError:
        raise HTTPException(400, "Send JSON {media: <media id>} or a picture as a file field named file.") from None
    return await _media(str((body or {}).get("media") or "") if isinstance(body, dict) else "")


async def _media(media_id: str) -> tuple[bytes, str]:
    store = mediamod.store()
    path = store.path(media_id)
    info = store.info(media_id) if path else None
    if path is None or info is None:
        raise HTTPException(404, "no such media")
    if info.get("mime") not in RASTER:
        raise HTTPException(415, "Only PNG, JPEG, WebP, GIF, BMP and TIFF pictures can have their background removed.")
    if path.stat().st_size > bg_remove.MAX_BYTES:
        raise HTTPException(413, TOO_BIG)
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


@router.get("/background/model/file", response_model=None)
def model_file() -> FileResponse:
    if not bg_model.installed():
        raise HTTPException(409, f"{bg_model.NAME} is not installed yet.", headers={bg_model.HEADER: bg_model.ID})
    return FileResponse(bg_model.path(), media_type="application/octet-stream", headers={"Cache-Control": "no-store"})


@router.post("/background/apply")
async def apply_mask(body: dict) -> dict:
    data, name = await _media(str(body.get("media") or ""))
    try:
        mask = base64.b64decode(str(body.get("mask") or ""), validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(400, "The mask must be a base64 PNG.") from None
    started = time.monotonic()
    try:
        png, cover, _size = await asyncio.to_thread(bg_remove.apply, data, mask)
    except bg_remove.TooLarge as exc:
        raise HTTPException(413, str(exc)) from None
    except bg_remove.Unreadable as exc:
        raise HTTPException(415, str(exc)) from None
    meta = await asyncio.to_thread(mediamod.store().put, png, f"{Path(name).stem or 'picture'} (no background).png", "image/png")
    return {"media": meta, "coverage": round(cover, 4), "ms": round((time.monotonic() - started) * 1000)}
