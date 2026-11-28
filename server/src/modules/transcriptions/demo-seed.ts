import { randomUUID } from 'node:crypto';
import type { TranscriptionRecord } from './transcriptions.types.js';

export function buildDemoSeedRecords(): TranscriptionRecord[] {
  const now = Date.now();
  return [
    {
      id: randomUUID(),
      title: 'Team Standup — API Speed Update',
      content:
        'Aaj ka standup start karte hain. Yesterday we improved the database search speed, aur ab response time 420ms se 115ms par aa gaya hai. Next week we will test live audio streaming.',
      primaryLanguage: 'multilingual',
      detectedLanguages: ['en', 'hi'],
      provider: 'gemini-3.1-flash-live',
      durationSeconds: 38,
      wordCount: 33,
      notes: 'Daily team update in Hinglish.',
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
          text: 'Yesterday we improved the database search speed, aur ab response time 420ms se 115ms par aa gaya hai.',
          language: 'hi-en',
          timestampMs: 11200,
          isFinal: true,
        },
        {
          id: 'seg-3',
          text: 'Next week we will test live audio streaming.',
          language: 'en',
          timestampMs: 26500,
          isFinal: true,
        },
      ],
      createdAt: new Date(now - 2 * 60 * 60 * 1000),
      updatedAt: new Date(now - 2 * 60 * 60 * 1000),
    },
    {
      id: randomUUID(),
      title: 'Customer Support — Order Status',
      content:
        'नमस्ते, मेरा order number 4829 अभी तक deliver नहीं हुआ है। Please check the dispatch status and send me an update on WhatsApp.',
      primaryLanguage: 'multilingual',
      detectedLanguages: ['hi', 'en'],
      provider: 'gemini-3.1-flash-live',
      durationSeconds: 24,
      wordCount: 23,
      notes: 'Mixed Hindi (Devanagari) and English customer inquiry.',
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
      createdAt: new Date(now - 45 * 60 * 1000),
      updatedAt: new Date(now - 45 * 60 * 1000),
    },
    {
      id: randomUUID(),
      title: 'Project Demo Notes — VaaniScribe',
      content:
        'Welcome to VaaniScribe. You can speak naturally in Hindi, English, or a mix of both, save your voice notes, edit them anytime, and listen back aloud.',
      primaryLanguage: 'en-IN',
      detectedLanguages: ['en'],
      provider: 'gemini-3.1-flash-live',
      durationSeconds: 19,
      wordCount: 28,
      notes: 'Quick walkthrough note for live demo.',
      segments: [
        {
          id: 'seg-1',
          text: 'Welcome to VaaniScribe. You can speak naturally in Hindi, English, or a mix of both, save your voice notes, edit them anytime, and listen back aloud.',
          language: 'en',
          timestampMs: 0,
          isFinal: true,
        },
      ],
      createdAt: new Date(now - 10 * 60 * 1000),
      updatedAt: new Date(now - 10 * 60 * 1000),
    },
  ];
}
