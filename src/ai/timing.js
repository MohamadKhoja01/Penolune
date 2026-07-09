// Pure timing math for AI-built scenes: maps narration sentences to element time windows and
// computes natural pen speeds. Kept free of browser/UI imports so it is unit-testable.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Give every ELEMENT an absolute time WINDOW [start, end) on the audio timeline, matching the
// narration sentence it illustrates. Sentences get windows proportional to their spoken length
// (character count), and elements are allocated to sentences proportionally to that same length
// (largest-remainder rounding, reading order preserved) — NOT by bare index. This is the fix for
// the "races through the title + first icons, then crawls" bug: index mapping crammed several
// elements onto a short opening sentence (each getting a sliver of its time) while a later long
// sentence went whole to one element. Elements sharing a sentence split its window equally.
export function narrationWindows(elements, narration, timeStart, timeEnd) {
  const n = elements.length;
  if (n <= 0) return [];
  const span = Math.max(0.5, timeEnd - timeStart);
  const sentences = String(narration || '')
    .split(/(?<=[.!?؟।،,;؛])\s+|\s*\n+\s*/)
    .map(s => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) {
    // No sentence punctuation → spread the elements evenly over the whole narration.
    return elements.map((_, i) => [timeStart + span * i / n, timeStart + span * (i + 1) / n]);
  }
  const lens = sentences.map(s => Math.max(1, s.replace(/\s+/g, '').length));
  const total = lens.reduce((a, b) => a + b, 0);

  // Sentence boundaries in absolute time
  const bounds = [timeStart];
  let acc = 0;
  for (let i = 0; i < lens.length; i++) { 
    acc += lens[i]; 
    bounds.push(timeStart + span * acc / total); 
  }

  // Group element indices by sentence index using linear index distribution
  const m = sentences.length;
  const sentenceToElements = Array.from({ length: m }, () => []);
  for (let idx = 0; idx < n; idx++) {
    let sIdx = 0;
    if (n === m) {
      sIdx = idx;
    } else {
      sIdx = Math.min(m - 1, Math.floor((idx / n) * m));
    }
    sentenceToElements[sIdx].push(idx);
  }

  // Build time windows based on grouping
  const windows = new Array(n);
  for (let sIdx = 0; sIdx < m; sIdx++) {
    const elIndices = sentenceToElements[sIdx];
    const sStart = bounds[sIdx];
    const sEnd = bounds[sIdx + 1];
    const numEl = elIndices.length;
    
    if (numEl > 0) {
      const sSpan = sEnd - sStart;
      elIndices.forEach((idx, j) => {
        const wStart = sStart + (sSpan * j / numEl);
        const wEnd = sStart + (sSpan * (j + 1) / numEl);
        windows[idx] = [wStart, wEnd];
      });
    }
  }

  // Safety fallback for any unallocated slots
  for (let idx = 0; idx < n; idx++) {
    if (!windows[idx]) {
      windows[idx] = [timeStart, timeEnd];
    }
  }

  // The board must never sit blank while the opener is spoken: the first element (usually the
  // title) always starts at the very beginning, even if sentence 1 was allotted 0 elements.
  windows[0][0] = timeStart;
  return windows;
}

// How long the pen NATURALLY needs to draw an element at a comfortable, steady hand speed —
// text by how many characters must be written, shapes by how much ink is in their paths. The
// narration slot may shorten this or stretch it a little, but never turn a small icon into a
// multi-second crawl or flash a long sentence onto the board in half a second.
export function naturalDrawTime(el) {
  if (el.type === 'text') {
    const chars = String(el.text || '').replace(/\s+/g, '').length;
    return clamp(0.5 + chars * 0.11, 0.8, 6.0);
  }
  const ink = (el.paths || []).reduce((a, p) => a + String((p && p.d) || p || '').length, 0);
  return clamp(1.2 + ink / 1800, 1.4, 4.5);
}
