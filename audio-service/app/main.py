"""Local Kokoro TTS adapter. Emits newline-delimited JSON progress and result events."""

import json
import os
import re
import uuid
from pathlib import Path
from typing import Iterator, Literal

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
DELIVERY_PRESETS = {
    "NATURAL": {"speed": 1.0, "sentence_pause": 0.18, "paragraph_pause": 0.45},
    "STORYTELLING": {"speed": 0.92, "sentence_pause": 0.38, "paragraph_pause": 0.9},
    "LIVELY": {"speed": 1.08, "sentence_pause": 0.12, "paragraph_pause": 0.32},
}


class GenerateRequest(BaseModel):
    jobId: str = Field(min_length=1, max_length=100)
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    voiceKey: str = Field(pattern=r"^[a-z]{2}_[a-z]+$")
    language: str = Field(pattern=r"^en-(US|GB)$")
    narrationStyle: Literal["NATURAL", "STORYTELLING", "LIVELY"] = "NATURAL"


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


def split_speech_units(text: str, narration_style: str) -> list[tuple[str, float]]:
    """Return sentence-sized TTS input and the silence to append after each unit."""
    preset = DELIVERY_PRESETS[narration_style]
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n+", text) if part.strip()]
    units: list[tuple[str, float]] = []
    for paragraph_index, paragraph in enumerate(paragraphs):
        boundary = r"(?:(?<=[.!?…])|(?<=[.!?…][\"')\]}”’]))\s+"
        sentences = [part.strip() for part in re.split(boundary, paragraph) if part.strip()]
        for sentence_index, sentence in enumerate(sentences):
            is_last_sentence = sentence_index == len(sentences) - 1
            is_last_paragraph = paragraph_index == len(paragraphs) - 1
            if is_last_sentence and is_last_paragraph:
                pause = 0.0
            elif is_last_sentence:
                pause = preset["paragraph_pause"]
            else:
                pause = preset["sentence_pause"]
            units.append((sentence, pause))
    return units


def result_events(request: GenerateRequest) -> Iterator[str]:
    pipeline = get_pipeline(request.language)
    total_chars = max(len(request.text), 1)
    processed_chars = 0
    word_segments = []
    filename = safe_filename(request.jobId)
    output_path = STORAGE_DIR / filename
    temporary_path = output_path.with_suffix(".tmp.wav")
    sample_count = 0
    preset = DELIVERY_PRESETS[request.narrationStyle]
    try:
        import numpy as np

        with sf.SoundFile(str(temporary_path), mode="w", samplerate=SAMPLE_RATE, channels=1, format="WAV", subtype="PCM_16") as output:
            for sentence, pause_after in split_speech_units(request.text, request.narrationStyle):
                for result in pipeline(sentence, voice=request.voiceKey, speed=preset["speed"]):
                    audio = result.audio
                    if audio is None:
                        continue
                    if hasattr(audio, "detach"):
                        audio = audio.detach().cpu().numpy()
                    else:
                        audio = np.asarray(audio)
                    audio = np.asarray(audio).reshape(-1)
                    audio_offset = sample_count / SAMPLE_RATE
                    output.write(audio)
                    sample_count += len(audio)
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
                    processed_chars += len(getattr(result, "graphemes", "") or "")
                    progress = min(90, 5 + int(85 * processed_chars / total_chars))
                    yield json.dumps({"type": "progress", "progress": progress}) + "\n"
                if pause_after > 0:
                    silence = np.zeros(round(pause_after * SAMPLE_RATE), dtype=np.float32)
                    output.write(silence)
                    sample_count += len(silence)

        if sample_count == 0:
            raise RuntimeError("Kokoro produced no audio for this chapter")
        if not word_segments:
            raise RuntimeError("Kokoro produced audio without word-level timestamps")
        temporary_path.replace(output_path)
    finally:
        if temporary_path.exists():
            temporary_path.unlink()

    duration = sample_count / SAMPLE_RATE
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
