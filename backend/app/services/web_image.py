import asyncio
import ipaddress
import socket
from pathlib import PurePosixPath
from urllib.parse import unquote, urljoin, urlparse

import httpx

from app.core import config
from app.services import media as mediamod

MAX_BYTES = 64 * 1024 * 1024
MAX_REDIRECTS = 5
TIMEOUT = httpx.Timeout(connect=8.0, read=30.0, write=10.0, pool=8.0)
EXT_BY_TYPE = {"image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp", "image/avif": ".avif", "image/svg+xml": ".svg", "image/bmp": ".bmp", "image/tiff": ".tif"}


class WebImageError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def _host_of(url: str) -> str:
    try:
        p = urlparse(url)
    except ValueError:
        return ""
    return (p.hostname or "") if p.scheme in ("http", "https") else ""


async def _check(url: str) -> None:
    host = _host_of(url)
    if not host:
        raise WebImageError(422, "Only http and https picture addresses can be pasted.")
    try:
        infos = await asyncio.to_thread(socket.getaddrinfo, host, None)
    except OSError:
        raise WebImageError(503, f"Could not look up {host}. Check the internet connection.") from None
    for info in infos:
        ip = ipaddress.ip_address(str(info[4][0]).split("%")[0])
        if ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_unspecified or ip.is_reserved:
            raise WebImageError(422, "That picture address points to this computer or a reserved network and was refused.")


def _name(url: str, ctype: str) -> str:
    stem = PurePosixPath(unquote(urlparse(url).path)).name
    ext = EXT_BY_TYPE.get(ctype, "")
    if not stem:
        return f"Web picture{ext or '.png'}"
    if ext and not stem.lower().endswith(ext) and not (ext == ".jpg" and stem.lower().endswith(".jpeg")):
        stem = f"{PurePosixPath(stem).stem or 'Web picture'}{ext}"
    return stem[:120]


async def download(url: str) -> tuple[bytes, str, str]:
    current = url.strip()
    hops = 0
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT, follow_redirects=False, headers={"User-Agent": f"formdeck/{config.VERSION}", "Accept": "image/*"}) as client:
            while True:
                await _check(current)
                async with client.stream("GET", current) as res:
                    if res.status_code in (301, 302, 303, 307, 308):
                        hops += 1
                        loc = res.headers.get("location")
                        if not loc or hops > MAX_REDIRECTS:
                            raise WebImageError(502, "The picture address redirected too many times.")
                        current = urljoin(current, loc)
                        continue
                    if res.status_code != 200:
                        raise WebImageError(502, f"The website answered {res.status_code} instead of the picture.")
                    ctype = res.headers.get("content-type", "").split(";")[0].strip().lower()
                    if not ctype.startswith("image/"):
                        raise WebImageError(415, "That address is not a picture.")
                    if int(res.headers.get("content-length") or 0) > MAX_BYTES:
                        raise WebImageError(413, f"That picture is larger than {MAX_BYTES // (1024 * 1024)} MB.")
                    buf = bytearray()
                    async for chunk in res.aiter_bytes(65536):
                        buf.extend(chunk)
                        if len(buf) > MAX_BYTES:
                            raise WebImageError(413, f"That picture is larger than {MAX_BYTES // (1024 * 1024)} MB.")
                    return bytes(buf), ctype, current
    except httpx.TimeoutException:
        raise WebImageError(504, "The website took too long to send the picture.") from None
    except httpx.HTTPError:
        raise WebImageError(502, "The picture could not be downloaded. Check the address and the internet connection.") from None


async def import_url(url: str) -> dict:
    if len(url) > 8192:
        raise WebImageError(422, "That picture address is too long.")
    data, ctype, final = await download(url)
    if not data:
        raise WebImageError(502, "The website sent an empty picture.")
    name = _name(final, ctype)
    mime = mediamod.sniff_mime(data, name)
    if not mime.startswith("image/"):
        raise WebImageError(415, "That address is not a picture.")
    return mediamod.store().put(data, name, mime)
