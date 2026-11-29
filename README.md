# VoxNovel

VoxNovel turns books into narrated, chapter-by-chapter audio. Import a book, choose its narrator and delivery style, generate audio for a chapter, then listen with synchronized word highlighting.

## What it can do

- Keep a personal library, search books, and return to the last opened book.
- Create and edit books and chapters, or import `.txt`, `.epub`, `.docx`, and text-based `.pdf` files.
- Preview imported title, author, and chapter text before adding a book.
- Choose one Kokoro narrator per book and a Natural, Storytelling, or Lively style for new audio.
- Generate audio in the local Kokoro service, track progress, and retry failed jobs.
- Play generated chapter audio, change playback speed, seek by tapping a word, and follow word-level highlighting.

PDF import extracts selectable text. Scanned PDFs need OCR before import; OCR is not included. Contents-page and chapter detection uses text heuristics, so review the import preview before saving. Audio generation runs on CPU by default and can take several minutes for long chapters. The first generation may also take longer while Kokoro downloads its model.

## How the app is organized

| Part | Technology | Local address |
| --- | --- | --- |
| Mobile app and web preview | Expo, React Native, Expo Router | Metro starts at `http://localhost:8081` by default |
| API and job worker | Express, Prisma, PostgreSQL | `http://localhost:5050` |
| Speech generation | Python, FastAPI, Kokoro | `http://localhost:8000` |
| Database | PostgreSQL via Docker Compose | Host port `5433` |

The API stores books and chapters in PostgreSQL. It sends narration jobs to the Python service, stores generated WAV files under `backend/storage/audio/`, and returns audio URLs and word timings to the app. The current development API uses a shared development user and does not provide account authentication.

## Requirements

- Node.js and npm
- Docker with Docker Compose
- An Android or iOS device, or a simulator/emulator
- An Expo account for cloud APK builds

## Run the backend

From the repository root, start PostgreSQL and the local speech service:

```sh
docker compose up -d postgres audio-service
```

In another terminal, install backend dependencies, apply migrations, and start the API:

```sh
cd backend
npm install
npx prisma migrate deploy
npm run dev
```

The API listens on port `5050`. Check that the API and speech service are responding:

```sh
curl http://localhost:5050/api/health
curl http://localhost:8000/health
```

Keep the backend and audio-service terminals or containers running while using the app. The Docker Compose file persists the database and Kokoro model cache. Generated audio is local development data in `backend/storage/audio/`.

## Run the app

Install dependencies from the repository root:

```sh
npm install
```

Set `EXPO_PUBLIC_API_URL` in the root `.env` file. You can start from the example:

```sh
cp .env.example .env
```

Use an API address reachable from the target device:

| Target | Example API URL |
| --- | --- |
| Web or iOS simulator | `http://localhost:5050` |
| Android emulator | `http://10.0.2.2:5050` |
| Physical phone | `http://<computer-LAN-IP>:5050` |

For a physical phone, use the computer’s current Wi-Fi address and keep the phone and computer on the same network. `localhost` on a phone refers to the phone itself. The API address is bundled into the app and is public configuration; do not put credentials or secrets in `EXPO_PUBLIC_` variables.

Start Expo from the repository root:

```sh
npx expo start
```

For web, open the local URL shown in the terminal. For a native device, use the development app or installable Android build described below. If you change `.env`, reload the JavaScript app so the updated API URL is bundled.

## Build an installable Android APK

The `preview` EAS profile creates an internally distributed APK that can be installed directly on an Android device. It is a development/preview build, not a Google Play release.

```sh
npx eas-cli@latest build --platform android --profile preview
```

The EAS project is linked in `app.json`, and `eas.json` selects APK output. Set `EXPO_PUBLIC_API_URL` in the EAS `preview` environment to an API URL reachable from the phone. The current preview configuration uses the development computer’s LAN address and requires the local API, database, and audio service to be running. If that address changes, update the EAS preview variable and build again. For a shareable or production app, deploy the API and audio service to stable public endpoints and use HTTPS before building a production profile.

When EAS finishes, open the build page from the CLI output to download and install the APK.

## Checks

From the repository root:

```sh
npx expo lint
npx tsc --noEmit
```

Backend build and integration tests require PostgreSQL to be available:

```sh
cd backend
npm run build
npm test
```

The Python service tests can run in its Docker image:

```sh
docker compose build audio-service
docker run --rm -v "$PWD/audio-service:/service" voxnovel-audio-service python -m unittest discover -s tests -v
```

## Troubleshooting

**The phone cannot reach VoxNovel:** confirm the API is running on port `5050`, use the computer’s current LAN IP in the app URL, keep both devices on the same Wi-Fi, and check that the computer firewall allows incoming connections.

**Audio generation is slow:** generation uses CPU by default. Long chapters take longer, and the first run downloads the Kokoro model. Generate one chapter at a time while checking progress in the app.

**A PDF preview contains page numbers or a table of contents:** the importer filters common contents pages and page-number artifacts, but extraction depends on the PDF’s text layout. Review the preview and edit chapters before importing. Image-only scanned documents require OCR outside VoxNovel.

**An import preview expires:** preview tokens last ten minutes and are held in backend memory. Choose the file again after an API restart or expiration.

## Repository layout

```text
src/                 Expo Router screens and mobile app features
backend/             Express API, Prisma schema, and integration tests
audio-service/       Kokoro speech generation service
assets/              App icons, splash art, and other static assets
docker-compose.yml   PostgreSQL and audio-service development stack
```

For route details and request examples, see [backend/README.md](backend/README.md).
