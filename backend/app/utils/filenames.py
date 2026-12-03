"""Safe handling of user-supplied file and folder names.

Important: a user-supplied name is only ever a *display name* stored in the
database. It is never used to build a path on disk, which is what prevents
path traversal attacks such as ``../../etc/passwd``.
"""

import mimetypes
import re
import unicodedata
from urllib.parse import quote

from app.core.exceptions import AppError

MAX_NAME_LENGTH = 255
_FORBIDDEN_CHARS = set('<>:"|?*\\/')
_WINDOWS_RESERVED = {
    "CON", "PRN", "AUX", "NUL",
    *(f"COM{i}" for i in range(1, 10)),
    *(f"LPT{i}" for i in range(1, 10)),
}  # fmt: skip

CATEGORY_EXTENSIONS: dict[str, set[str]] = {
    "image": {"png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "tiff", "heic"},
    "document": {
        "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv",
        "odt", "ods", "odp", "rtf", "json", "xml", "log",
    },
    "video": {"mp4", "webm", "mov", "avi", "mkv", "wmv", "m4v"},
    "audio": {"mp3", "wav", "ogg", "m4a", "flac", "aac"},
    "archive": {"zip", "rar", "7z", "tar", "gz", "bz2", "xz"},
}  # fmt: skip
CATEGORIES = [*CATEGORY_EXTENSIONS.keys(), "other"]

# Only these types may be shown inline in the browser. SVG and HTML are left
# out on purpose because they can carry scripts.
_PREVIEW: dict[str, tuple[str, str]] = {
    "png": ("image", "image/png"),
    "jpg": ("image", "image/jpeg"),
    "jpeg": ("image", "image/jpeg"),
    "gif": ("image", "image/gif"),
    "webp": ("image", "image/webp"),
    "bmp": ("image", "image/bmp"),
    "pdf": ("pdf", "application/pdf"),
    "mp3": ("audio", "audio/mpeg"),
    "wav": ("audio", "audio/wav"),
    "ogg": ("audio", "audio/ogg"),
    "m4a": ("audio", "audio/mp4"),
    "mp4": ("video", "video/mp4"),
    "webm": ("video", "video/webm"),
}
_TEXT_PREVIEW = {
    "txt", "md", "csv", "json", "log", "xml", "yml", "yaml", "ini", "py", "js",
    "jsx", "ts", "tsx", "css", "sql", "toml",
}  # fmt: skip
for _ext in _TEXT_PREVIEW:
    _PREVIEW[_ext] = ("text", "text/plain; charset=utf-8")


def sanitize_name(raw: str | None, kind: str = "File") -> str:
    """Clean a display name. Raises a 400 error when nothing usable is left."""
    name = unicodedata.normalize("NFC", raw or "")
    # Browsers may send a full path. Keep only the last part.
    name = name.replace("\\", "/").split("/")[-1]
    name = "".join(ch for ch in name if ch.isprintable() and ch not in _FORBIDDEN_CHARS)
    name = re.sub(r"\s+", " ", name).strip().rstrip(". ")

    if not name or name in {".", ".."}:
        raise AppError(400, "INVALID_NAME", f"{kind} name is empty or not allowed.")

    stem = name.split(".")[0].upper()
    if stem in _WINDOWS_RESERVED:
        name = f"_{name}"

    if len(name) > MAX_NAME_LENGTH:
        extension = get_extension(name)
        suffix = f".{extension}" if extension else ""
        name = name[: MAX_NAME_LENGTH - len(suffix)].rstrip(". ") + suffix
    return name


def get_extension(name: str) -> str:
    """Lower-case extension without the dot. Empty string when there is none."""
    if "." not in name[1:]:
        return ""
    extension = name.rsplit(".", 1)[1].lower()
    if not extension or len(extension) > 32 or not extension.isalnum():
        return ""
    return extension


def split_name(name: str) -> tuple[str, str]:
    """Split 'report.pdf' into ('report', '.pdf'). Used to build 'report (1).pdf'."""
    extension = get_extension(name)
    if not extension:
        return name, ""
    return name[: -(len(extension) + 1)], name[-(len(extension) + 1) :]


def guess_mime_type(name: str) -> str:
    """The type is derived from the name on the server. The browser's claim is not trusted."""
    mime, _ = mimetypes.guess_type(name)
    return mime or "application/octet-stream"


def category_for(extension: str) -> str:
    for category, extensions in CATEGORY_EXTENSIONS.items():
        if extension in extensions:
            return category
    return "other"


def preview_kind_for(extension: str) -> str | None:
    entry = _PREVIEW.get(extension)
    return entry[0] if entry else None


def preview_mime_for(extension: str) -> str | None:
    entry = _PREVIEW.get(extension)
    return entry[1] if entry else None


def content_disposition(name: str, inline: bool = False) -> str:
    """Build a safe Content-Disposition header value (RFC 6266)."""
    disposition = "inline" if inline else "attachment"
    ascii_name = name.encode("ascii", "ignore").decode("ascii")
    ascii_name = re.sub(r'[\r\n"\\;]', "_", ascii_name).strip() or "download"
    return f"{disposition}; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(name, safe='')}"


def normalize_extension_list(values: list[str]) -> list[str]:
    cleaned = {v.strip().lower().lstrip(".") for v in values if v and v.strip()}
    return sorted(e for e in cleaned if e.isalnum() and len(e) <= 32)
