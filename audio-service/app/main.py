"""Local Kokoro TTS adapter. Emits newline-delimited JSON progress and result events."""

import json
import os
import re
import uuid
from pathlib import Path
from typing import Iterator

import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from kokoro import KPipeline
from pydantic import BaseModel, Field

app = FastAPI(title="VoxNovel Audio Service", version="1.0.0")
STORAGE_DIR = Path(os.getenv("AUDIO_STORAGE_DIR", "/data/audio"))
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
SAMPLE_RATE = 24_000
MAX_TEXT_LENGTH = 900_000
_pipelines: dict[str, KPipeline] = {}
SUPPORTED_VOICES = {
    "am_adam": "en-US",
    "am_michael": "en-US",
    "af_sarah": "en-US",
    "bf_emma": "en-GB",
}


class GenerateRequest(BaseModel):
    jobId: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    voiceKey: str = Field(pattern=r"^[a-z]{2}_[a-z]+$")
    language: str = Field(pattern=r"^en-(US|GB)$")


def get_pipeline(language: str) -> KPipeline:
    lang_code = "b" if language == "en-GB" else "a"
    if lang_code not in _pipelines:
        _pipelines[lang_code] = KPipeline(lang_code=lang_code)
    return _pipelines[lang_code]


def safe_filename(job_id: str) -> str:
    # UUIDs are the only supported identifiers; do not permit path components.
    try:
        return f"{uuid.UUID(job_id)}.wav"
    except ValueError as error:
        raise HTTPException(status_code=400, detail="jobId must be a UUID") from error


def result_events(request: GenerateRequest) -> Iterator[str]:
    pipeline = get_pipeline(request.language)
    chunks = []
    total_chars = max(len(request.text), 1)
    processed_chars = 0
    word_segments = []
    audio_offset = 0.0

    for result in pipeline(request.text, voice=request.voiceKey):
        audio = result.audio
        if audio is None:
            continue
        import numpy as np

        if hasattr(audio, "detach"):
            audio = audio.detach().cpu().numpy()
        else:
            audio = np.asarray(audio)
        chunks.append(audio)
        chunk_duration = len(audio) / SAMPLE_RATE
        tokens = getattr(result, "tokens", None) or []
        for token in tokens:
            start = getattr(token, "start_ts", None)
            end = getattr(token, "end_ts", None)
            word = getattr(token, "text", "").strip()
            if word and start is not None and end is not None and end > start:
                word_segments.append({
                    "text": word,
                    "startTime": round(audio_offset + float(start), 4),
                    "endTime": round(audio_offset + float(end), 4),
                })
        audio_offset += chunk_duration
        processed_chars += len(getattr(result, "graphemes", "") or "")
        progress = min(90, 5 + int(85 * processed_chars / total_chars))
        yield json.dumps({"type": "progress", "progress": progress}) + "\n"

    if not chunks:
        raise RuntimeError("Kokoro produced no audio for this chapter")

    filename = safe_filename(request.jobId)
    output_path = STORAGE_DIR / filename
    temporary_path = output_path.with_suffix(".tmp.wav")
    sf.write(str(temporary_path), np.concatenate(chunks), SAMPLE_RATE, format="WAV", subtype="PCM_16")
    temporary_path.replace(output_path)
    duration = sum(len(chunk) for chunk in chunks) / SAMPLE_RATE
    yield json.dumps({
        "type": "complete",
        "filename": filename,
        "duration": round(duration, 4),
        "segments": word_segments,
    }) + "\n"


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "provider": "kokoro"}


@app.post("/generate")
def generate(request: GenerateRequest) -> StreamingResponse:
    if not re.fullmatch(r"[a-z]{2}_[a-z]+", request.voiceKey) or request.voiceKey not in SUPPORTED_VOICES:
        raise HTTPException(status_code=400, detail="Unsupported voice key")
    if SUPPORTED_VOICES[request.voiceKey] != request.language:
        raise HTTPException(status_code=400, detail="Voice does not match requested language")
    return StreamingResponse(result_events(request), media_type="application/x-ndjson")
