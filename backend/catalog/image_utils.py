from io import BytesIO
from pathlib import Path

from django.core.files.base import ContentFile
from PIL import Image, ImageOps


def optimize_image_file(
    file_obj,
    *,
    max_width: int = 1600,
    max_height: int = 1600,
    quality: int = 82,
):
    if not file_obj:
        return file_obj
    orig_name = getattr(file_obj, "name", "image.webp") or "image.webp"
    if orig_name.lower().endswith(".svg"):
        return file_obj
    try:
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        with Image.open(file_obj) as img:
            if getattr(img, "is_animated", False):
                if hasattr(file_obj, "seek"):
                    file_obj.seek(0)
                return file_obj
            img = ImageOps.exif_transpose(img)
            if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
                img = img.convert("RGBA")
            elif img.mode != "RGB":
                img = img.convert("RGB")
            img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
            buf = BytesIO()
            img.save(buf, format="WEBP", quality=quality, method=4)
            data = buf.getvalue()
        stem = Path(orig_name).stem or "image"
        return ContentFile(data, name=f"{stem}.webp")
    except Exception:
        if hasattr(file_obj, "seek"):
            file_obj.seek(0)
        return file_obj
