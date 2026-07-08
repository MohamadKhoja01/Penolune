// @vitest-environment happy-dom
// happy-dom supplies DOMParser for online.js's transitive svgImport import (no DOM is touched at
// import time; this just keeps the module graph happy in a headless run).
import { describe, it, expect } from 'vitest';
import { canonName } from '../src/data/online.js';

describe('canonName', () => {
  it('strips skin-tone and light/medium/dark modifiers', () => {
    expect(canonName('writing-hand-medium-dark-skin-tone')).toBe('writing-hand');
    expect(canonName('thumbs-up-light')).toBe('thumbs-up');
    expect(canonName('man-dark')).toBe('man');
  });

  it('leaves a plain name unchanged', () => {
    expect(canonName('rocket')).toBe('rocket');
  });
});
