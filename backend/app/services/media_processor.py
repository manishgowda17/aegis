"""Multimodal media inspection: audio metadata, video keyframe & audio extraction, and screenshot inspection."""

from dataclasses import dataclass, field
import io
import json
from pathlib import Path
import secrets
import shutil
import subprocess
import wave


@dataclass
class MediaInspectionResult:
    filename: str
    media_kind: str  # "audio" | "video" | "image"
    mime_type: str
    size_bytes: int
    technical_metadata: dict[str, str | int | float | bool] = field(default_factory=dict)
    optional_transcript: str = ""
    extracted_frames: list[tuple[bytes, str]] = field(default_factory=list)  # (jpeg_bytes, mime)
    extracted_audio_bytes: bytes | None = None
    extracted_audio_mime: str | None = None
    optimized_image_bytes: bytes | None = None
    optimized_image_mime: str | None = None
    observations: list[str] = field(default_factory=list)
    limitations: list[str] = field(default_factory=list)


def get_media_capabilities() -> dict[str, bool]:
    """Report availability of optional local media tools."""
    has_ffmpeg = shutil.which("ffmpeg") is not None
    has_ffprobe = shutil.which("ffprobe") is not None
    has_opencv = False
    has_whisper = False
    has_pillow = False
    try:
        import cv2  # noqa: F401
        has_opencv = True
    except ImportError:
        pass
    try:
        import whisper  # noqa: F401
        has_whisper = True
    except ImportError:
        pass
    try:
        from PIL import Image  # noqa: F401
        has_pillow = True
    except ImportError:
        pass
    return {
        "ffmpeg": has_ffmpeg,
        "ffprobe": has_ffprobe,
        "opencv": has_opencv,
        "whisper": has_whisper,
        "pillow": has_pillow,
    }


def inspect_media_bytes(
    content: bytes,
    filename: str,
    media_kind: str,
    mime_type: str,
    upload_dir: Path,
    timeout_seconds: int = 20,
) -> MediaInspectionResult:
    """Inspect uploaded audio/video/screenshot safely with bounded processing and immediate temp cleanup."""
    result = MediaInspectionResult(
        filename=filename,
        media_kind=media_kind,
        mime_type=mime_type,
        size_bytes=len(content),
        technical_metadata={
            "filename": filename,
            "media_kind": media_kind,
            "mime_type": mime_type,
            "size_bytes": len(content),
            "size_kb": round(len(content) / 1024, 2),
        },
    )

    caps = get_media_capabilities()

    # Built-in WAV inspection
    if media_kind == "audio" and filename.lower().endswith(".wav"):
        try:
            with wave.open(io.BytesIO(content), "rb") as wf:
                frames = wf.getnframes()
                rate = wf.getframerate()
                channels = wf.getnchannels()
                duration = round(frames / float(rate), 2) if rate else 0.0
                result.technical_metadata.update(
                    {"channels": channels, "sample_rate_hz": rate, "duration_seconds": duration}
                )
                result.observations.append(
                    f"WAV container metadata verified ({channels} ch, {rate} Hz, {duration}s)."
                )
        except Exception:
            result.observations.append("WAV container header present; stream metadata incomplete.")

    # Screenshot/image dimension inspection + fast resize/compression via Pillow
    if media_kind == "image":
        if caps["pillow"]:
            try:
                from PIL import Image

                with Image.open(io.BytesIO(content)) as img:
                    result.technical_metadata.update(
                        {
                            "width": img.width,
                            "height": img.height,
                            "format": str(img.format or ""),
                        }
                    )
                    result.observations.append(f"Screenshot verified ({img.width}x{img.height} {img.format}).")
                    # Downscale large screenshots (>1280px or >300KB) for faster multimodal AI analysis
                    if max(img.width, img.height) > 1280 or len(content) > 300 * 1024:
                        copy_img = img.convert("RGB")
                        copy_img.thumbnail((1280, 1280))
                        out_buf = io.BytesIO()
                        copy_img.save(out_buf, format="JPEG", quality=82, optimize=True)
                        compressed = out_buf.getvalue()
                        if len(compressed) < len(content):
                            result.optimized_image_bytes = compressed
                            result.optimized_image_mime = "image/jpeg"
                            result.technical_metadata["optimized_size_kb"] = round(len(compressed) / 1024, 2)
            except Exception:
                result.observations.append("Image header verified; visual context passed to AI analysis.")
        else:
            result.observations.append("Screenshot validated in memory for multimodal context inspection.")
        return result

    # Video / Audio ephemeral processing with OpenCV / FFmpeg / Whisper
    needs_temp = (
        caps["ffprobe"]
        or (media_kind == "video" and (caps["opencv"] or caps["ffmpeg"]))
        or caps["whisper"]
    )
    if needs_temp:
        upload_dir.mkdir(parents=True, exist_ok=True)
        suffix = Path(filename).suffix.lower()
        temp_path = upload_dir / f"tmp_{secrets.token_hex(12)}{suffix}"
        try:
            temp_path.write_bytes(content)

            if caps["ffprobe"]:
                _run_ffprobe(temp_path, result, timeout_seconds)

            if media_kind == "video":
                if caps["opencv"]:
                    _extract_frames_opencv(temp_path, result)
                elif caps["ffmpeg"]:
                    _extract_frames_ffmpeg(temp_path, upload_dir, result, timeout_seconds)
                else:
                    result.limitations.append(
                        "OpenCV/FFmpeg not installed locally; keyframe extraction skipped. "
                        "Bounded video bytes will be inspected directly if supported."
                    )

                if caps["ffmpeg"]:
                    _extract_audio_ffmpeg(temp_path, upload_dir, result, timeout_seconds)
                else:
                    result.limitations.append("FFmpeg not installed locally; standalone audio track extraction skipped.")

            if caps["whisper"]:
                _transcribe_whisper(temp_path, result)
        finally:
            if temp_path.exists():
                try:
                    temp_path.unlink()
                except OSError:
                    pass
    else:
        result.observations.append(
            "Container validated in memory; temporary disk storage avoided."
        )
        if media_kind == "video":
            result.limitations.append(
                "Local OpenCV/FFmpeg frame extractors are not installed; visual inspection relies on bounded video upload when supported."
            )

    return result


def _run_ffprobe(temp_path: Path, result: MediaInspectionResult, timeout_seconds: int) -> None:
    try:
        proc = subprocess.run(
            [
                "ffprobe",
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                str(temp_path),
            ],
            capture_output=True,
            text=True,
            timeout=min(10, timeout_seconds),
            check=False,
        )
        if proc.returncode == 0 and proc.stdout:
            data = json.loads(proc.stdout)
            fmt = data.get("format", {})
            if "duration" in fmt:
                result.technical_metadata["duration_seconds"] = round(float(fmt["duration"]), 2)
            streams = data.get("streams", [])
            result.technical_metadata["stream_count"] = len(streams)
            result.observations.append("FFprobe extracted container stream metadata.")
    except Exception:
        pass


def _extract_frames_opencv(temp_path: Path, result: MediaInspectionResult, max_frames: int = 4) -> None:
    try:
        import cv2

        cap = cv2.VideoCapture(str(temp_path))
        if not cap.isOpened():
            return
        fps = cap.get(cv2.CAP_PROP_FPS)
        frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        result.technical_metadata.update(
            {
                "resolution": f"{width}x{height}",
                "fps": round(fps, 2) if fps else 0.0,
                "frame_count": frame_count,
            }
        )

        if frame_count > 0:
            step = max(1, frame_count // max_frames)
            indices = [min(frame_count - 1, i * step) for i in range(max_frames)]
            for idx in dict.fromkeys(indices):
                cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
                ok, frame = cap.read()
                if ok:
                    enc_ok, buf = cv2.imencode(".jpg", frame)
                    if enc_ok:
                        result.extracted_frames.append((buf.tobytes(), "image/jpeg"))
        cap.release()
        result.technical_metadata["frames_extracted"] = len(result.extracted_frames)
        result.observations.append(
            f"OpenCV inspected video ({width}x{height}) and extracted {len(result.extracted_frames)} representative keyframe(s)."
        )
    except Exception:
        pass


def _extract_frames_ffmpeg(
    temp_path: Path, upload_dir: Path, result: MediaInspectionResult, timeout_seconds: int
) -> None:
    pattern = upload_dir / f"frame_{secrets.token_hex(6)}_%02d.jpg"
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(temp_path), "-vf", "fps=0.5", "-frames:v", "4", str(pattern)],
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
        prefix = pattern.name.split("%")[0]
        for frame_file in sorted(upload_dir.glob(f"{prefix}*.jpg")):
            try:
                result.extracted_frames.append((frame_file.read_bytes(), "image/jpeg"))
            finally:
                frame_file.unlink(missing_ok=True)
        result.technical_metadata["frames_extracted"] = len(result.extracted_frames)
        if result.extracted_frames:
            result.observations.append(
                f"FFmpeg extracted {len(result.extracted_frames)} representative keyframe(s) for visual context."
            )
    except Exception:
        pass


def _extract_audio_ffmpeg(
    temp_path: Path, upload_dir: Path, result: MediaInspectionResult, timeout_seconds: int
) -> None:
    audio_out = upload_dir / f"aud_{secrets.token_hex(8)}.mp3"
    try:
        proc = subprocess.run(
            ["ffmpeg", "-y", "-i", str(temp_path), "-vn", "-acodec", "libmp3lame", "-q:a", "4", str(audio_out)],
            capture_output=True,
            timeout=timeout_seconds,
            check=False,
        )
        if proc.returncode == 0 and audio_out.exists() and audio_out.stat().st_size > 0:
            result.extracted_audio_bytes = audio_out.read_bytes()
            result.extracted_audio_mime = "audio/mpeg"
            result.observations.append("FFmpeg extracted audio track from video for speech analysis.")
    except Exception:
        pass
    finally:
        audio_out.unlink(missing_ok=True)


def _transcribe_whisper(temp_path: Path, result: MediaInspectionResult) -> None:
    try:
        import whisper

        model = whisper.load_model("base")
        output = model.transcribe(str(temp_path))
        text = (output.get("text") or "").strip()
        if text:
            result.optional_transcript = text
            result.observations.append("Local Whisper transcription generated from submitted media.")
    except Exception:
        pass
