// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { Scene } from '../src/engine/scene.js';
import { Element } from '../src/engine/element.js';

const el = (opts) => new Element({ type: 'shape', drawTime: 2, pause: 0.5, ...opts });

describe('Scene.schedule', () => {
  it('lays elements out sequentially: each starts after the previous one finishes its pause', () => {
    const sc = new Scene({ elements: [el(), el()] });
    const { map, duration } = sc.schedule(); // no project → no zoom delay
    const a = map.get(sc.elements[0].id);
    const b = map.get(sc.elements[1].id);
    expect(a).toMatchObject({ start: 0, drawStart: 0, drawEnd: 2, holdEnd: 2.5 });
    expect(b).toMatchObject({ start: 2.5, drawStart: 2.5, drawEnd: 4.5, holdEnd: 5 });
    expect(duration).toBeCloseTo(5, 5);
  });

  it('honors per-element delay', () => {
    const sc = new Scene({ elements: [el({ delay: 1 })] });
    const s = sc.schedule().map.get(sc.elements[0].id);
    expect(s.start).toBe(1);
    expect(s.drawEnd).toBe(3);
  });

  it('adds a 0.2s zoom lead before the FIRST zoomed element only', () => {
    const sc = new Scene({ elements: [el(), el()] });
    const proj = { autoZoom: true };
    const map = sc.schedule(proj).map;
    // First element: drawStart pushed 0.2s after its start for the camera move.
    expect(map.get(sc.elements[0].id).drawStart).toBeCloseTo(0.2, 5);
    // Subsequent zoomed elements draw immediately (no extra lead).
    const b = map.get(sc.elements[1].id);
    expect(b.drawStart).toBeCloseTo(b.start, 5);
  });

  it('speedMultiplier shortens the effective draw time', () => {
    const sc = new Scene({ elements: [el({ drawTime: 4, speedMultiplier: 2 })] });
    const s = sc.schedule().map.get(sc.elements[0].id);
    expect(s.drawEnd - s.drawStart).toBeCloseTo(2, 5); // 4 / 2
  });

  it('a long motion path extends liveEnd (and duration) without pushing the next element', () => {
    const mover = el({ motion: { on: true, points: [{ x: 900, y: 200, start: 0, end: 8 }] } });
    const sc = new Scene({ elements: [mover, el()] });
    const { map, duration } = sc.schedule();
    const a = map.get(sc.elements[0].id);
    const b = map.get(sc.elements[1].id);
    expect(b.start).toBeCloseTo(2.5, 5);        // next element NOT delayed by the 8s journey
    expect(a.liveEnd).toBeGreaterThanOrEqual(8); // but the mover stays alive through its journey
    expect(duration).toBeGreaterThanOrEqual(8);
  });

  it('a fade exit extends the scene by exitTime', () => {
    const sc = new Scene({ elements: [el({ exit: 'fade', exitTime: 1.5 })] });
    const { duration } = sc.schedule();
    expect(duration).toBeCloseTo(2.5 + 1.5, 5); // holdEnd 2.5 + exit 1.5
  });
});
