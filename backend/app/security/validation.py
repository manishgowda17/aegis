"""Upload validation, filename sanitization, and magic-byte inspection for audio, video & screenshots."""

from pathlib import Path
import re
from fastapi import HTTPException, UploadFile, status

ALLOWED_AUDIO_EXTENSIONS = {".mp3", ".wav", ".m4a"}
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm"}
ALLOWED_IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
ALLOWED_EXTENSIONS = ALLOWED_AUDIO_EXTENSIONS | ALLOWED_VIDEO_EXTENSIONS | ALLOWED_IMAGE_EXTENSIONS

ALLOWED_MIME_PREFIXES = (
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/x-wav",
    "audio/wave",
    "audio/mp4",
    "audio/x-m4a",
    "audio/m4a",
    "audio/aac",
    "video/mp4",
    "video/quicktime",
    "video/webm",
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "application/octet-stream",
)

FILENAME_SAFE_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str | None) -> str:
    """Sanitize uploaded filename to prevent path traversal or unsafe characters."""
    if not filename:
        return "upload.bin"
    base = Path(filename).name
    cleaned = FILENAME_SAFE_RE.sub("_", base).strip("._")
    if not cleaned:
        return "upload.bin"
    return cleaned[:120]


def detect_media_kind(extension: str) -> str:
    ext = extension.lower()
    if ext in ALLOWED_AUDIO_EXTENSIONS:
        return "audio"
    if ext in ALLOWED_VIDEO_EXTENSIONS:
        return "video"
    if ext in ALLOWED_IMAGE_EXTENSIONS:
        return "image"
    return "unknown"


def verify_magic_bytes(header: bytes, extension: str) -> bool:
    """Perform basic header signature validation for allowed audio, video, and screenshot formats."""
    if len(header) < 4:
        return False
    ext = extension.lower()
    if ext == ".wav":
        return header[:4] == b"RIFF" and len(header) >= 12 and header[8:12] == b"WAVE"
    if ext == ".mp3":
        return header[:3] == b"ID3" or (header[0] == 0xFF and (header[1] & 0xE0) == 0xE0)
    if ext in {".m4a", ".mp4", ".mov"}:
        return len(header) >= 8 and header[4:8] in {b"ftyp", b"moov", b"wide", b"free", b"mdat"}
    if ext == ".webm":
        return header[:4] == b"\x1a\x45\xdf\xa3"
    if ext == ".png":
        return header[:8] == b"\x89PNG\r\n\x1a\n"
    if ext in {".jpg", ".jpeg"}:
        return header[:3] == b"\xff\xd8\xff"
    if ext == ".webp":
        return header[:4] == b"RIFF" and len(header) >= 12 and header[8:12] == b"WEBP"
    return False


async def validate_and_read_upload(
    file: UploadFile,
    max_bytes: int,
    allowed_kinds: set[str] | None = None,
) -> tuple[str, str, str, bytes]:
    """Validate extension, MIME type, size, and magic bytes; return (safe_name, media_kind, mime, content)."""
    safe_name = sanitize_filename(file.filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file format '{ext or 'none'}'. "
                "Allowed audio: MP3, WAV, M4A. Allowed video: MP4, MOV, WebM. Allowed screenshots: PNG, JPG, WEBP."
            ),
        )

    media_kind = detect_media_kind(ext)
    if allowed_kinds and media_kind not in allowed_kinds:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This endpoint only accepts {', '.join(sorted(allowed_kinds))} files (received {media_kind}).",
        )

    content_type = (file.content_type or "application/octet-stream").lower().split(";")[0].strip()
    if content_type and content_type not in ALLOWED_MIME_PREFIXES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported MIME type '{content_type}' for uploaded media.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
        )

    if not verify_magic_bytes(content[:32], ext):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"File content does not match the '{ext}' media signature. "
                "Please upload a valid uncorrupted file."
            ),
        )

    resolved_mime = content_type if content_type != "application/octet-stream" else _fallback_mime(ext)
    return safe_name, media_kind, resolved_mime, content


def _fallback_mime(ext: str) -> str:
    return {
        ".mp3": "audio/mpeg",
        ".wav": "audio/wav",
        ".m4a": "audio/mp4",
        ".mp4": "video/mp4",
        ".mov": "video/quicktime",
        ".webm": "video/webm",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
    }.get(ext, "application/octet-stream")
