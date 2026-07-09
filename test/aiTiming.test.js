import { describe, it, expect } from 'vitest';
import { narrationWindows, naturalDrawTime } from '../src/ai/timing.js';

const icon = (ink = 900) => ({ type: 'shape', kind: 'icon', paths: [{ d: 'x'.repeat(ink) }] });
const text = (kind, t) => ({ type: 'text', kind, text: t });

describe('narrationWindows', () => {
  it('allocates elements to sentences by index order, aligning drawings with their corresponding sentences', () => {
    const narration = 'التسويق مهم. يعتمد نجاح المشروع على فهم الأدوات.';
    const els = [text('title', 'عنوان'), icon()];
    const windows = narrationWindows(els, narration, 0.2, 10);
    expect(windows).toHaveLength(2);
    expect(windows[0][0]).toBeCloseTo(0.2);
    expect(windows[1][1]).toBeCloseTo(10);
    expect(windows[1][0]).toBeGreaterThanOrEqual(windows[0][1]);
  });

  it('never leaves the board blank at the start even if the opener gets 0 elements', () => {
    const narration = 'نعم. ثم نشرح الفكرة الأساسية بتفصيل كبير جداً وطويل ومهم للمشاهد كله هنا.';
    const windows = narrationWindows([text('title', 'ع'), icon()], narration, 0.2, 10);
    expect(windows[0][0]).toBeCloseTo(0.2); // first element anchored to the very start
  });

  it('spreads elements evenly when the narration has no sentence punctuation', () => {
    const windows = narrationWindows([icon(), icon(), icon(), icon()], 'كلام بلا ترقيم', 0, 8);
    expect(windows.map(([a]) => a)).toEqual([0, 2, 4, 6]);
  });

  it('leaves unowned time for element-less sentences (becomes the previous hold)', () => {
    const narration = 'أولاً نخطط. ثم ندرس السوق جيداً قبل أي خطوة. بعدها نطلق المنتج للجمهور. نراقب النتائج ونحللها.';
    const windows = narrationWindows([text('title', 'خطة'), icon(), icon()], narration, 0.2, 16);
    expect(windows).toHaveLength(3);
    // still ordered and inside the audio span
    for (const [a, b] of windows) {
      expect(a).toBeGreaterThanOrEqual(0.2);
      expect(b).toBeLessThanOrEqual(16 + 1e-9);
      expect(b).toBeGreaterThan(a);
    }
  });
});

describe('naturalDrawTime', () => {
  it('scales text writing time with character count, within bounds', () => {
    const short = naturalDrawTime(text('bullet', 'نص'));
    const long = naturalDrawTime(text('text', 'جملة طويلة جداً تحتاج وقتاً أطول للكتابة على اللوح'));
    expect(short).toBeGreaterThanOrEqual(0.8);
    expect(long).toBeGreaterThan(short);
    expect(long).toBeLessThanOrEqual(6.0);
  });

  it('caps icon draw time so a small icon can never crawl for many seconds', () => {
    expect(naturalDrawTime(icon(200))).toBeLessThan(2);
    expect(naturalDrawTime(icon(50000))).toBeLessThanOrEqual(4.5);
  });
});
