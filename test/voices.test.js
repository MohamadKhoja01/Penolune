import { describe, it, expect } from 'vitest';
import { VOICE_CATALOG, voiceId, voicesForLang, resolveVoice } from '../src/ai/voices.js';
import { sanitizeVoice, sanitizeRate } from '../server/edgeTTSNode.mjs';

describe('VOICE_CATALOG', () => {
  it('offers male AND female voices for all three languages', () => {
    for (const lang of ['ar', 'en', 'tr']) {
      const genders = new Set(VOICE_CATALOG[lang].map(v => v.gender));
      expect(genders.has('m'), `${lang} needs a male voice`).toBe(true);
      expect(genders.has('f'), `${lang} needs a female voice`).toBe(true);
    }
  });

  it('has a rich Arabic set (the focus language) and no duplicate ids', () => {
    expect(VOICE_CATALOG.ar.length).toBeGreaterThanOrEqual(20);
    const all = Object.values(VOICE_CATALOG).flat().map(voiceId);
    expect(new Set(all).size).toBe(all.length);
  });

  it('every entry passes the server-side sanitizer (locale/name shapes are valid)', () => {
    for (const v of Object.values(VOICE_CATALOG).flat()) {
      expect(sanitizeVoice(v), `${voiceId(v)} must be a valid Edge voice shape`).toEqual({ locale: v.locale, name: v.name });
    }
  });
});

describe('resolveVoice', () => {
  it('honors a saved voice that matches the video language', () => {
    const v = resolveVoice('ar', 'ar-EG:SalmaNeural');
    expect(voiceId(v)).toBe('ar-EG:SalmaNeural');
  });

  it('falls back to a random voice of the RIGHT language when the saved voice mismatches', () => {
    const v = resolveVoice('tr', 'ar-EG:SalmaNeural', () => 0);
    expect(v.locale.startsWith('tr')).toBe(true);
  });

  it('picks randomly from the FULL catalog (natural randomness across all dialects)', () => {
    const pool = voicesForLang('en');
    const first = resolveVoice('en', 'random', () => 0);
    const last = resolveVoice('en', '', () => 0.999);
    expect(first).toBe(pool[0]);
    expect(last).toBe(pool.at(-1));
  });

  it('every language marks at least one ⭐ male and ⭐ female voice as a quality hint', () => {
    for (const lang of ['ar', 'en', 'tr']) {
      const tops = voicesForLang(lang).filter(v => v.top);
      expect(new Set(tops.map(v => v.gender)).size, `${lang} needs ⭐ m+f`).toBe(2);
    }
  });

  it('honors an explicit regional choice (manual choice is the user\'s right)', () => {
    const v = resolveVoice('ar', 'ar-SY:AmanyNeural');
    expect(voiceId(v)).toBe('ar-SY:AmanyNeural');
  });

  it('defaults to English for an unknown language', () => {
    expect(voicesForLang('xx')).toBe(VOICE_CATALOG.en);
  });
});

describe('sanitizeVoice (server)', () => {
  it('rejects anything that could break out of the SSML attribute', () => {
    expect(sanitizeVoice({ locale: "ar-SA' x='y", name: 'HamedNeural' })).toBeNull();
    expect(sanitizeVoice({ locale: 'ar-SA', name: "Hamed'/><evil>" })).toBeNull();
    expect(sanitizeVoice('ar-SA:HamedNeural')).toBeNull();
    expect(sanitizeVoice(null)).toBeNull();
  });
});

describe('sanitizeRate (server)', () => {
  it('accepts strict signed-percent rates and rejects everything else', () => {
    expect(sanitizeRate('-6%')).toBe('-6%');
    expect(sanitizeRate('+10%')).toBe('+10%');
    expect(sanitizeRate('-99%')).toBeNull();   // silly magnitude
    expect(sanitizeRate('6%')).toBeNull();     // missing sign
    expect(sanitizeRate("-6%' x")).toBeNull(); // injection attempt
    expect(sanitizeRate(null)).toBeNull();
  });
});
