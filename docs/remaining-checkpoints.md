# Remaining VoxNovel Checkpoints

The original audiobook roadmap is implemented through Checkpoint 6. These two
checkpoints close the remaining product gaps identified in the product brief.

## Checkpoint 8 — Import books from files

**Implementation status:** Complete. The app accepts `.txt` and `.epub` files, previews parsed chapters, and imports the confirmed metadata and text.

- Pick a `.txt` or `.epub` file through the platform document picker.
- Parse title, author, and ordered chapter text where EPUB metadata is available.
- Show an import preview before creating anything in the library.
- Upload with progress and clear cancellation, invalid-file, and network-error
  handling.
- Validate file size/content on the server and create the book plus chapters
  atomically; keep imported content under the current development user.
- Preserve the existing manual book and chapter entry flows.

## Checkpoint 9 — Narration delivery controls

**Implementation status:** Complete. Natural, Storytelling, and Lively presets are stored per book and per audio job; Kokoro applies their pace and pause settings and keeps word timestamps aligned.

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

## Verification notes

- PostgreSQL migration `20261129140000_narration_delivery_style` applied successfully.
- Backend suite: 31 tests passed, including the PostgreSQL-backed import and audio-job endpoints.
- Audio-service suite: 12 tests passed, covering preset speed, sentence and paragraph pauses, and aligned word timestamps.
- Android bundle export, TypeScript check, Expo lint, Prisma validation, and backend build passed.
- Physical-device import and playback remain for manual confirmation on the Android phone.
