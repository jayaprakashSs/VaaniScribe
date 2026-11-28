import { describe, expect, it } from 'vitest';
import {
  countWords,
  deriveTitleFromContent,
  detectLanguagesFromText,
} from '../lib/text-metrics.js';

describe('text-metrics', () => {
  it('counts words accurately across Devanagari and Latin scripts', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   ')).toBe(0);
    expect(countWords('Aaj meeting 4 PM par hai')).toBe(6);
    expect(countWords('नमस्ते मेरा order अभी तक नहीं आया')).toBe(7);
  });

  it('detects mixed Hindi (Devanagari) and English scripts', () => {
    const langs = detectLanguagesFromText('नमस्ते, please check my order status.');
    expect(langs).toEqual(expect.arrayContaining(['hi', 'en']));
  });

  it('detects Romanized Hinglish mixed with English', () => {
    const langs = detectLanguagesFromText('Aaj ka deploy complete ho gaya hai, please verify.');
    expect(langs).toEqual(expect.arrayContaining(['en', 'hi']));
  });

  it('derives concise titles from long transcript content', () => {
    expect(deriveTitleFromContent('   ')).toBe('Untitled Transcription');
    expect(
      deriveTitleFromContent(
        'One two three four five six seven eight nine ten eleven',
      ),
    ).toBe('One two three four five six seven eight');
  });
});
