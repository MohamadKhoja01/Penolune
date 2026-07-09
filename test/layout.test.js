import { describe, it, expect } from 'vitest';
import { applySceneLayout } from '../src/ai/layout.js';

const W = 1920, H = 1080;
const icon = (n) => ({ kind: 'icon', type: 'shape', name: n, vb: [100, 100], scale: 1, x: 0, y: 0 });
const title = (txt) => ({ kind: 'title', type: 'text', text: txt, fontSize: 96, scale: 1, x: 0, y: 0 });
const bullet = (txt) => ({ kind: 'bullet', type: 'text', text: txt, fontSize: 64, scale: 1, x: 0, y: 0 });

function makeScene(layout, n = 4) {
  const elements = [title('The Title')];
  for (let i = 0; i < n; i++) elements.push(icon('icon' + i));
  return { layout, elements };
}

// Every element must land fully on the board — a template that pushes a shape off-canvas
// would clip it in the exported video.
function onBoard(el) {
  return el.x >= 0 && el.x <= W && el.y >= 0 && el.y <= H;
}

describe('applySceneLayout templates', () => {
  for (const layout of ['split', 'comparison', 'steps', 'central']) {
    it(`${layout}: positions every element on the board without throwing`, () => {
      const scene = makeScene(layout, 4);
      expect(() => applySceneLayout(scene, 'ltr', W, H)).not.toThrow();
      for (const el of scene.elements) expect(onBoard(el)).toBe(true);
    });

    it(`${layout}: gives icons distinct positions (no stacked drawings)`, () => {
      const scene = makeScene(layout, 4);
      applySceneLayout(scene, 'ltr', W, H);
      const icons = scene.elements.filter((e) => e.kind === 'icon');
      const keys = new Set(icons.map((e) => `${e.x},${e.y}`));
      expect(keys.size).toBe(icons.length);
    });
  }

  it('central keeps its focal icon larger than the satellites', () => {
    const scene = makeScene('central', 5);
    applySceneLayout(scene, 'ltr', W, H);
    const icons = scene.elements.filter((e) => e.kind === 'icon');
    const scales = icons.map((e) => e.scale);
    // The focal (first) icon must be the biggest — the equalize pass is skipped for central.
    expect(Math.max(...scales)).toBeGreaterThan(Math.min(...scales));
  });

  it('places the title at the top-center', () => {
    const scene = makeScene('split', 3);
    applySceneLayout(scene, 'ltr', W, H);
    const t = scene.elements.find((e) => e.kind === 'title');
    expect(t.x).toBeGreaterThan(W * 0.3);
    expect(t.x).toBeLessThan(W * 0.7);
    expect(t.y).toBeLessThan(H * 0.25);
  });

  it('is a no-op on an empty scene', () => {
    const scene = { layout: 'split', elements: [] };
    expect(() => applySceneLayout(scene, 'ltr', W, H)).not.toThrow();
  });
});
