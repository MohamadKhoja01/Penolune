import { describe, it, expect } from 'vitest';
import { translateArabicIcon, hasArabic } from '../src/data/arDict.js';

describe('translateArabicIcon', () => {
  it('maps exact Arabic words to their English icon keyword', () => {
    expect(translateArabicIcon('قطة')).toBe('cat');
    expect(translateArabicIcon('سيارة')).toBe('car');
    expect(translateArabicIcon('مستشفى')).toBe('hospital');
  });

  it('prefers compound sports keys over the bare «كرة»', () => {
    expect(translateArabicIcon('كرة')).toBe('globe');       // bare ball → globe (legacy)
    expect(translateArabicIcon('كرة سلة')).toBe('basketball');
    expect(translateArabicIcon('كرة قدم')).toBe('soccer');
  });

  it('falls back to a substring match', () => {
    expect(translateArabicIcon('صورة قطة')).toBe('cat'); // contains «قطة»
  });

  it('passes through non-Arabic / unknown input unchanged', () => {
    expect(translateArabicIcon('rocket')).toBe('rocket');
    expect(translateArabicIcon('')).toBe('');
  });
});

describe('hasArabic', () => {
  it('detects Arabic characters', () => {
    expect(hasArabic('قطة')).toBe(true);
    expect(hasArabic('cat')).toBe(false);
    expect(hasArabic('cat قطة')).toBe(true);
    expect(hasArabic('')).toBe(false);
  });
});
