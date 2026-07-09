// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest';
import { Element } from '../src/engine/element.js';

// A full serialize→deserialize cycle must preserve every persisted field. undo/redo and
// save/load both round-trip a project through Element(el.toJSON()), so any field the
// constructor forgets to read back is silently lost on the next edit.
describe('Element JSON round-trip', () => {
  it('preserves spin.keep and spin.style (regression: these were dropped)', () => {
    const a = new Element({ type: 'shape', spin: { on: true, axis: 'y', count: 3, start: 1, end: 4, style: 'static', keep: true } });
    const b = new Element(a.toJSON());
    expect(b.spin.on).toBe(true);
    expect(b.spin.axis).toBe('y');
    expect(b.spin.count).toBe(3);
    expect(b.spin.style).toBe('static');
    expect(b.spin.keep).toBe(true);
  });

  it('defaults spin.style to oscillate and keep to false', () => {
    const b = new Element(new Element({ spin: { on: true } }).toJSON());
    expect(b.spin.style).toBe('oscillate');
    expect(b.spin.keep).toBe(false);
  });

  it('preserves core timing + transform fields', () => {
    const a = new Element({
      type: 'text', text: 'مرحبا', x: 300, y: 200, scale: 1.4, rotation: 15,
      flipX: true, drawTime: 3.3, pause: 1.1, delay: 0.5, exit: 'fade', zoomOnDraw: 'always',
    });
    const b = new Element(a.toJSON());
    for (const k of ['text', 'x', 'y', 'scale', 'rotation', 'flipX', 'drawTime', 'pause', 'delay', 'exit', 'zoomOnDraw']) {
      expect(b[k]).toEqual(a[k]);
    }
  });

  it('round-trips a motion path', () => {
    const a = new Element({ motion: { on: true, ease: 'linear', points: [{ x: 700, y: 200, start: 0, end: 2 }] } });
    const b = new Element(a.toJSON());
    expect(b.motion.on).toBe(true);
    expect(b.motion.ease).toBe('linear');
    expect(b.motion.points[0]).toMatchObject({ x: 700, y: 200, start: 0, end: 2 });
  });
});
