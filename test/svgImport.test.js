import { describe, it, expect } from 'vitest';
import { toRgb, rgbToHex } from '../src/engine/svgImport.js';

describe('toRgb', () => {
  it('parses 6-digit hex', () => expect(toRgb('#ff0000')).toEqual([255, 0, 0]));
  it('parses 3-digit hex', () => expect(toRgb('#0f0')).toEqual([0, 255, 0]));
  it('parses rgb()', () => expect(toRgb('rgb(10, 20, 30)')).toEqual([10, 20, 30]));
  it('returns null for unknown', () => expect(toRgb('none')).toBeNull());
});

describe('rgbToHex', () => {
  it('formats and clamps', () => {
    expect(rgbToHex([255, 0, 0])).toBe('#ff0000');
    expect(rgbToHex([300, -5, 128])).toBe('#ff0080'); // clamped 0..255
  });
});

describe('gradient averaging (3.3)', () => {
  it('blue + red averages to purple', () => {
    const a = toRgb('#0000ff'), b = toRgb('#ff0000');
    const avg = [0, 1, 2].map((i) => (a[i] + b[i]) / 2);
    expect(rgbToHex(avg)).toBe('#800080');
  });
});
