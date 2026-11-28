-- CreateTable
CREATE TABLE "Transcription" (
    "id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "primaryLanguage" VARCHAR(32) NOT NULL DEFAULT 'multilingual',
    "detectedLanguages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "provider" VARCHAR(64) NOT NULL DEFAULT 'gemini-3.1-flash-live-preview',
    "durationSeconds" INTEGER NOT NULL DEFAULT 0,
    "wordCount" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "segments" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "Transcription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Transcription_createdAt_idx" ON "Transcription"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "Transcription_primaryLanguage_idx" ON "Transcription"("primaryLanguage");

-- CreateIndex
CREATE INDEX "Transcription_provider_idx" ON "Transcription"("provider");
