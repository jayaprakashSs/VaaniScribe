import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const SEED_TRANSCRIPTIONS = [
  {
    title: 'Product Standup — Q4 API Latency Check',
    content:
      'Aaj ka standup start karte hain. Yesterday we deployed the PostgreSQL indexing fix, aur p95 latency 420ms se 115ms par aa gayi hai. Next week we will roll out streaming WebSocket retries.',
    primaryLanguage: 'multilingual',
    detectedLanguages: ['en', 'hi'],
    provider: 'gemini-3.1-flash-live-preview',
    durationSeconds: 38,
    wordCount: 31,
    notes: 'Engineering daily sync — Hinglish code-switched sample.',
    segments: [
      {
        id: 'seg-1',
        text: 'Aaj ka standup start karte hain.',
        language: 'hi-en',
        timestampMs: 0,
        isFinal: true,
      },
      {
        id: 'seg-2',
        text: 'Yesterday we deployed the PostgreSQL indexing fix, aur p95 latency 420ms se 115ms par aa gayi hai.',
        language: 'hi-en',
        timestampMs: 11200,
        isFinal: true,
      },
      {
        id: 'seg-3',
        text: 'Next week we will roll out streaming WebSocket retries.',
        language: 'en',
        timestampMs: 26500,
        isFinal: true,
      },
    ],
  },
  {
    title: 'Customer Support Call — Order Tracking',
    content:
      'नमस्ते, मेरा order number 4829 अभी तक deliver नहीं हुआ है। Please check the dispatch status and send me an update on WhatsApp.',
    primaryLanguage: 'multilingual',
    detectedLanguages: ['hi', 'en'],
    provider: 'gemini-3.1-flash-live-preview',
    durationSeconds: 24,
    wordCount: 23,
    notes: 'Mixed Devanagari Hindi + English support inquiry.',
    segments: [
      {
        id: 'seg-1',
        text: 'नमस्ते, मेरा order number 4829 अभी तक deliver नहीं हुआ है।',
        language: 'hi',
        timestampMs: 0,
        isFinal: true,
      },
      {
        id: 'seg-2',
        text: 'Please check the dispatch status and send me an update on WhatsApp.',
        language: 'en',
        timestampMs: 12400,
        isFinal: true,
      },
    ],
  },
  {
    title: 'Architecture Review — Open Source Whisper Fallback',
    content:
      'We configured Gemini 3.1 Flash Live as our primary low-latency WebSocket speech recognizer, with an optional self-hosted faster-whisper container for offline or air-gapped deployments.',
    primaryLanguage: 'en',
    detectedLanguages: ['en'],
    provider: 'whisper-local',
    durationSeconds: 19,
    wordCount: 25,
    notes: 'System architecture summary.',
    segments: [
      {
        id: 'seg-1',
        text: 'We configured Gemini 3.1 Flash Live as our primary low-latency WebSocket speech recognizer, with an optional self-hosted faster-whisper container for offline or air-gapped deployments.',
        language: 'en',
        timestampMs: 0,
        isFinal: true,
      },
    ],
  },
];

async function main(): Promise<void> {
  const existingCount = await prisma.transcription.count();
  if (existingCount > 0) {
    console.log(`Database already has ${existingCount} transcriptions; skipping seed.`);
    return;
  }

  for (const item of SEED_TRANSCRIPTIONS) {
    await prisma.transcription.create({ data: item });
  }
  console.log(`Seeded ${SEED_TRANSCRIPTIONS.length} sample transcriptions.`);
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
