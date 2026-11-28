# VaaniScribe — Real-Time Multilingual Speech-to-Text & Transcription Dashboard

VaaniScribe is a full-stack **Node.js + TypeScript + PostgreSQL + React** web application for real-time multilingual Speech-to-Text (Hindi, English, and code-switched Hinglish) with full CRUD transcription history management and Text-to-Speech playback.

## Architecture

```text
Browser Mic (16kHz PCM16 via Web Audio API)
   │
   ▼  WebSocket (/ws/transcribe)
Node.js + Express + ws Backend
   ├── Primary STT: Gemini 3.1 Flash Live API (@google/genai, inputAudioTranscription)
   ├── Optional Open-Source STT: Self-hosted faster-whisper-server (/v1/audio/transcriptions)
   ├── Optional Open-Source TTS: Kokoro/Piper HTTP endpoint (/api/v1/tts/synthesize)
   └── REST API (/api/v1/transcriptions) ──▶ Prisma ORM ──▶ PostgreSQL
```

### Key Capabilities

- **Real-Time Multilingual Transcription:** Streams 16kHz mono PCM16 microphone audio over WebSockets to **Gemini 3.1 Flash Live** (`gemini-3.1-flash-live-preview`), supporting Hindi (`hi-IN`), English (`en-IN` / `en-US`), and code-switched Hinglish (`['hi-IN', 'en-IN']`), with a **Browser Web Speech API** fallback when running without server credentials.
- **Self-Hosted Open-Source STT Adapter:** Includes `WhisperHttpSttSession` + a Docker Compose `open-source-stt` profile (`fedirz/faster-whisper-server`) so you can switch to 100% local open-source transcription via `STT_PROVIDER=whisper`.
- **PostgreSQL Persistence & Full CRUD Dashboard:**
  - Prisma ORM schema (`server/prisma/schema.prisma`) with UUID primary keys, `TIMESTAMPTZ`, `TEXT[]` detected languages, JSONB timestamped segments, and indexes.
  - Search, language filter, sorting, pagination, bulk delete, inline edit drawer, `.txt` export, and confirmation modals.
- **Text-to-Speech (Read Aloud):** Supports optional open-source TTS (`TTS_SERVER_URL`) with automatic browser `speechSynthesis` fallback (`hi-IN` / `en-IN` voice selection and variable speed).

## Prerequisites

- **Node.js** 20+ (tested on v22)
- **PostgreSQL** 15+ (or Docker / managed Postgres on Render, Neon, Supabase, Railway)
- **Gemini API Key** (free tier via Google AI Studio) or a self-hosted `faster-whisper-server`

## Local Setup

1. **Install dependencies:**

   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `server/.env` (or root `.env`) and set your values:

   ```bash
   cp .env.example server/.env
   ```

   Key variables:
   - `DATABASE_URL`: PostgreSQL connection string (`postgresql://postgres:postgrespassword@localhost:5432/vaaniscribe?schema=public`).
   - `GEMINI_API_KEY`: Your Google AI Studio API key for `gemini-3.1-flash-live-preview`.
   - `ALLOW_IN_MEMORY_DB=true`: Optional local preview mode if you want to test the UI/API without running PostgreSQL locally.

3. **Generate Prisma client, run migrations, and optionally seed sample data:**

   ```bash
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   ```

4. **Start development servers (API on `:4000`, Vite UI on `:5173`):**

   ```bash
   npm run dev
   ```

## Running with Docker Compose

Start PostgreSQL + the full-stack Node app:

```bash
docker compose up --build
```

To also launch the self-hosted open-source `faster-whisper-server` container:

```bash
STT_PROVIDER=whisper WHISPER_SERVER_URL=http://whisper:8000 docker compose --profile open-source-stt up --build
```

## Testing & Verification

```bash
# Type-check server & client
npm run lint

# Run Vitest unit + Supertest API integration tests
npm test

# Production build (client bundle + compiled server)
npm run build
```

## REST API Reference (`/api/v1`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health/live` | Liveness probe |
| `GET` | `/api/v1/health/ready` | Database + STT/TTS capability readiness probe |
| `GET` | `/api/v1/transcriptions` | Paginated list (`page`, `pageSize`, `q`, `language`, `sortBy`, `sortOrder`) + aggregate stats |
| `GET` | `/api/v1/transcriptions/:id` | Fetch single transcription by UUID |
| `POST` | `/api/v1/transcriptions` | Create transcription (auto-derives title, word count, and script languages) |
| `PATCH` | `/api/v1/transcriptions/:id` | Update title, content, language, or notes |
| `DELETE` | `/api/v1/transcriptions/:id` | Delete transcription by UUID |
| `POST` | `/api/v1/transcriptions/bulk-delete` | Delete multiple transcriptions by UUID array |
| `POST` | `/api/v1/tts/synthesize` | Proxy synthesis to configured open-source TTS server |

## Cloud Deployment (Render / Railway / Fly.io)

This repository includes a `render.yaml` Blueprint and a multi-stage `Dockerfile`:

1. Push this repository to GitHub.
2. On **Render**, choose **New + -> Blueprint**, select your GitHub repo, and enter `GEMINI_API_KEY` when prompted. Render provisions a managed PostgreSQL instance and builds/deploys the Node + React service automatically.
3. Alternatively, deploy the `Dockerfile` on **Railway** or **Fly.io** with a managed PostgreSQL add-on and `DATABASE_URL` + `GEMINI_API_KEY` environment variables.
