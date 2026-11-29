# VoxNovel API

The API uses Express and Prisma 7 with PostgreSQL. The current development API uses one development user for book ownership; it is intended for local development until authentication is implemented.

## Run locally

1. Start PostgreSQL from the repository root:

   ```sh
   docker compose up -d postgres
   ```

2. In `backend/.env`, set `DATABASE_URL` to the PostgreSQL connection string and optionally set `PORT` (defaults to `5050`) and `DEV_USER_EMAIL` (defaults to `dev@voxnovel.local`). The Compose database is published on port `5433`.

3. Apply migrations and start the API:

   ```sh
   cd backend
   npx prisma migrate deploy
   npm run dev
   ```

The health endpoint is `GET /api/health`. CRUD requests use the development user configured by `DEV_USER_EMAIL`; the user record is created automatically when the API receives a book request.

## Books

All successful responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "message": "..." }`. The list response also includes `count`.

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/books` | List this development user's books, newest first, with chapters ordered by chapter order |
| `POST` | `/api/books` | Create a book; `title` is required |
| `GET` | `/api/books/:bookId` | Get one owned book with its chapters and selected narrator |
| `PATCH` | `/api/books/:bookId` | Update one or more supplied fields |
| `DELETE` | `/api/books/:bookId` | Delete an owned book and its dependent chapters |

### Import a book file

The mobile app imports UTF-8 `.txt`, `.epub`, `.docx`, and text-based `.pdf` files through a two-step flow. Scanned/image-only PDFs are not OCR processed and must contain selectable text:

| Method | Path | Behavior |
| --- | --- | --- |
| `POST` | `/api/books/import/preview` | Multipart form with one `file` field; returns the parsed title, author, chapter titles, short text previews, and a one-use token |
| `POST` | `/api/books/import` | JSON `{ "token": "..." }`; atomically creates the book and ordered chapters for the current development user |

Uploads are capped at 25 MB. EPUB chapter order follows the package spine. A TXT file becomes one `Full Text` chapter unless form-feed separators identify explicit parts. DOCX content becomes narration-ready text and is split at paragraph boundaries when needed. PDF import extracts each page, recognizes common numbered chapter headings, drops likely contents pages and standalone printed page numbers, then uses page-based parts when no headings are found. These PDF layout checks are heuristic; review the preview and edit chapters when the source layout is unusual. PDF metadata supplies a title or author when available; other imported document titles use the filename and can be edited in preview. Preview tokens are user-scoped, single-use, held in process memory for up to 10 minutes, and limited to three active previews. Re-select the file after expiration or an API process restart.

Allowed fields are `title`, `author`, `description`, `coverUrl`, and `language`. `title` must be a non-empty string of at most 300 characters. Other fields accept a string or `null`; description is limited to 20,000 characters and the other fields to 2,000. Unknown fields are rejected. `PATCH` requires at least one allowed field. Missing or unowned books return `404`; invalid input returns `400`.

Example:

```sh
curl -X POST http://localhost:5050/api/books \
  -H 'content-type: application/json' \
  -d '{"title":"The Example","author":"A. Writer","language":"en"}'
```

## Narrator voices

Each book can have one selected narrator. A book may remain without a narrator until one is chosen. The backend exposes the catalog and assignment endpoints:

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/voices` | List the supported Kokoro voices |
| `PATCH` | `/api/books/:bookId/narrator` | Assign a voice with `{ "voiceId": "<uuid>" }`; send `null` to clear it |

Book list and detail responses include `narratorVoice` (`null` when unset). Voice assignment accepts only a catalog voice and an owned book. Invalid input returns `400`; an unknown or unowned book/voice returns `404`. The catalog migration currently seeds Adam (`am_adam`), Michael (`am_michael`), Sarah (`af_sarah`), and Emma (`bf_emma`).

Provider identifiers are taken from the [Kokoro model's voice catalog](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md). Keep `provider` and `voiceKey` aligned with that catalog when adding or updating a seed.

```sh
curl http://localhost:5050/api/voices
curl -X PATCH http://localhost:5050/api/books/<book-id>/narrator \
  -H 'content-type: application/json' \
  -d '{"voiceId":"e011b9df-ea0c-44f4-b380-07f0a556a002"}'
```

## Verification

```sh
npx prisma validate
npm run build
npm test
```

The integration test uses the configured PostgreSQL database and removes its temporary development user afterward.

## Chapters

Chapters belong to a book and are available only when the configured development user owns that book. The chapter endpoints are:

| Method | Path | Behavior |
| --- | --- | --- |
| `GET` | `/api/books/:bookId/chapters` | List chapters in ascending order |
| `POST` | `/api/books/:bookId/chapters` | Create a chapter with required `title` and `text` |
| `GET` | `/api/books/:bookId/chapters/:chapterId` | Get one chapter belonging to the book |
| `PATCH` | `/api/books/:bookId/chapters/:chapterId` | Update `title`, `text`, and/or `order` |
| `DELETE` | `/api/books/:bookId/chapters/:chapterId` | Delete the chapter and compact remaining order values |

Orders are zero-based. Omitting `order` on create appends the chapter; specifying it inserts at that position. Updating `order` moves the chapter. The API keeps the sequence contiguous when inserting, moving, and deleting chapters. An invalid position returns `400`; a missing or unowned book or chapter returns `404`. Deleting a chapter cascades to its audio jobs and segments.

Titles must be non-empty and at most 300 characters. Text must be non-empty and at most 900,000 characters; the overall JSON request body limit is 1 MB. Empty PATCH requests and unknown fields return `400`. Existing chapters receive empty text when the migration is applied, because the previous schema did not store chapter content.

Example:

```sh
curl -X POST http://localhost:5050/api/books/<book-id>/chapters \
  -H 'content-type: application/json' \
  -d '{"title":"Chapter One","text":"The story begins..."}'
```

## Local Kokoro audio generation

Audio generation uses the local Kokoro Python service; it does not send chapter text to a hosted TTS provider. The service is pinned to Kokoro 0.9.4 and runs in Python 3.11 because that Kokoro release requires Python 3.10 or newer. On first generation Kokoro downloads its model weights into the container cache. Generation is CPU-based and long chapters may take several minutes.

Start the database and audio service from the repository root:

```sh
docker compose up -d postgres audio-service
```

Set these optional values in `backend/.env` when the defaults do not fit the development setup:

```dotenv
AUDIO_SERVICE_URL=http://127.0.0.1:8000
AUDIO_STORAGE_DIR=./storage/audio
PUBLIC_API_URL=http://localhost:5050
```

Then start the API as usual. The backend worker polls persisted pending jobs and resumes jobs that were left processing when it restarts. Select a narrator before queueing a chapter:

Audio job creation accepts an optional `narrationStyle`: `NATURAL` (default), `STORYTELLING` (slower with longer pauses), or `LIVELY` (brisker with shorter pauses). The chosen style is persisted on the job and returned by job metadata. Presets affect generated pace and silence between sentences and paragraphs; playback speed remains a reader-only setting.

```sh
curl -X POST http://localhost:5050/api/books/<book-id>/chapters/<chapter-id>/audio-jobs \
  -H 'content-type: application/json' \
  -d '{"narrationStyle":"STORYTELLING"}'
curl http://localhost:5050/api/books/<book-id>/chapters/<chapter-id>/audio-jobs
curl http://localhost:5050/api/books/<book-id>/chapters/<chapter-id>/audio-jobs/<job-id>
```

Queueing returns `202` with a `PENDING` job. A second request for the same active chapter returns `409` and the existing job. Poll the job endpoint for `progress`, `status`, and `error`; completed job metadata includes `audioUrl`, `duration`, and ordered timestamped word segments. Generated WAV files are kept in `backend/storage/audio` and served under `/media/audio`. The storage directory is ignored by Git and must be backed up or moved to durable object storage before deployment. A failed generation can be retried by submitting a new job after the failed job is recorded.

The seed voice catalog currently provides the English Kokoro voices `am_adam`, `am_michael`, `af_sarah` (US) and `bf_emma` (UK). The Python service emits progress and timing metadata as newline-delimited JSON while generating and writes mono 24 kHz WAV output.
