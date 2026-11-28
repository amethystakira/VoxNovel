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
| `GET` | `/api/books/:bookId` | Get one owned book with its chapters |
| `PATCH` | `/api/books/:bookId` | Update one or more supplied fields |
| `DELETE` | `/api/books/:bookId` | Delete an owned book and its dependent chapters |

Allowed fields are `title`, `author`, `description`, `coverUrl`, and `language`. `title` must be a non-empty string of at most 300 characters. Other fields accept a string or `null`; description is limited to 20,000 characters and the other fields to 2,000. Unknown fields are rejected. `PATCH` requires at least one allowed field. Missing or unowned books return `404`; invalid input returns `400`.

Example:

```sh
curl -X POST http://localhost:5050/api/books \
  -H 'content-type: application/json' \
  -d '{"title":"The Example","author":"A. Writer","language":"en"}'
```

## Verification

```sh
npx prisma validate
npm run build
npm test
```

The integration test uses the configured PostgreSQL database and removes its temporary development user afterward.
