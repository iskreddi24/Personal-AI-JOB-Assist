# Personal AI Job Search & Career Management Assistant

A private, single-owner career intelligence and job application orchestrator built with React, TypeScript, Tailwind CSS, Express, server-side Gemini (`@google/genai`), and Firebase Authentication + Cloud Firestore.

## Active Runtime Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons (`src/`)
- **Backend Server**: Node.js + Express + WebSockets (`server.ts`, `src/server/*`) running on port `3000`
- **Database & Auth**: Firebase Authentication (Google Sign-In locked to a single owner account via `/config/owner` and `firestore.rules`) + Cloud Firestore (`firebase-applet-config.json`)
- **AI & Embeddings**: Server-side Google Gemini (`gemini-4-hydrogen`, `gemini-4-neon`, `gemini-embedding-2`) via `GEMINI_API_KEY`, plus optional configurable local Ollama endpoint (`OLLAMA_BASE_URL`)

> Note: The legacy `backend/` Spring Boot Java directory is retained from the original repository for reference only; Java/Maven is not active in the Node.js runtime.

## Environment Variables

Copy `.env.example` to `.env` or configure environment secrets in your deployment:

- `GEMINI_API_KEY` — Required for AI resume parsing, resume tailoring, cover letters, interview simulation, and AI Career Assistant tool calls.
- `OWNER_EMAIL` — Optional. Pins the workspace to one exact verified Google email. If unset, the first verified Google user claims ownership in `/config/owner`.
- `OLLAMA_BASE_URL` — Optional local Ollama endpoint for embeddings/health checks.
- `ALLOWED_ORIGIN` — Optional production origin for CORS allowlisting.

## Local & Verification Commands

- `npm run dev` — Start Express + Vite dev server on `http://localhost:3000`
- `npm run lint` — TypeScript strict typecheck (`tsc --noEmit`)
- `npm run test` — Run Vitest test suite (`tests/*.test.ts`)
- `npm run build` — Build frontend bundle (`dist/`) and server bundle (`dist/server.cjs`)
- `npx eslint firestore.rules` — Validate Firestore security rules
