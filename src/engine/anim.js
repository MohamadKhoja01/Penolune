// Unified animation core for Penolune's motion-graphics mode.
//
// A "track" is a list of keyframes [{ t, v, ease }] that is sampled to a single value at any
// scene-time. An element's animated transform lives in `el.tracks` as one track per property
// (x, y, scale, rotation, opacity). Whiteboard mode ignores all of this — the evaluator returns
// null when an element has no tracks, so the renderer falls back to the element's static
// transform and existing behavior is byte-for-byte unchanged. This is the foundation the whole
// motion-graphics feature is built on: independent, keyframable transform properties.

function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

// Easing functions, all mapping 0→0 and 1→1 (back/spring intentionally overshoot in between).
export const EASINGS = {
  linear: (k) => k,
  smooth: (k) => k * k * (3 - 2 * k),                 // smoothstep — matches legacy motion ease
  easeIn: (k) => k * k * k,
  easeOut: (k) => 1 - Math.pow(1 - k, 3),
  easeInOut: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  back: (k) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  bounce: (k) => {
    const n1 = 7.5625, d1 = 2.75;
    if (k < 1 / d1) return n1 * k * k;
    if (k < 2 / d1) { k -= 1.5 / d1; return n1 * k * k + 0.75; }
    if (k < 2.5 / d1) { k -= 2.25 / d1; return n1 * k * k + 0.9375; }
    k -= 2.625 / d1; return n1 * k * k + 0.984375;
  },
  spring: (k) => 1 - Math.exp(-6 * k) * Math.cos(k * Math.PI * 3), // damped, settles near 1
};

export function ease(name, k) {
  const fn = EASINGS[name] || EASINGS.easeInOut;
  return fn(clamp01(k));
}

// Sample one track (keyframes sorted by t) at scene-time `t`. Holds the first/last value outside
// the keyframe range. The easing of the SECOND keyframe of a pair governs that segment.
export function sampleTrack(keys, t, def = 0) {
  if (!keys || !keys.length) return def;
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = (b.t - a.t) || 1e-6;
      const k = ease(b.ease || 'easeInOut', (t - a.t) / span);
      return a.v + (b.v - a.v) * k;
    }
  }
  return last.v;
}

// Resolve every animated transform property of an element at scene-time `t`. Returns null when
// the element has NO tracks (the common whiteboard case) so the caller keeps using the static
// transform with zero overhead. When present, each field is either the sampled value or null
// (meaning "that property isn't animated — use the element's static value").
export function sampleTransform(el, t) {
  const tr = el && el.tracks;
  if (!tr) return null;
  const pick = (name, fallback) => (Array.isArray(tr[name]) && tr[name].length ? sampleTrack(tr[name], t, fallback) : null);
  return {
    x: pick('x', el.x),
    y: pick('y', el.y),
    scale: pick('scale', el.scale),
    rotation: pick('rotation', el.rotation),
    opacity: pick('opacity', el.opacity),
  };
}
