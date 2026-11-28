# VaaniScribe — Real-Time Multilingual Speech-to-Text & Transcription Dashboard

**VaaniScribe** is a production-grade full-stack **Node.js + TypeScript + PostgreSQL + Prisma + React** web application built for **real-time multilingual Speech-to-Text** (Hindi, English, and code-switched Hinglish), complete with **PostgreSQL persistence**, a **full CRUD transcription dashboard**, and **Text-to-Speech (Read Aloud)** playback.

---

## Table of Contents

1. [System Architecture & Data Flow](#1-system-architecture--data-flow)
2. [Technology Choices — What, Why Used, and Why It's Best](#2-technology-choices--what-why-used-and-why-its-best)
3. [Real-Time Speech-to-Text & Audio Pipeline (Step-by-Step)](#3-real-time-speech-to-text--audio-pipeline-step-by-step)
4. [PostgreSQL & Prisma ORM Explained](#4-postgresql--prisma-orm-explained)
5. [Complete API & WebSocket Reference](#5-complete-api--websocket-reference)
6. [Complete File-by-File Code Breakdown](#6-complete-file-by-file-code-breakdown)
7. [Step-by-Step Setup, Testing & Deployment](#7-step-by-step-setup-testing--deployment)

---

## 1. System Architecture & Data Flow

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Browser (React 19 + Vite + TanStack Query + Tailwind CSS v4)           │
│                                                                         │
│  1. Web Audio API (16kHz Mono PCM16) ──▶ Base64 chunks over WebSocket   │
│  2. REST Calls (CRUD / Search / TTS) ──▶ JSON over HTTP (/api/v1/*)     │
│  3. Fallbacks: Web Speech API (STT) & window.speechSynthesis (TTS)      │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
          ┌─────────────────────┴──────────────────────┐
          ▼ WebSocket (/ws/transcribe)                 ▼ HTTP (/api/v1/*)
┌─────────────────────────────────────────────────────────────────────────┐
│ Node.js + Express + TypeScript Backend (server/src)                     │
│                                                                         │
│  WebSocket Router (stt.ws.ts)                                           │
│    ├── GeminiLiveSttSession (@google/genai, gemini-3.1-flash-live)      │
│    └── WhisperHttpSttSession (self-hosted faster-whisper-server)        │
│                                                                         │
│  REST API Layers:                                                       │
│    Routes (Zod validation) ─▶ Controller ─▶ Service ─▶ Repository       │
│                                                       │                 │
│  TTS Proxy (/api/v1/tts/*) ─▶ Open-source TTS server  │                 │
└───────────────────────────────────────────────────────┼─────────────────┘
                                                        ▼
                                     ┌────────────────────────────────────┐
                                     │ Prisma ORM ──▶ PostgreSQL 16       │
                                     │ (with In-Memory fallback for dev)  │
                                     └────────────────────────────────────┘
```

---

## 2. Technology Choices — What, Why Used, and Why It's Best

| Layer | Technology Used | Why We Used It & Why It Is the Best Choice |
|---|---|---|
| **Backend Runtime** | **Node.js 20+ & Express 4 + TypeScript** | Non-blocking event loop handles concurrent WebSocket audio streams and REST requests cleanly in one process. Strict TypeScript catches bugs at compile time. |
| **Primary Real-Time STT** | **Gemini 3.1 Flash Live API** (`@google/genai`, `gemini-3.1-flash-live-preview`) | Native bidirectional WebSocket streaming (`ai.live.connect`) with `inputAudioTranscription`. Delivers sub-second streaming interim & final text and natively understands code-switched **Hindi + English (Hinglish)** without switching models. |
| **Self-Hosted Open-Source STT** | **`faster-whisper-server`** (`WhisperHttpSttSession`) | Drop-in open-source Whisper alternative via Docker (`STT_PROVIDER=whisper`). Runs 100% locally/privately without external cloud APIs by encoding 2.5s PCM16 windows into RIFF/WAV and calling `/v1/audio/transcriptions`. |
| **Zero-Config STT Fallback** | **Browser Web Speech API** (`SpeechRecognition`) | If server keys aren't configured or connection drops, users can still speak immediately in Chromium browsers with zero friction. |
| **Database** | **PostgreSQL 16** | Industry-standard relational database with native `UUID`, `TIMESTAMPTZ`, `TEXT[]` array filtering (`detectedLanguages`), `JSONB` (timestamped speech segments), and fast sorting/indexing. |
| **ORM & Migrations** | **Prisma ORM (`@prisma/client` v6)** | Generates a fully type-safe query client from `schema.prisma`, manages versioned SQL migrations (`prisma/migrations/`), and ensures zero SQL injection risk. |
| **Validation** | **Zod** | Validates **environment variables**, **REST request bodies/params/queries**, and **WebSocket frames** at runtime with automatic TypeScript type inference. |
| **Text-to-Speech (TTS)** | **Open-Source TTS Proxy (Kokoro/Piper) + Browser `speechSynthesis`** | Supports self-hosted open-source neural TTS (`POST /v1/audio/speech`) via `TTS_SERVER_URL`, with automatic browser voice fallback (automatically choosing `hi-IN` when Devanagari script is detected, or `en-IN` otherwise, with speed control `0.85x–1.5x`). |
| **Frontend** | **React 19 + Vite 6 + TanStack Query v5 + Tailwind CSS v4** | Vite gives instant HMR and tiny production bundles; TanStack Query manages caching, loading/error states, and automatic list refresh after create/update/delete; Tailwind CSS v4 provides clean utility styling with light/dark theme tokens. |
| **Logging & Security** | **Pino + Helmet + CORS + Compression** | Structured JSON logs with per-request `requestId` tracing, HTTP security headers, origin controls, and gzip response compression. |

---

## 3. Real-Time Speech-to-Text & Audio Pipeline (Step-by-Step)

1. **Microphone Capture (`client/src/lib/audio-capture.ts`)**
   - Calls `navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })`.
   - Creates a Web Audio `AudioContext`, connects an `AnalyserNode` (to drive the live 16-bar `AudioMeter` UI) and a `ScriptProcessorNode` (4096 samples) connected through a zero-gain node.
   - Browser mics usually sample at `44100 Hz` or `48000 Hz`. `downsampleTo16k()` converts `Float32Array` samples down to **16,000 Hz mono 16-bit signed PCM (`Int16Array`)**, then base64-encodes each chunk.

2. **WebSocket Streaming (`client/src/features/live-studio/hooks/useLiveTranscription.ts` -> `server/src/modules/stt/stt.ws.ts`)**
   - Client opens a WebSocket to `/ws/transcribe` and sends `{ "type": "start", "languageHint": "multilingual" }`.
   - `stt.ws.ts` validates the JSON frame with Zod (`clientControlSchema`) and asks `createSttSession()` (`stt.service.ts`) to pick the configured provider (`auto` -> `gemini` if `GEMINI_API_KEY` is set, else `whisper` if `WHISPER_SERVER_URL` is set).
   - Every ~85ms, the client sends `{ "type": "audio", "data": "<base64-pcm16>", "sampleRate": 16000 }`.

3. **AI Transcription Provider (`gemini-live.provider.ts` / `whisper-http.provider.ts`)**
   - **Gemini Live (`GeminiLiveSttSession`)**: Opens a live bidirectional session to `gemini-3.1-flash-live-preview` with `inputAudioTranscription: { languageCodes: ['hi-IN', 'en-IN'] }` (for `multilingual`). Incoming audio chunks sent before the upstream handshake finishes are safely buffered (capped at 30 chunks / ~3s) and flushed once ready. As Gemini emits `serverContent.inputTranscription`, the server emits `{ type: "transcript", text, isFinal, detectedLanguage, timestampMs }` back to the client in real time.
   - **Open-Source Whisper (`WhisperHttpSttSession`)**: Buffers incoming PCM16 frames in 2.5-second windows, skips silence (`RMS < 0.004`) to prevent Whisper hallucinations, wraps the audio in a 44-byte RIFF/WAV header, and posts to `WHISPER_SERVER_URL/v1/audio/transcriptions`.

4. **Saving & Language Detection (`server/src/lib/text-metrics.ts` & `transcriptions.service.ts`)**
   - When the user clicks **Save Note**, the frontend sends `POST /api/v1/transcriptions`.
   - On the server, `TranscriptionsService.create()` automatically:
     - Derives a smart title from the first 8 words if the user left the title blank (`deriveTitleFromContent`).
     - Computes accurate word count (`countWords`).
     - Detects scripts/languages (`detectLanguagesFromText`) using Unicode ranges (Devanagari `\u0900-\u097F` -> `hi`, Latin `[A-Za-z]` -> `en`, plus a lightweight Romanized Hinglish marker check for words like `aaj`, `kya`, `hai`, `namaste`, `karo`).

---

## 4. PostgreSQL & Prisma ORM Explained

### Schema (`server/prisma/schema.prisma`)

```prisma
model Transcription {
  id                String   @id @default(uuid()) @db.Uuid
  title             String   @db.VarChar(200)
  content           String   @db.Text
  primaryLanguage   String   @default("multilingual") @db.VarChar(32)
  detectedLanguages String[] @default([])
  provider          String   @default("gemini-3.1-flash-live-preview") @db.VarChar(64)
  durationSeconds   Int      @default(0)
  wordCount         Int      @default(0)
  notes             String?  @db.Text
  segments          Json     @default("[]")
  createdAt         DateTime @default(now()) @db.Timestamptz
  updatedAt         DateTime @updatedAt @db.Timestamptz

  @@index([createdAt(sort: Desc)])
  @@index([primaryLanguage])
  @@index([provider])
}
```

### Why Each Field & Index Exists

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| `id` | `UUID` (`@default(uuid())`) | Globally unique, non-guessable primary key safe to expose in URLs. |
| `title` | `VARCHAR(200)` | User-entered title or auto-generated summary of the first 8 words. |
| `content` | `TEXT` | Full transcribed note text (supports unlimited Hindi/Devanagari/English UTF-8). |
| `primaryLanguage` | `VARCHAR(32)` | Selected recording mode (`multilingual`, `hi-IN`, `en-IN`, `en-US`, `auto`). |
| `detectedLanguages` | `TEXT[]` | PostgreSQL array of detected languages (e.g. `['hi', 'en']`) enabling `has` array filtering. |
| `provider` | `VARCHAR(64)` | Tracks which engine produced the note (`gemini-3.1-flash-live`, `whisper-local`, `browser-web-speech`, `manual-entry`). |
| `durationSeconds` | `INTEGER` | Recording duration in seconds for sorting and summary stats. |
| `wordCount` | `INTEGER` | Server-computed word count for analytics/sorting. |
| `notes` | `TEXT` (nullable) | Optional user-added remarks/reminders inside the Edit drawer. |
| `segments` | `JSONB` | Stores timestamped utterance array (`[{ id, text, language, timestampMs, isFinal }]`). |
| `createdAt` / `updatedAt` | `TIMESTAMPTZ` | Timezone-aware timestamps for sorting (`Newest` / `Oldest`) and relative time display. |
| `@@index` rules | B-Tree indexes | Speeds up default `ORDER BY createdAt DESC` listing and filtering by language/provider. |

### Repository Pattern (`PrismaTranscriptionRepository` + `InMemoryTranscriptionRepository`)

`transcriptions.repository.ts` defines the `ITranscriptionRepository` interface:
- **In Production / PostgreSQL mode**: `server.ts` connects `PrismaTranscriptionRepository(prisma)`, verifies health via `SELECT 1` (`ping()`), and performs all CRUD, case-insensitive search (`contains`, `mode: 'insensitive'`), array filtering (`detectedLanguages: { has }`), pagination, and aggregate stats (`prisma.transcription.aggregate`).
- **In Local Preview / Test mode**: If `ALLOW_IN_MEMORY_DB=true` and PostgreSQL isn't running locally, `server.ts` cleanly falls back to `InMemoryTranscriptionRepository` (which implements the exact same interface, making unit/integration tests fast and allowing zero-DB local previews).

---

## 5. Complete API & WebSocket Reference

All REST endpoints are prefixed with `/api/v1` and return a standardized envelope:
- **Success:** `{ "success": true, "data": ..., "meta": ... }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] }, "requestId": "..." }`

### 5.1 Health Endpoints (`/api/v1/health`)

| Method | Endpoint | Purpose | Response `data` |
|---|---|---|---|
| `GET` | `/api/v1/health/live` | Liveness probe (for Docker/Render) | `{ status: "ok", uptimeSeconds, timestamp }` |
| `GET` | `/api/v1/health/ready` | Readiness & capability check (pings DB via `SELECT 1`) | `{ status: "ready" \| "degraded", database: "connected" \| "unreachable", databaseMode, sttProvider, geminiConfigured, whisperConfigured, ttsServerConfigured }` |

### 5.2 Transcriptions CRUD Endpoints (`/api/v1/transcriptions`)

| Method | Endpoint | Validation | Description |
|---|---|---|---|
| `GET` | `/api/v1/transcriptions` | Query (`listTranscriptionsQuerySchema`) | Paginated list + aggregate summary stats (`stats.totalCount`, `stats.totalWords`, `stats.totalDurationSeconds`, `stats.distinctLanguages`). |
| `GET` | `/api/v1/transcriptions/:id` | Params (`id` UUID) | Fetch one note by UUID. Returns `404 NOT_FOUND` if missing. |
| `POST` | `/api/v1/transcriptions` | Body (`createTranscriptionSchema`) | Create note from live speech or manual entry. Returns `201 Created`. |
| `PATCH` | `/api/v1/transcriptions/:id` | Params + Body (`updateTranscriptionSchema`) | Partially update `title`, `content`, `primaryLanguage`, `notes`, `durationSeconds`, `segments`. Recomputes `wordCount` & `detectedLanguages` if `content` changed. |
| `DELETE` | `/api/v1/transcriptions/:id` | Params (`id` UUID) | Permanently delete one note. Returns `204 No Content`. |
| `POST` | `/api/v1/transcriptions/bulk-delete` | Body (`{ ids: string[] }`, 1–100 UUIDs) | Delete multiple selected notes at once. Returns `{ deletedCount }`. |

**`GET /api/v1/transcriptions` Query Parameters:**
- `page` (int >= 1, default `1`)
- `pageSize` (int 1–100, default `20`; client requests `8`)
- `q` (string <= 200 chars — searches `title`, `content`, and `notes` case-insensitively)
- `language` (e.g. `all`, `multilingual`, `hi`, `en`)
- `provider` (optional provider filter)
- `sortBy` (`createdAt` | `updatedAt` | `wordCount` | `durationSeconds` | `title`, default `createdAt`)
- `sortOrder` (`asc` | `desc`, default `desc`)

**`POST /api/v1/transcriptions` Request Body Example:**
```json
{
  "title": "Team sync update",
  "content": "Aaj ki meeting 4 PM par rakhte hain, please send the link.",
  "primaryLanguage": "multilingual",
  "provider": "gemini-3.1-flash-live",
  "durationSeconds": 18,
  "notes": "Follow up with design team",
  "segments": [
    {
      "id": "seg-1",
      "text": "Aaj ki meeting 4 PM par rakhte hain, please send the link.",
      "language": "hi-en",
      "timestampMs": 1200,
      "isFinal": true
    }
  ]
}
```

### 5.3 Text-to-Speech Endpoints (`/api/v1/tts`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/tts/status` | Returns `{ serverTtsAvailable, defaultVoice, browserFallbackAvailable: true }`. |
| `POST` | `/api/v1/tts/synthesize` | Validates `{ text, voice?, speed (0.5–2.0) }` and proxies to `TTS_SERVER_URL/v1/audio/speech` returning `audio/mpeg`. If `TTS_SERVER_URL` is unset, returns `503` and the frontend automatically uses `window.speechSynthesis`. |

### 5.4 Real-Time Speech WebSocket (`/ws/transcribe`)

**Client -> Server Messages:**
- Start session: `{ "type": "start", "languageHint": "multilingual" | "hi-IN" | "en-IN" | "en-US" | "auto", "provider"?: "auto" | "gemini" | "whisper" }`
- Stream audio: `{ "type": "audio", "data": "<base64 PCM16>", "sampleRate": 16000 }`
- End stream: `{ "type": "stop" }`

**Server -> Client Messages:**
- Status event: `{ "type": "status", "state": "connecting" | "ready" | "closed" | "error", "provider": "...", "model"?: "...", "message"?: "..." }`
- Transcript event: `{ "type": "transcript", "text": "...", "isFinal": true | false, "detectedLanguage": "hi-en" | "hi" | "en", "timestampMs": 1250 }`

---

## 6. Complete File-by-File Code Breakdown

### Root & Infrastructure

| File | What It Does & Why It Exists |
|---|---|
| `package.json` | Root workspace orchestrator (`npm run dev`, `build`, `start`, `test`, `lint`, `db:*`) running server & client together via `concurrently`. |
| `tsconfig.base.json` | Shared strict TypeScript compiler settings inherited by both server and client. |
| `.env.example` | Documented template for all server/DB/STT/TTS environment variables. |
| `Dockerfile` | Multi-stage production container: builds Vite React client (`client/dist`), compiles TypeScript server (`server/dist`), generates Prisma client, and serves both from one lightweight Node 22 Alpine image. |
| `docker-compose.yml` | Launches `postgres:16-alpine` + `app`, plus an optional `open-source-stt` profile running `fedirz/faster-whisper-server`. |
| `render.yaml` | One-click Render Blueprint creating both a managed PostgreSQL database and the Node web service. |

### Backend (`server/`)

| File | What It Does & Why It Exists |
|---|---|
| `server/prisma/schema.prisma` | Defines the PostgreSQL `Transcription` table, column types, defaults, and B-Tree indexes. |
| `server/prisma/migrations/20261128000000_init/migration.sql` | Versioned SQL DDL migration creating the `Transcription` table and indexes safely in any environment. |
| `server/prisma/seed.ts` | Idempotent seed script inserting 3 realistic Hindi, English, and Hinglish sample notes when the table is empty. |
| `server/src/config/env.ts` | Parses and validates `process.env` at startup using Zod (`loadEnv()`); fails fast if configuration is malformed. |
| `server/src/lib/prisma.ts` | Singleton `PrismaClient` instance with clean `disconnectPrisma()` for graceful shutdown. |
| `server/src/lib/logger.ts` | Configures structured `pino` logger respecting `LOG_LEVEL`. |
| `server/src/lib/errors.ts` | Custom error class hierarchy (`AppError`, `BadRequestError`, `NotFoundError`, `ServiceUnavailableError`) mapped to clean HTTP status codes. |
| `server/src/lib/text-metrics.ts` | Pure utilities: `countWords`, `detectLanguagesFromText` (script + Hinglish detection), and `deriveTitleFromContent`. |
| `server/src/middlewares/request-context.ts` | Assigns a UUID `requestId` to every HTTP request/response (`x-request-id`) and logs latency cleanly. |
| `server/src/middlewares/validate.ts` | Reusable `validateBody`, `validateQuery`, `validateParams`, and `asyncHandler` Express wrappers using Zod. |
| `server/src/middlewares/error-handler.ts` | Global Express error middleware catching Zod/Prisma/`AppError` exceptions and returning consistent JSON errors without leaking stack traces in production. |
| `server/src/modules/health/health.routes.ts` | Exposes `/api/v1/health/live` and `/api/v1/health/ready`. |
| `server/src/modules/transcriptions/transcriptions.schema.ts` | Zod DTO schemas (`createTranscriptionSchema`, `updateTranscriptionSchema`, `listTranscriptionsQuerySchema`, `idParamSchema`, `bulkDeleteSchema`). |
| `server/src/modules/transcriptions/transcriptions.types.ts` | Domain TypeScript interfaces (`TranscriptionRecord`, `PaginatedTranscriptions`, `TranscriptionSummaryStats`). |
| `server/src/modules/transcriptions/transcriptions.repository.ts` | `ITranscriptionRepository` interface + `PrismaTranscriptionRepository` implementing PostgreSQL queries and aggregations. |
| `server/src/modules/transcriptions/transcriptions.memory-repo.ts` | In-memory implementation of `ITranscriptionRepository` for unit/integration tests and DB-less local preview. |
| `server/src/modules/transcriptions/transcriptions.service.ts` | Business logic layer: auto-derives titles, computes word counts & detected languages, throws `NotFoundError` cleanly. |
| `server/src/modules/transcriptions/transcriptions.controller.ts` | HTTP controller translating validated Express `req` into service calls and standardized JSON responses. |
| `server/src/modules/transcriptions/transcriptions.routes.ts` | Wires `/api/v1/transcriptions` Express routes with Zod validation middlewares. |
| `server/src/modules/stt/stt.types.ts` | Provider-agnostic `ISttSession` contract and `SttServerEvent` types. |
| `server/src/modules/stt/gemini-live.provider.ts` | `GeminiLiveSttSession`: connects to Gemini 3.1 Flash Live via `@google/genai`, streams PCM16 chunks, handles turn completion and interim/final transcripts. |
| `server/src/modules/stt/whisper-http.provider.ts` | `WhisperHttpSttSession`: encodes PCM16 buffers into WAV and calls self-hosted `faster-whisper-server` on 2.5s windows with silence gating. |
| `server/src/modules/stt/stt.service.ts` | Provider factory (`resolveActiveSttProvider`, `createSttSession`) selecting Gemini or Whisper based on configuration. |
| `server/src/modules/stt/stt.ws.ts` | Attaches `ws` WebSocket server at `/ws/transcribe` to the HTTP server and manages client control/audio frames. |
| `server/src/modules/tts/tts.routes.ts` | Exposes `/api/v1/tts/status` and `/api/v1/tts/synthesize` proxy for open-source TTS servers. |
| `server/src/app.ts` | Composes Express middlewares (`helmet`, `cors`, `compression`), mounts API routers, serves `client/dist` in production, and attaches 404/error handlers. |
| `server/src/server.ts` | Application entrypoint: connects Prisma (or falls back if configured), starts HTTP + WebSocket servers, and handles `SIGINT`/`SIGTERM` shutdown. |
| `server/src/__tests__/*` | Vitest unit tests (`text-metrics.test.ts`, `transcriptions.service.test.ts`) and Supertest HTTP API tests (`transcriptions.routes.test.ts`). |

### Frontend (`client/`)

| File | What It Does & Why It Exists |
|---|---|
| `client/index.html` | HTML shell loading `Inter` and `JetBrains Mono` Google Fonts. |
| `client/vite.config.ts` | Registers React + Tailwind CSS v4 Vite plugins and proxies `/api` and `/ws` to `http://localhost:4000` in development. |
| `client/src/styles/tokens.css` | Tailwind CSS v4 entry (`@import "tailwindcss"`), light/dark theme CSS variables, `@layer components` `.input-base`/`.card-surface` styles, and recording pulse animation. |
| `client/src/main.tsx` | Mounts React root inside `QueryClientProvider` (TanStack Query). |
| `client/src/App.tsx` | Sticky top bar (brand, live readiness badge, light/dark toggle) + responsive two-column single-page layout. |
| `client/src/lib/api-client.ts` | Typed `apiRequest` wrapper handling standardized `ApiSuccessResponse` / `ApiErrorResponse` envelopes. |
| `client/src/lib/audio-capture.ts` | Web Audio API microphone capture, 16kHz mono PCM16 downsampling, base64 encoding, and live FFT frequency levels. |
| `client/src/lib/format.ts` | Human-friendly formatters for durations (`0:45`, `2m 10s`), relative times (`3 min ago`), language labels (`Hindi + English`), and numbers. |
| `client/src/components/ui/Primitives.tsx` | Reusable `Button`, `Badge`, `EmptyState`, and `TableSkeleton` UI building blocks. |
| `client/src/components/ui/Dialog.tsx` | Accessible modal & slide-over drawer component (`Escape` key close, backdrop dismiss, ARIA dialog roles). |
| `client/src/components/ui/Toast.tsx` | Context-based toast notification system (`pushToast`) with auto-dismiss. |
| `client/src/features/live-studio/hooks/useLiveTranscription.ts` | React hook managing microphone lifecycle, `/ws/transcribe` WebSocket streaming, live interim/final transcript state, elapsed timer, audio meter bars, and automatic Web Speech fallback. |
| `client/src/features/live-studio/components/AudioMeter.tsx` | 16-bar real-time microphone input visualizer. |
| `client/src/features/live-studio/components/LiveStudio.tsx` | Primary voice-to-text studio card (Start/Stop speaking, language pills, live transcript paper canvas, copy/clear/save controls). |
| `client/src/features/live-studio/components/ManualEntryModal.tsx` | Modal form allowing users to type or paste a note manually with inline validation. |
| `client/src/features/history/api/transcriptions.api.ts` | TanStack Query hooks (`useHealthReadyQuery`, `useTranscriptionsQuery`, `useCreateTranscriptionMutation`, `useUpdateTranscriptionMutation`, `useDeleteTranscriptionMutation`, `useBulkDeleteTranscriptionsMutation`) with automatic cache invalidation. |
| `client/src/features/history/components/StatsBar.tsx` | 3-card summary showing total saved notes, total recorded time, and detected languages. |
| `client/src/features/history/components/HistoryTable.tsx` | Saved Notes panel with search, language filter, sort dropdown, Select mode for bulk delete, pagination, quick Listen/Edit/Delete actions, and empty/loading/error states. |
| `client/src/features/history/components/TranscriptionDrawer.tsx` | Slide-over detail & edit drawer with Read Aloud playback (server TTS or browser `speechSynthesis` + speed `0.85x–1.5x`), copy, `.txt` download, edit, and delete. |
| `client/src/features/history/components/DeleteConfirmModal.tsx` | Confirmation modal guarding single and bulk delete actions. |

---

## 7. Step-by-Step Setup, Testing & Deployment

### Local Development

1. **Install dependencies** (root, server, client):
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```

2. **Create environment file**:
   ```bash
   cp .env.example server/.env
   ```
   Fill in `server/.env`:
   - `DATABASE_URL`: `postgresql://postgres:postgrespassword@localhost:5432/vaaniscribe?schema=public`
   - `GEMINI_API_KEY`: your Google AI Studio API key (free tier supported for `gemini-3.1-flash-live-preview`)
   - *(Optional preview without local Postgres)*: set `ALLOW_IN_MEMORY_DB=true`

3. **Initialize Prisma & PostgreSQL**:
   ```bash
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   ```

4. **Start dev servers** (API on `http://localhost:4000`, React UI on `http://localhost:5173`):
   ```bash
   npm run dev
   ```

### Verification Commands

```bash
npm run lint    # Type-checks server and client (tsc --noEmit)
npm test        # Runs Vitest unit + Supertest integration tests
npm run build   # Builds Vite client bundle + compiles server TypeScript
```

### Docker Compose (App + PostgreSQL + Optional Open-Source Whisper)

```bash
# Standard: PostgreSQL + VaaniScribe (uses GEMINI_API_KEY)
docker compose up --build

# 100% Self-Hosted Open-Source STT (PostgreSQL + VaaniScribe + faster-whisper-server)
STT_PROVIDER=whisper WHISPER_SERVER_URL=http://whisper:8000 docker compose --profile open-source-stt up --build
```

### Cloud Deployment (Render Blueprint)

1. Push repository to GitHub.
2. In **Render**, click **New + -> Blueprint** and select this repo (`render.yaml` is pre-configured).
3. Enter your `GEMINI_API_KEY` when prompted. Render automatically provisions PostgreSQL, runs `prisma migrate deploy`, builds the frontend + backend, and starts the app on a public HTTPS/WSS URL.
