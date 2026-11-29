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
from pydantic import ValidationError

from app import main


class FakePipeline:
    def __init__(self):
        self.calls = []

    def __call__(self, text, voice, speed=1):
        self.calls.append((text, voice, speed))
        yield SimpleNamespace(
            audio=np.zeros(24_000, dtype=np.float32),
            graphemes="Hello ",
            tokens=[SimpleNamespace(text="Hello", start_ts=0.0, end_ts=0.5)],
        )
        yield SimpleNamespace(
            audio=np.zeros(24_000, dtype=np.float32),
            graphemes="world.",
            tokens=[SimpleNamespace(text="world", start_ts=0.1, end_ts=0.4)],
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

    def test_generation_defaults_to_natural_delivery_style(self):
        request = main.GenerateRequest(jobId=str(uuid4()), text="Hello", voiceKey="af_sarah", language="en-US")
        self.assertEqual(request.narrationStyle, "NATURAL")

    def test_each_delivery_preset_uses_its_configured_speech_rate(self):
        for style, expected_speed in (("NATURAL", 1.0), ("STORYTELLING", 0.92), ("LIVELY", 1.08)):
            with self.subTest(style=style), tempfile.TemporaryDirectory() as directory:
                pipeline = FakePipeline()
                request = main.GenerateRequest(
                    jobId=str(uuid4()), text="A sentence.", voiceKey="af_sarah", language="en-US", narrationStyle=style,
                )
                with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=pipeline):
                    list(main.result_events(request))
                self.assertTrue(pipeline.calls)
                self.assertTrue(all(call[2] == expected_speed for call in pipeline.calls))

    def test_generation_request_rejects_unsupported_delivery_styles(self):
        with self.assertRaises(ValidationError):
            main.GenerateRequest(
                jobId=str(uuid4()),
                text="Hello",
                voiceKey="af_sarah",
                language="en-US",
                narrationStyle="DRAMATIC",
            )

    def test_sentence_splitting_applies_distinct_natural_and_storytelling_pauses(self):
        text = "First sentence. Second sentence.\n\nA new paragraph!"
        natural = main.split_speech_units(text, "NATURAL")
        storytelling = main.split_speech_units(text, "STORYTELLING")
        self.assertEqual([sentence for sentence, _ in natural], ["First sentence.", "Second sentence.", "A new paragraph!"])
        self.assertEqual([pause for _, pause in natural], [0.18, 0.45, 0.0])
        self.assertEqual([pause for _, pause in storytelling], [0.38, 0.9, 0.0])
        lively = main.split_speech_units("One. Two.", "LIVELY")
        self.assertEqual([pause for _, pause in lively], [0.12, 0.0])

    def test_sentence_splitting_keeps_closing_quotes_with_their_sentence(self):
        units = main.split_speech_units('“Wait!” Next sentence.', "NATURAL")
        self.assertEqual([sentence for sentence, _ in units], ['“Wait!”', 'Next sentence.'])
        self.assertEqual([pause for _, pause in units], [0.18, 0.0])

    def test_generation_writes_audio_and_returns_word_timing(self):
        job_id = str(uuid4())
        request = main.GenerateRequest(jobId=job_id, text="Hello world.", voiceKey="af_sarah", language="en-US")
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=FakePipeline()):
                events = [json.loads(line) for line in main.result_events(request)]
                complete = events[-1]
                self.assertTrue(all(event["type"] == "progress" for event in events[:-1]))
                self.assertEqual(complete["type"], "complete")
                self.assertEqual(complete["duration"], 2.0)
                self.assertEqual(complete["segments"], [
                    {"text": "Hello", "startTime": 0.0, "endTime": 0.5},
                    {"text": "world", "startTime": 1.1, "endTime": 1.4},
                ])
                audio, sample_rate = sf.read(f"{directory}/{job_id}.wav")
                self.assertEqual(sample_rate, 24_000)
                self.assertEqual(len(audio), 48_000)

    def test_generation_adds_sentence_silence_and_offsets_following_word_timings(self):
        job_id = str(uuid4())
        request = main.GenerateRequest(
            jobId=job_id,
            text="First sentence. Second sentence.",
            voiceKey="af_sarah",
            language="en-US",
            narrationStyle="STORYTELLING",
        )
        pipeline = FakePipeline()
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=pipeline):
                events = [json.loads(line) for line in main.result_events(request)]
                complete = events[-1]
                self.assertEqual(complete["duration"], 4.38)
                self.assertEqual(complete["segments"][2]["startTime"], 2.38)
                self.assertEqual(complete["segments"][3]["startTime"], 3.48)
                self.assertTrue(all(speed == 0.92 for _, _, speed in pipeline.calls))

    def test_generation_uses_longer_silence_between_paragraphs(self):
        job_id = str(uuid4())
        request = main.GenerateRequest(jobId=job_id, text="First paragraph.\n\nSecond paragraph.", voiceKey="af_sarah", language="en-US")
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=FakePipeline()):
                complete = [json.loads(line) for line in main.result_events(request)][-1]
                self.assertEqual(complete["duration"], 4.45)
                self.assertEqual(complete["segments"][2]["startTime"], 2.45)

    def test_generation_fails_if_the_model_has_no_word_timestamps(self):
        request = main.GenerateRequest(jobId=str(uuid4()), text="Hello", voiceKey="af_sarah", language="en-US")
        bad_pipeline = lambda *_args, **_kwargs: iter([SimpleNamespace(
            audio=np.zeros(24_000, dtype=np.float32),
            graphemes="Hello",
            tokens=[SimpleNamespace(text="Hello", start_ts=0.0, end_ts=0.0)],
        )])
        with tempfile.TemporaryDirectory() as directory:
            with patch.object(main, "STORAGE_DIR", Path(directory)), patch.object(main, "get_pipeline", return_value=bad_pipeline):
                with self.assertRaisesRegex(RuntimeError, "without word-level timestamps"):
                    list(main.result_events(request))


if __name__ == "__main__":
    unittest.main()
