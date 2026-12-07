import urllib.parse
from pathlib import Path

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand

from catalog.image_utils import optimize_image_file
from catalog.models import Brand, Category, ProductImage
from dashboard.banners.models import Banner, _extract_path
from dashboard.posters.models import Poster


class Command(BaseCommand):
    help = "Convert oversized stored PNG/JPG images to compressed WebP without deleting old keys."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Inspect without writing.")
        parser.add_argument("--min-kb", type=int, default=120, help="Only optimize files >= min KB (or non-webp).")

    def _optimize_key(self, key: str, max_w: int, max_h: int, min_bytes: int, dry_run: bool) -> str | None:
        key = urllib.parse.unquote(_extract_path(key)).lstrip("/")
        if not key or key.startswith("http"):
            return None
        try:
            with default_storage.open(key, "rb") as fh:
                raw = fh.read()
        except Exception as exc:
            self.stdout.write(f"  skip {key}: {exc}")
            return None

        if key.lower().endswith(".webp") and len(raw) < min_bytes:
            return None

        opt = optimize_image_file(ContentFile(raw, name=Path(key).name), max_width=max_w, max_height=max_h, quality=82)
        new_bytes = opt.read()
        opt.seek(0)
        if len(new_bytes) >= len(raw) and key.lower().endswith(".webp"):
            return None

        new_key = str(Path(key).with_suffix(".webp"))
        self.stdout.write(f"  {key} ({len(raw)//1024} KB) -> {new_key} ({len(new_bytes)//1024} KB)")
        if dry_run:
            return new_key
        saved_key = default_storage.save(new_key, opt)
        return saved_key

    def handle(self, *args, **opts):
        dry_run = opts["dry_run"]
        min_bytes = opts["min_kb"] * 1024

        for pi in ProductImage.objects.exclude(image=""):
            nk = self._optimize_key(pi.image.name, 1000, 1000, min_bytes, dry_run)
            if nk and not dry_run:
                pi.image.name = nk
                pi.save(update_fields=["image"])

        for c in Category.objects.exclude(image=""):
            nk = self._optimize_key(c.image.name, 800, 800, min_bytes, dry_run)
            if nk and not dry_run:
                c.image.name = nk
                c.save(update_fields=["image"])

        for b in Brand.objects.exclude(logo=""):
            nk = self._optimize_key(b.logo.name, 600, 600, min_bytes, dry_run)
            if nk and not dry_run:
                b.logo.name = nk
                b.save(update_fields=["logo"])

        for p in Poster.objects.all():
            changed = []
            if p.desktop_image:
                nk = self._optimize_key(p.desktop_image.name, 1600, 900, min_bytes, dry_run)
                if nk and not dry_run:
                    p.desktop_image.name = nk
                    changed.append("desktop_image")
            if p.mobile_image:
                nk = self._optimize_key(p.mobile_image.name, 768, 900, min_bytes, dry_run)
                if nk and not dry_run:
                    p.mobile_image.name = nk
                    changed.append("mobile_image")
            if changed:
                p.save(update_fields=changed)

        for bn in Banner.objects.all():
            changed = []
            for field, dims in (("desktop_image", (1600, 900)), ("tablet_image", (1024, 600)), ("mobile_image", (768, 600))):
                val = getattr(bn, field)
                if val:
                    nk = self._optimize_key(val, dims[0], dims[1], min_bytes, dry_run)
                    if nk and not dry_run:
                        setattr(bn, field, nk)
                        changed.append(field)
            if changed:
                bn.save(update_fields=changed)
