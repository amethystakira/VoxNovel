import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

import numpy as np
import soundfile as sf
from fastapi import HTTPException

from app import main


class FakePipeline:
    def __call__(self, text, voice):
        yield SimpleNamespace(
            audio=np.zeros(24_000, dtype=np.float32),
            graphemes=text,
            tokens=[SimpleNamespace(text="Hello", start_ts=0.0, end_ts=0.5)],
        )


class AudioServiceTests(unittest.TestCase):
    def test_filename_rejects_path_components(self):
        with self.assertRaises(HTTPException):
            main.safe_filename("../chapter")

    def test_generation_rejects_voices_outside_the_seeded_catalog(self):
        request = main.GenerateRequest(jobId=str(uuid4()), text="Hello", voiceKey="xx_unknown", language="en-US")
        with self.assertRaises(HTTPException):
            main.generate(request)

    def test_generation_rejects_voice_language_mismatches(self):
        request = main.GenerateRequest(jobId=str(uuid4()), text="Hello", voiceKey="bf_emma", language="en-US")
        with self.assertRaises(HTTPException):
            main.generate(request)

    def test_generation_writes_audio_and_returns_word_timing(self):
        job_id = str(uuid4())
        request = main.GenerateRequest(jobId=job_id, text="Hello", voiceKey="af_sarah", language="en-US")
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=FakePipeline()):
                events = [json.loads(line) for line in main.result_events(request)]
                complete = events[-1]
                self.assertEqual(complete["type"], "complete")
                self.assertEqual(complete["duration"], 1.0)
                self.assertEqual(complete["segments"], [{"text": "Hello", "startTime": 0.0, "endTime": 0.5}])
                audio, sample_rate = sf.read(f"{directory}/{job_id}.wav")
                self.assertEqual(sample_rate, 24_000)
                self.assertEqual(len(audio), 24_000)


if __name__ == "__main__":
    unittest.main()
