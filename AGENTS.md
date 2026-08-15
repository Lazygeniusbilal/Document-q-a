# Document Q&A — Agent Notes

Monorepo with a Next.js frontend and a FastAPI backend.

## Structure
- `app/` — Next.js 16 App Router frontend (React 19, TypeScript, Tailwind CSS v4).
  Single page at `app/page.tsx`. Styling tokens live in `app/globals.css` (`@theme` block).
- `backend/` — FastAPI backend (Python). `backend/main.py` is the app entrypoint;
  `backend/rag.py` holds PDF extraction/chunking/embedding/retrieval helpers.
- Root `.env` (gitignored) holds secrets, read by the backend. Note: the OpenAI key is
  stored as `OPENAI_SECRET_KEY`, not the SDK's default `OPENAI_API_KEY` — pass it
  explicitly to `OpenAI(api_key=...)`.

## Running locally
- Frontend: `npm install && npm run dev` (serves on :3000; `next.config.ts` proxies
  `/api/*` to `http://localhost:8000/*`).
- Backend: `cd backend && python3 -m venv .venv && source .venv/bin/activate &&
  pip install -r requirements.txt && uvicorn main:app --reload --port 8000`.
- Both must run concurrently for the app to work end-to-end.

## API contract (frontend ↔ backend)
- `POST /document` — multipart `file` (PDF). Only one document is ever active at a
  time (no session/document IDs); uploading replaces the previous one.
- `DELETE /document` — clears the active document.
- `POST /question` — JSON `{ "question": string }` → `{ "answer": string }` on success,
  or non-2xx with `{ "detail": string }` on failure.
