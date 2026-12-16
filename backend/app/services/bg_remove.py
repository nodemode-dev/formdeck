import io
import threading

from PIL import Image, ImageChops, ImageOps

from app.core import config
from app.services import bg_model

MAX_PIXELS = 64_000_000
MAX_BYTES = 256 * 1024 * 1024
FORMATS = ("PNG", "JPEG", "WEBP", "GIF", "BMP", "TIFF")
SIDE = 320
MEAN = (0.485, 0.456, 0.406)
STD = (0.229, 0.224, 0.225)

_lock = threading.Lock()
_run_lock = threading.Lock()
_cut_lock = threading.Lock()
_session: list = []


class Missing(Exception):
    pass


class Unavailable(Exception):
    pass


class Unreadable(ValueError):
    pass


class TooLarge(ValueError):
    pass


def forget() -> None:
    with _lock:
        _session.clear()


def _first_line(exc: Exception) -> str:
    text = str(exc).strip()
    return text.splitlines()[0][:160] if text else type(exc).__name__


def session():
    if config.on_android():
        raise Unavailable(bg_model.WINDOW)
    if not bg_model.runtime():
        raise Unavailable("This engine cannot run the background model: the model runtime is not installed. Reinstall the engine (./formdeck install) to add it.")
    if not bg_model.installed():
        raise Missing(f"{bg_model.NAME} is not installed yet ({round(bg_model.SIZE / 1_000_000)} MB, {bg_model.LICENSE}). Install it once to remove backgrounds.")
    with _lock:
        if not _session:
            import onnxruntime as ort

            options = ort.SessionOptions()
            options.enable_cpu_mem_arena = False
            try:
                _session.append(ort.InferenceSession(str(bg_model.path()), options, providers=["CPUExecutionProvider"]))
            except Exception as exc:
                raise Unavailable(f"{bg_model.NAME} could not be loaded ({_first_line(exc)}). Remove it and install it again.") from exc
        return _session[0]


def matte(image: Image.Image) -> Image.Image:
    import numpy as np

    sess = session()
    im = np.array(image.convert("RGB").resize((SIDE, SIDE), Image.Resampling.LANCZOS)).astype(np.float64)
    im = im / max(float(np.max(im)), 1e-6)
    x = np.stack([(im[:, :, c] - m) / d for c, (m, d) in enumerate(zip(MEAN, STD))])[None].astype(np.float32)
    try:
        with _run_lock:
            pred = sess.run(None, {sess.get_inputs()[0].name: x})[0][:, 0, :, :]
    except Exception as exc:
        raise Unavailable(f"{bg_model.NAME} did not run on this picture ({_first_line(exc)}).") from exc
    pred = np.squeeze(pred).astype(np.float64)
    pred = (pred - pred.min()) / max(float(pred.max() - pred.min()), 1e-6)
    return Image.fromarray((pred.clip(0, 1) * 255).astype("uint8"), mode="L").resize(image.size, Image.Resampling.LANCZOS)


def _open(data: bytes) -> Image.Image:
    try:
        source = Image.open(io.BytesIO(data), formats=FORMATS)
    except Exception as exc:
        raise Unreadable("That file is not a picture the background can be removed from (PNG, JPEG, WebP, GIF, BMP or TIFF).") from exc
    width, height = source.size
    if width * height > MAX_PIXELS:
        raise TooLarge(f"The picture is {width} by {height} pixels, over the {MAX_PIXELS // 1_000_000}-megapixel limit for removing its background.")
    try:
        source.load()
        return ImageOps.exif_transpose(source).convert("RGBA")
    except Exception as exc:
        raise Unreadable("The picture could not be read.") from exc


def coverage(alpha: Image.Image) -> float:
    hist = alpha.histogram()
    total = sum(hist)
    return sum(hist[128:]) / total if total else 0.0


def apply(data: bytes, mask_png: bytes) -> tuple[bytes, float, tuple[int, int]]:
    if len(data) > MAX_BYTES:
        raise TooLarge(f"The picture file is over {MAX_BYTES // (1024 * 1024)} MB, too large for removing its background.")
    try:
        mask = Image.open(io.BytesIO(mask_png), formats=("PNG",))
        mask.load()
        mask = mask.convert("L")
    except Exception as exc:
        raise Unreadable("The mask the window made could not be read.") from exc
    with _cut_lock:
        image = _open(data)
        alpha = ImageChops.multiply(image.getchannel("A"), mask.resize(image.size, Image.Resampling.LANCZOS))
        image.putalpha(alpha)
        out = io.BytesIO()
        image.save(out, format="PNG")
        return out.getvalue(), coverage(alpha), image.size


def cut(data: bytes) -> tuple[bytes, float, tuple[int, int]]:
    session()
    if len(data) > MAX_BYTES:
        raise TooLarge(f"The picture file is over {MAX_BYTES // (1024 * 1024)} MB, too large for removing its background.")
    with _cut_lock:
        image = _open(data)
        mask = matte(image)
        alpha = ImageChops.multiply(image.getchannel("A"), mask)
        image.putalpha(alpha)
        out = io.BytesIO()
        image.save(out, format="PNG")
        return out.getvalue(), coverage(alpha), image.size
