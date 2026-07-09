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
    .split(/(?<=[.!?؟।])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) {
    // No sentence punctuation → spread the elements evenly over the whole narration.
    return elements.map((_, i) => [timeStart + span * i / n, timeStart + span * (i + 1) / n]);
  }
  const lens = sentences.map(s => Math.max(1, s.replace(/\s+/g, '').length));
  const total = lens.reduce((a, b) => a + b, 0);

  // Elements per sentence ∝ sentence length (largest remainder). A sentence can get 0 elements
  // (when there are fewer drawings than sentences): its time simply becomes extra hold on the
  // previous drawing — the finished drawing sits on the board while the narrator continues.
  const quota = lens.map(L => n * L / total);
  const counts = quota.map(q => Math.floor(q));
  let left = n - counts.reduce((a, b) => a + b, 0);
  quota
    .map((q, i) => ({ i, r: q - Math.floor(q) }))
    .sort((a, b) => b.r - a.r)
    .forEach(({ i }) => { if (left > 0) { counts[i]++; left--; } });

  // Sentence boundaries in absolute time, then equal sub-slots inside each sentence.
  const bounds = [timeStart];
  let acc = 0;
  for (let i = 0; i < lens.length; i++) { acc += lens[i]; bounds.push(timeStart + span * acc / total); }
  const windows = [];
  for (let i = 0; i < lens.length; i++) {
    for (let j = 0; j < counts[i]; j++) {
      const s0 = bounds[i], s1 = bounds[i + 1];
      windows.push([s0 + (s1 - s0) * j / counts[i], s0 + (s1 - s0) * (j + 1) / counts[i]]);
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
