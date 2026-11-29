# Remaining VoxNovel Checkpoints

The original audiobook roadmap is implemented through Checkpoint 6. These two
checkpoints close the remaining product gaps identified in the product brief.

## Checkpoint 8 — Import books from files

- Pick a `.txt` or `.epub` file through the platform document picker.
- Parse title, author, and ordered chapter text where EPUB metadata is available.
- Show an import preview before creating anything in the library.
- Upload with progress and clear cancellation, invalid-file, and network-error
  handling.
- Validate file size/content on the server and create the book plus chapters
  atomically; keep imported content under the current development user.
- Preserve the existing manual book and chapter entry flows.

## Checkpoint 9 — Narration delivery controls

- Offer simple generation-time delivery presets that change speech pacing and
  pauses, separately from the reader's playback-speed control.
- Apply settings during Kokoro generation and persist them with each audio job
  so job details describe the generated audio accurately.
- Add predictable sentence and paragraph pauses while keeping word timestamps
  aligned with the resulting audio.
- Keep the neutral/default preset as the backward-compatible default.
- Surface the selected preset and generation failures in the mobile flow.

## Commit approach

Create small, reviewable commits for independent working changes. Aim for the
requested 20 commits in each checkpoint when the implementation naturally
supports that many distinct changes; do not split a single change into artificial
commits to hit a number.
