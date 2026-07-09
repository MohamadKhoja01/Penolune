import { describe, it, expect } from 'vitest';
import { narrationWindows, naturalDrawTime } from '../src/ai/timing.js';

const icon = (ink = 900) => ({ type: 'shape', kind: 'icon', paths: [{ d: 'x'.repeat(ink) }] });
const text = (kind, t) => ({ type: 'text', kind, text: t });

describe('narrationWindows', () => {
  it('allocates elements to sentences by spoken length, not by index', () => {
    // Short opener + long second sentence, 7 elements: the old index mapping crammed
    // title + 3 icons onto the short opener (they raced), here the opener gets 1 element
    // and the long sentence gets 6 — windows come out roughly even.
    const narration = 'التسويق مهم. يعتمد نجاح أي مشروع اليوم على فهم أدوات التسويق الرقمي الحديثة مثل البريد والتحليلات والإعلانات الممولة عبر المنصات.';
    const els = [text('title', 'عنوان'), icon(), icon(), icon(), icon(), icon(), text('bullet', 'نص')];
    const windows = narrationWindows(els, narration, 0.2, 14);
    expect(windows).toHaveLength(7);
    const spans = windows.map(([a, b]) => b - a);
    const ratio = Math.max(...spans) / Math.min(...spans);
    expect(ratio).toBeLessThan(2.5); // old mapping produced >5× spread → fast-then-slow
    // windows are contiguous & ordered
    for (let i = 1; i < windows.length; i++) {
      expect(windows[i][0]).toBeGreaterThanOrEqual(windows[i - 1][1] - 1e-9);
    }
    expect(windows[0][0]).toBeCloseTo(0.2);
    expect(windows.at(-1)[1]).toBeCloseTo(14);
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
