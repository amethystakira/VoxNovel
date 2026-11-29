# VoxNovel

VoxNovel is a mobile-first audiobook app. Books contain chapters, each book has one selected narrator, and the app can generate and play chapter audio with synchronized word highlighting.

## Start the backend

1. Start PostgreSQL and the local Kokoro speech service from the repository root:

   ```sh
   docker compose up -d postgres audio-service
   ```

2. In a second terminal, migrate the database and run the API:

   ```sh
   cd backend
   npx prisma migrate deploy
   npm run dev
   ```

   The API listens on port `5050`. For local development it uses a development user and does not require login.

3. Check the services:

   ```sh
   curl http://localhost:5050/api/health
   curl http://localhost:8000/health
   ```

The first speech request downloads Kokoro model weights into a persistent Docker volume and can take longer than later requests. Generated WAV files are stored under `backend/storage/audio/` and ignored by Git.

## Start the Expo app

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` for the device running the app:

| App target | API URL |
| --- | --- |
| iOS Simulator or web | `http://localhost:5050` |
| Android emulator | `http://10.0.2.2:5050` |
| Physical device | `http://<development-computer-LAN-address>:5050` |

For a physical device, keep the phone and development computer on the same network. The API URL is bundled into the JavaScript app and is public configuration; do not put secrets in `EXPO_PUBLIC_` variables.

Then start Expo from the repository root:

```sh
npx expo start
```

## Mobile flows

- The home and library tabs fetch the backend book list and support pull to refresh.
- The app stores the last opened book locally and restores a continue card after restart.
- Create, edit, and delete books and chapters from the app.
- Import `.txt` and `.epub` files from the device; review the parsed title, author, and chapters before saving.
- Choose one Kokoro narrator for a book.
- Choose Natural, Storytelling, or Lively delivery for new chapter narration; the selection is remembered per book. Follow progress and retry failed or outdated jobs.
- Open a completed chapter to play its generated audio, seek by tapping words, and follow word-level highlighting.
- Narration delivery presets change speech pace and insert sentence/paragraph pauses during generation; the reader's playback-speed control remains independent.

When chapter text changes, its old audio and word timings are marked outdated and removed from the active chapter timeline.

### Importing a book

From **Add book**, choose **Import a TXT or EPUB file**. The OS document picker grants access only to the selected file. VoxNovel uploads it to the development API, displays an import preview, and saves the book only after confirmation. EPUB chapter order follows its reading spine; a text file becomes one chapter unless it contains form-feed (`\f`) chapter breaks. Import files are limited to 25 MB, and previews expire after 10 minutes.

## Verification

Backend integration tests use PostgreSQL:

```sh
cd backend
npm run build
npm test
```

Run the Python service unit tests in the built Docker image:

```sh
docker run --rm -v "$PWD/audio-service:/service" voxnovel-audio-service python -m unittest discover -s tests -v
```

From the project root, check the mobile TypeScript and lint:

```sh
npx tsc --noEmit
npx expo lint
```

For additional API documentation, see [backend/README.md](backend/README.md).
