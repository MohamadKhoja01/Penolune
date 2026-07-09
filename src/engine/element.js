import { uid } from './util.js';
import { measurePaths, disposeMeasure, normalizeD } from './paths.js';
import { t } from '../ui/i18n.js';

// ---- Pure-JS geometric bounding box of an SVG path "d" string ----
// Deterministic in every browser (no canvas / SVG DOM), so the selection box matches the
// art identically in Safari, Chrome, Firefox, etc. Handles M L H V C S Q T A Z (abs+rel).
function solveQuad(A, B, C) {
  if (Math.abs(A) < 1e-12) return Math.abs(B) < 1e-12 ? [] : [-C / B];
  const disc = B * B - 4 * A * C;
  if (disc < 0) return [];
  const s = Math.sqrt(disc);
  return [(-B + s) / (2 * A), (-B - s) / (2 * A)];
}
function cubeAt(p0, p1, p2, p3, t) { const m = 1 - t; return m*m*m*p0 + 3*m*m*t*p1 + 3*m*t*t*p2 + t*t*t*p3; }
function quadAt(p0, p1, p2, t) { const m = 1 - t; return m*m*p0 + 2*m*t*p1 + t*t*p2; }
function cubicExt(x0,y0,x1,y1,x2,y2,x3,y3, inc) {
  const ts = [1];
  for (const [a0,a1,a2,a3] of [[x0,x1,x2,x3],[y0,y1,y2,y3]]) {
    const a=a1-a0, b=a2-a1, c=a3-a2, A=a-2*b+c, B=2*(b-a), C=a;
    for (const t of solveQuad(A,B,C)) if (t > 1e-6 && t < 1 - 1e-6) ts.push(t);
  }
  for (const t of ts) inc(cubeAt(x0,x1,x2,x3,t), cubeAt(y0,y1,y2,y3,t));
}
function quadExt(x0,y0,x1,y1,x2,y2, inc) {
  const ts = [1];
  for (const [a0,a1,a2] of [[x0,x1,x2],[y0,y1,y2]]) {
    const d = a0 - 2*a1 + a2;
    if (Math.abs(d) > 1e-9) { const t = (a0 - a1) / d; if (t > 1e-6 && t < 1 - 1e-6) ts.push(t); }
  }
  for (const t of ts) inc(quadAt(x0,x1,x2,t), quadAt(y0,y1,y2,t));
}
function arcExt(x1,y1, rx,ry, phiDeg, laf, sf, x2,y2, inc) {
  inc(x2, y2);
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (rx < 1e-9 || ry < 1e-9) return; // degenerates to a line; endpoints already counted
  const phi = phiDeg * Math.PI / 180, cosp = Math.cos(phi), sinp = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cosp*dx + sinp*dy, y1p = -sinp*dx + cosp*dy;
  let lam = (x1p*x1p)/(rx*rx) + (y1p*y1p)/(ry*ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const sign = (laf !== sf) ? 1 : -1;
  let num = rx*rx*ry*ry - rx*rx*y1p*y1p - ry*ry*x1p*x1p;
  num = Math.max(0, num);
  const den = rx*rx*y1p*y1p + ry*ry*x1p*x1p || 1e-9;
  const co = sign * Math.sqrt(num / den);
  const cxp = co * (rx * y1p / ry), cyp = co * (-ry * x1p / rx);
  const cx = cosp*cxp - sinp*cyp + (x1 + x2) / 2;
  const cy = sinp*cxp + cosp*cyp + (y1 + y2) / 2;
  const ang = (ux,uy,vx,vy) => { const dot = ux*vx + uy*vy; const len = Math.sqrt((ux*ux+uy*uy)*(vx*vx+vy*vy)) || 1e-9; let a = Math.acos(Math.max(-1, Math.min(1, dot/len))); if (ux*vy - uy*vx < 0) a = -a; return a; };
  const t1 = ang(1, 0, (x1p - cxp)/rx, (y1p - cyp)/ry);
  let dt = ang((x1p - cxp)/rx, (y1p - cyp)/ry, (-x1p - cxp)/rx, (-y1p - cyp)/ry);
  if (!sf && dt > 0) dt -= 2 * Math.PI;
  if (sf && dt < 0) dt += 2 * Math.PI;
  const N = 96;
  for (let k = 0; k <= N; k++) {
    const th = t1 + dt * (k / N);
    const ct = Math.cos(th), st = Math.sin(th);
    inc(cx + rx*ct*cosp - ry*st*sinp, cy + rx*ct*sinp + ry*st*cosp);
  }
}
function pathDBBox(d) {
  if (typeof d !== 'string') return null;
  const toks = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?\d*\.?\d+(?:[eE][-+]?\d+)?)/g;
  let mt; while ((mt = re.exec(d))) toks.push(mt[1] ? { c: mt[1] } : { n: parseFloat(mt[2]) });
  let i = 0; const num = () => (toks[i++] || {}).n || 0;
  let cx = 0, cy = 0, sx = 0, sy = 0, px = 0, py = 0, cmd = '';
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const inc = (x, y) => { if (x<minX)minX=x; if (y<minY)minY=y; if (x>maxX)maxX=x; if (y>maxY)maxY=y; };
  while (i < toks.length) {
    if (toks[i].c) { cmd = toks[i].c; i++; }
    else if (!cmd) { i++; continue; }
    const rel = cmd >= 'a' && cmd <= 'z';
    switch (cmd.toUpperCase()) {
      case 'M': { let x = num(), y = num(); if (rel) { x += cx; y += cy; } cx = x; cy = y; sx = x; sy = y; inc(x, y); cmd = rel ? 'l' : 'L'; px = cx; py = cy; break; }
      case 'L': { let x = num(), y = num(); if (rel) { x += cx; y += cy; } inc(x, y); cx = x; cy = y; px = cx; py = cy; break; }
      case 'H': { let x = num(); if (rel) x += cx; inc(x, cy); cx = x; px = cx; py = cy; break; }
      case 'V': { let y = num(); if (rel) y += cy; inc(cx, y); cy = y; px = cx; py = cy; break; }
      case 'C': { let x1=num(),y1=num(),x2=num(),y2=num(),x=num(),y=num(); if (rel){x1+=cx;y1+=cy;x2+=cx;y2+=cy;x+=cx;y+=cy;} cubicExt(cx,cy,x1,y1,x2,y2,x,y,inc); px=x2; py=y2; cx=x; cy=y; break; }
      case 'S': { let x2=num(),y2=num(),x=num(),y=num(); if (rel){x2+=cx;y2+=cy;x+=cx;y+=cy;} const x1=2*cx-px, y1=2*cy-py; cubicExt(cx,cy,x1,y1,x2,y2,x,y,inc); px=x2; py=y2; cx=x; cy=y; break; }
      case 'Q': { let x1=num(),y1=num(),x=num(),y=num(); if (rel){x1+=cx;y1+=cy;x+=cx;y+=cy;} quadExt(cx,cy,x1,y1,x,y,inc); px=x1; py=y1; cx=x; cy=y; break; }
      case 'T': { let x=num(),y=num(); if (rel){x+=cx;y+=cy;} const x1=2*cx-px, y1=2*cy-py; quadExt(cx,cy,x1,y1,x,y,inc); px=x1; py=y1; cx=x; cy=y; break; }
      case 'A': { let rx=num(),ry=num(),rot=num(),laf=num(),sf=num(),x=num(),y=num(); if (rel){x+=cx;y+=cy;} arcExt(cx,cy,rx,ry,rot,laf,sf,x,y,inc); cx=x; cy=y; px=cx; py=cy; break; }
      case 'Z': { inc(sx, sy); cx = sx; cy = sy; px = cx; py = cy; break; }
      default: i++;
    }
  }
  return (maxX < minX) ? null : { minX, minY, maxX, maxY };
}

// A near-white color is invisible on the (usually white) board, so any white art —
// e.g. the white crescent/text on a flag — vanishes. Detect it so such shapes can be
// outlined with a faint gray instead of an invisible white pen trace.
function isNearWhite(hex) {
  if (!hex || hex === 'none') return false;
  let c = String(hex).replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length < 6) return false;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  return r >= 238 && g >= 238 && b >= 238;
}

// A pen/outline color guaranteed to be visible on a light (white) whiteboard. Colors that
// are too light to be seen on white — a pale yellow, light gray, a near-white fill — are
// darkened while KEEPING their hue, so the trace reads as e.g. a readable amber instead of
// vanishing under the hand. Dark and mid colors pass through untouched. This is why "the
// pen moves but nothing appears" happened: light-but-not-white ink was drawn invisibly.
function inkForLightBoard(hex) {
  if (!hex || hex === 'none') return hex;
  let c = String(hex).replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length < 6) return hex;
  let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const MAX = 0.72; // anything lighter than this is hard to see on a white board
  if (L <= MAX) return hex;
  const f = 0.5 / Math.max(L, 0.001); // pull luminance down to ~0.5, preserving hue
  r = Math.round(Math.min(255, r * f));
  g = Math.round(Math.min(255, g * f));
  b = Math.round(Math.min(255, b * f));
  const h = (n) => n.toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b);
}

// Convert a hex color to its grayscale (luminance) equivalent for "no colors" mode.
function toGray(hex) {
  if (!hex || hex === 'none') return hex;
  let c = String(hex).replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length < 6) return hex;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b).toString(16).padStart(2, '0');
  return '#' + l + l + l;
}

// One drawable element on a scene. Holds transform, appearance, content and timing.
export class Element {
  constructor(data = {}) {
    this.id = data.id || uid();
    this.type = data.type || 'svg'; // svg | image | text | shape
    this.name = data.name || t('defaultElement');
    this.kind = data.kind || '';

    // transform (center position in canvas px)
    this.x = data.x ?? 480;
    this.y = data.y ?? 270;
    this.scale = data.scale ?? 1;
    this.rotation = data.rotation ?? 0;
    this.opacity = data.opacity ?? 1;
    this.flipX = data.flipX ?? false; // mirror horizontally (e.g. face the other way)
    this.flipY = data.flipY ?? false; // mirror vertically

    // Motion: the element can travel through a path of waypoints. Each waypoint = a
    // destination (x,y) reached between scene-absolute seconds `start` and `end` (you pick
    // exactly when each leg begins and ends on the scene timeline). The journey doesn't
    // delay later elements — the element just keeps moving on screen.
    const mo = data.motion || {};
    this.motion = {
      on: !!mo.on,
      ease: mo.ease || 'smooth',
      points: Array.isArray(mo.points)
        ? mo.points.map((p) => {
            const start = p.start ?? p.at ?? 0;            // p.at = legacy field
            const end = p.end ?? (start + (p.dur ?? 1.5)); // p.dur = legacy field
            return { x: p.x ?? this.x, y: p.y ?? this.y, start, end: Math.max(start + 0.1, end) };
          })
        : [],
    };

    // In-place flip: between scene-absolute seconds `start` and `end` the element flips on
    // itself — left↔right (axis 'x') or up↔down (axis 'y') — `count` full flips. It happens
    // ON the shape (no travel) and, like motion, doesn't delay later elements.
    const sp = data.spin || {};
    const spStart = sp.start ?? 0;
    this.spin = {
      on: !!sp.on,
      axis: sp.axis === 'y' ? 'y' : 'x',
      count: Math.max(0.5, sp.count ?? 2),
      start: spStart,
      end: Math.max(spStart + 0.1, sp.end ?? (spStart + 2)),
      // 'static' = a single held mirror flip; 'oscillate' = an animated card-flip (default).
      style: sp.style === 'static' ? 'static' : 'oscillate',
      // Keep the element mirrored after the flip window ends (used by spinAt). Without carrying
      // these two through the constructor, every save/reload AND every undo/redo (which go through
      // Project.fromJSON → new Element) silently reset them.
      keep: !!sp.keep,
    };

    // Motion-graphics keyframe tracks: one keyframe list per animatable transform property
    // (x, y, scale, rotation, opacity), each entry { t, v, ease }. Null in whiteboard mode, where
    // the element just uses its static transform. Sampled by engine/anim.js → sampleTransform().
    this.tracks = data.tracks ?? null;

    // appearance
    this.color = data.color ?? '#1f2933';
    this.strokeWidth = data.strokeWidth ?? 4;
    this.fill = data.fill ?? false;
    this.fillColor = data.fillColor ?? '#ffd166';
    // 'original' = use each path's own colors; 'mono' = single line color
    this.colorMode = data.colorMode ?? 'original';

    // content. paths are either "d" strings or { d, stroke, fill, w } objects.
    this.vb = data.vb ?? [100, 100]; // intrinsic art width/height
    this.paths = data.paths ?? [];   // for svg / shape
    this.src = data.src ?? null;     // dataURL for image
    this.text = data.text ?? '';     // for text
    this.fontSize = data.fontSize ?? 64;
    this.fontFamily = data.fontFamily ?? 'Cairo';
    this.fontWeight = data.fontWeight ?? 700;
    this.italic = data.italic ?? false;          // slanted text
    this.underline = data.underline ?? false;    // underline stroke
    this.letterSpacing = data.letterSpacing ?? 0; // extra px between glyphs
    this.lineHeight = data.lineHeight ?? 1;      // line-spacing multiplier
    // For text the pen/letter thickness reuses strokeWidth (default tuned for text below).

    // animation timing (seconds)
    this.anim = data.anim ?? (this.type === 'image' ? 'wipe' : this.type === 'text' ? 'write' : 'draw');
    this.delay = data.delay ?? 0;
    this.drawTime = data.drawTime ?? 2.2;
    this.pause = data.pause ?? 0.4;
    this.exit = data.exit ?? 'none'; // none | fade | slide-left/right/up/down | pop  (motion mode)
    this.exitTime = data.exitTime ?? 0.5;
    // Motion-graphics enter animation (used only when the scene renderMode is 'motion'):
    // none | fade | slide-left | slide-right | slide-up | slide-down | pop | zoom.
    this.enter = data.enter ?? 'fade';
    this.enterTime = data.enterTime ?? 0.5;
    // Easing curve for the enter/exit motion: easeOut | smooth | easeInOut | linear | back |
    // bounce | spring (see engine/anim.js). Gives each animation its "feel".
    this.enterEase = data.enterEase ?? 'easeOut';
    this.exitEase = data.exitEase ?? 'easeIn';
    this.zoomOnDraw = data.zoomOnDraw ?? 'default'; // 'default' | 'always' | 'never'
    this.speedMultiplier = data.speedMultiplier ?? 1.0; // 1.0 = normal, 2.0 = fast, 0.5 = slow

    // runtime caches (not serialized)
    this._measure = null;
    this._img = null;
    this._dirty = true;
  }

  // Normalized styled path list. Each item: { d, stroke, fill, w }.
  // `hasColor` flags whether any path carries its own colors (affects UI).
  styled() {
    return (this.paths || []).map((p) => {
      const d = normalizeD(typeof p === 'string' ? p : p.d);
      if (typeof p === 'string') return { d, stroke: null, fill: null, w: null };
      return { d, stroke: p.stroke ?? null, fill: p.fill ?? null, w: p.w ?? null };
    });
  }

  hasOwnColors() {
    return (this.paths || []).some((p) => typeof p === 'object' && (p.fill || p.stroke));
  }

  // Resolve the draw style for one path given the element's color mode.
  // Fill-only paths (e.g. flat colored icons) get a THIN pen-trace stroke so the final
  // result matches the source art exactly instead of a thick, blobby outline.
  resolveStyle(p) {
    if (p && p.stroke === 'none') {
      return {
        stroke: null,
        w: 0,
        fill: this.colorMode === 'mono' ? (p.fill ? toGray(p.fill) : null) : (p.fill || null),
      };
    }
    const hasStroke = !!(p && p.stroke);
    const vbMax = Math.max(this.vb[0] || 100, this.vb[1] || 100);
    const w = hasStroke ? (p.w || this.strokeWidth) : Math.max(0.5, vbMax * 0.016);
    if (this.colorMode === 'mono') {
      // "بلا ألوان": desaturate every color to grayscale so the art keeps its detail
      const g = toGray(p.stroke || p.fill || this.color);
      return {
        stroke: isNearWhite(g) ? '#bdbdbd' : g,
        w,
        fill: p.fill ? toGray(p.fill) : (this.fill ? toGray(this.fillColor) : null),
      };
    }
    // The pen-trace outline for a fill-only path normally matches the fill, but a white or
    // otherwise too-light color would be traced invisibly on the white board — darken it
    // (keeping its hue) so the shape's outline always shows. The fill color is untouched.
    const baseStroke = p.stroke || p.fill || this.color;
    return {
      stroke: inkForLightBoard(baseStroke),
      w,
      fill: p.fill || null,
    };
  }

  // lazily measured path set (svg/shape)
  measure() {
    if (this._measure && !this._dirty) return this._measure;
    disposeMeasure(this._measure);
    this._measure = (this.paths && this.paths.length) ? measurePaths(this.styled()) : null;
    this._dirty = false;
    return this._measure;
  }

  invalidate() { this._dirty = true; this._bbox = null; }

  // Release the hidden <path> nodes this element parked in the measurement SVG (see paths.js).
  // Call when an element is removed from a scene for good, so a long editing session that adds and
  // deletes many elements doesn't leak a growing pile of off-screen DOM nodes.
  dispose() {
    disposeMeasure(this._measure);
    this._measure = null;
    if (this._hw && this._hw.measure) disposeMeasure(this._hw.measure);
    this._hw = null;
    this._dirty = true;
  }

  // Latest scene-second any motion leg ends (absolute). 0 if no motion.
  motionMaxEnd() {
    if (!this.motion?.on) return 0;
    let m = 0;
    for (const s of this.motion.points) m = Math.max(m, s.end || 0);
    return m;
  }

  // Animated position at absolute scene time `t`. Before the first leg's start (and when
  // there's no motion) the element rests at its draw spot; between/after legs it holds the
  // last destination it reached.
  posAt(t) {
    const m = this.motion;
    if (!m || !m.on || !m.points.length) return { x: this.x, y: this.y };
    const ease = m.ease === 'linear' ? (k) => k : (k) => k * k * (3 - 2 * k); // smoothstep
    let fromX = this.x, fromY = this.y;
    for (const s of m.points) {
      const start = s.start || 0, end = Math.max(start + 0.0001, s.end || 0);
      if (t <= start) return { x: fromX, y: fromY };              // before this leg → hold
      if (t >= end) { fromX = s.x; fromY = s.y; continue; }        // leg finished
      const e = ease((t - start) / (end - start));
      return { x: fromX + (s.x - fromX) * e, y: fromY + (s.y - fromY) * e };
    }
    return { x: fromX, y: fromY };                                 // settled at last waypoint
  }

  // In-place flip multipliers at absolute scene time `t`. Returns axis scale factors that
  // oscillate 1 → -1 → 1 (a card-flip look); outside the window the element rests un-flipped.
  spinAt(t) {
    const s = this.spin;
    if (!s || !s.on) return { sx: 1, sy: 1 };
    const start = s.start || 0, end = Math.max(start + 0.0001, s.end || 0);
    
    if (t < start) return { sx: 1, sy: 1 };
    if (t > end) {
      if (s.keep) {
        if (s.style === 'static') {
          return s.axis === 'y' ? { sx: 1, sy: -1 } : { sx: -1, sy: 1 };
        } else {
          const f = Math.cos(Math.PI * 2 * (s.count || 2));
          const threshold = f < 0 ? -1 : 1;
          return s.axis === 'y' ? { sx: 1, sy: threshold } : { sx: threshold, sy: 1 };
        }
      }
      return { sx: 1, sy: 1 };
    }

    let f = 1;
    if (s.style === 'static') {
      f = -1;
    } else {
      const k = (t - start) / (end - start);
      f = Math.cos(k * Math.PI * 2 * (s.count || 2));
    }
    return s.axis === 'y' ? { sx: 1, sy: f } : { sx: f, sy: 1 };
  }

  // Latest scene-second the flip ends (absolute). 0 if off.
  spinMaxEnd() {
    return this.spin?.on ? (this.spin.end || 0) : 0;
  }

  // Tight bounding box of the actual artwork in viewBox coords (not the whole vb).
  // We rasterize the art to a small offscreen canvas and read its real silhouette: canvas
  // fill/stroke behaves IDENTICALLY across browsers, so the box matches what's drawn in
  // Safari, Chrome, etc. (SVG path measurement like getBBox/getPointAtLength gave wrong
  // results in Safari, collapsing the box into the artwork).
  artBBox() {
    if (this._bbox) return this._bbox;
    if (this.type === 'svg' || this.type === 'shape') {
      // Analytical (browser-independent) first; rasterization only as a safety net.
      const box = this._pathsBBox() || this._rasterBBox();
      if (box) { this._bbox = box; return this._bbox; }
    }
    return { x: 0, y: 0, w: this.vb[0], h: this.vb[1] };
  }

  // Union of every path's geometric bbox (computed in pure JS), expanded by each path's
  // stroke half-width. Identical across all browsers. Returns null if nothing parsed.
  _pathsBBox() {
    const styled = this.styled();
    if (!styled.length) return null;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of styled) {
      const bb = pathDBBox(normalizeD(p.d));
      if (!bb) continue;
      const sw = (this.resolveStyle(p).w || 0) / 2;
      if (bb.minX - sw < minX) minX = bb.minX - sw;
      if (bb.minY - sw < minY) minY = bb.minY - sw;
      if (bb.maxX + sw > maxX) maxX = bb.maxX + sw;
      if (bb.maxY + sw > maxY) maxY = bb.maxY + sw;
    }
    if (maxX < minX) return null;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  // Rasterize the styled paths to an offscreen canvas (exactly as the renderer draws them)
  // and return the ink bbox in viewBox coords, plus a tiny margin so the box sits just
  // outside the art. Returns null if rasterization isn't possible.
  _rasterBBox() {
    const styled = this.styled();
    if (!styled.length) return null;
    const vbW = this.vb[0] || 100, vbH = this.vb[1] || 100;
    const S = 256 / Math.max(vbW, vbH);              // render at ~256px on the long side
    const W = Math.max(1, Math.ceil(vbW * S)), H = Math.max(1, Math.ceil(vbH * S));
    let cv, ctx;
    // Plain DOM canvas (not OffscreenCanvas) — rock-solid getImageData across browsers,
    // including Safari where OffscreenCanvas 2D has been unreliable.
    try {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      ctx = cv.getContext('2d', { willReadFrequently: true });
    } catch { return null; }
    if (!ctx) return null;

    ctx.scale(S, S);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
    for (const p of styled) {
      let p2d; try { p2d = new Path2D(p.d); } catch { continue; }
      const style = this.resolveStyle(p);
      if (style.fill) ctx.fill(p2d);
      ctx.lineWidth = Math.max(0.1, style.w || 0);
      ctx.stroke(p2d);
    }

    let data;
    try { data = ctx.getImageData(0, 0, W, H).data; } catch { return null; }
    let minX = W, minY = H, maxX = -1, maxY = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (data[(y * W + x) * 4 + 3] > 12) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX) return null;
    // tight silhouette in viewBox coords (the visible gap is added later in bounds(),
    // in canvas pixels, so it stays consistent at any element scale)
    return {
      x: minX / S,
      y: minY / S,
      w: (maxX - minX + 1) / S,
      h: (maxY - minY + 1) / S,
    };
  }

  // image element (raster), loaded lazily
  image() {
    if (this._img) return this._img;
    if (!this.src) return null;
    const img = new Image();
    img.src = this.src;
    this._img = img;
    return img;
  }

  // Axis-aligned bounding box in canvas coords that fully contains the real artwork,
  // accounting for scale AND rotation (the 4 art corners are transformed like the render).
  bounds() {
    const a = this.artBBox();
    const cx = this.vb[0] / 2, cy = this.vb[1] / 2;
    const s = this.scale;
    const rad = (this.rotation || 0) * Math.PI / 180;
    const cos = Math.cos(rad), sin = Math.sin(rad);
    const corners = [[a.x, a.y], [a.x + a.w, a.y], [a.x + a.w, a.y + a.h], [a.x, a.y + a.h]];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [px, py] of corners) {
      const lx = (px - cx) * s, ly = (py - cy) * s;     // local, scaled, around the center
      const X = this.x + lx * cos - ly * sin;           // then rotated into canvas space
      const Y = this.y + lx * sin + ly * cos;
      if (X < minX) minX = X; if (Y < minY) minY = Y;
      if (X > maxX) maxX = X; if (Y > maxY) maxY = Y;
    }
    // Tight box hugging the real artwork. The visible gap around the selection box is
    // added by the overlay in SCREEN pixels, so it stays a constant size on screen
    // regardless of the element's scale or the canvas's display zoom.
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  toJSON() {
    const { _measure, _img, _dirty, _bbox, _hw, _mx, _my, _fsx, _fsy,
      _rscale, _rrot, ...rest } = this;
    return rest;
  }
}

// ---- Factories ----
export function elementFromAsset(asset, opts = {}) {
  return new Element({
    type: 'svg',
    name: asset.name,
    paths: JSON.parse(JSON.stringify(asset.paths)),
    vb: [...asset.vb],
    color: '#1f2933',
    strokeWidth: asset.w || 3,
    colorMode: 'original',
    ...opts,
  });
}

export function elementText(text, opts = {}) {
  return new Element({
    type: 'text',
    name: text.slice(0, 16) || t('defaultText'),
    text,
    anim: 'write',
    color: '#1f2933',
    drawTime: 1.8,
    ...opts,
  });
}

export function elementImage(src, naturalW, naturalH, name = t('defaultImage'), opts = {}) {
  return new Element({
    type: 'image',
    name,
    src,
    vb: [naturalW, naturalH],
    anim: 'wipe',
    drawTime: 2.2,
    ...opts,
  });
}

export function elementShape(kind, opts = {}) {
  const shapes = {
    rect: { 
      paths: [
        { d: 'M 8 20 C 35 19, 65 21, 92 20', stroke: '#1d4ed8', w: 3 },
        { d: 'M 90 18 C 91 40, 89 65, 90 82', stroke: '#1d4ed8', w: 3 },
        { d: 'M 92 80 C 65 81, 35 79, 8 80', stroke: '#1d4ed8', w: 3 },
        { d: 'M 10 82 C 9 60, 11 35, 10 18', stroke: '#1d4ed8', w: 3 }
      ], 
      name: t('rect') 
    },
    circle: { 
      paths: [
        { d: 'M 50 12 C 73 12, 88 28, 88 50 C 88 72, 72 88, 50 88 C 28 88, 12 72, 12 50 C 12 28, 28 12, 48 12 C 50 12, 54 13, 56 16', fill: 'rgba(239, 68, 68, 0.15)', stroke: '#b91c1c', w: 3 }
      ], 
      name: t('circle') 
    },
    triangle: { 
      paths: [
        { d: 'M 48 10 C 60 25, 78 60, 92 85', stroke: '#15803d', w: 3 },
        { d: 'M 94 83 C 70 84, 40 83, 6 83', stroke: '#15803d', w: 3 },
        { d: 'M 8 85 C 18 60, 36 25, 52 8', stroke: '#15803d', w: 3 }
      ], 
      name: t('triangle') 
    },
    star: { 
      paths: [
        { d: 'M 50 6 C 52 14, 58 26, 62 38 C 72 38, 84 38, 96 38 C 88 44, 78 52, 68 58 C 72 68, 76 80, 78 92 C 70 86, 60 78, 50 72 C 40 78, 30 86, 22 92 C 24 80, 28 68, 32 58 C 22 52, 12 44, 4 38 C 16 38, 28 38, 38 38 C 42 26, 48 14, 50 6 Z', fill: 'rgba(253, 224, 71, 0.25)', stroke: '#f59e0b', w: 3 }
      ], 
      name: t('star') 
    },
    heart: {
      paths: [
        { d: 'M 50 25 C 50 22, 42 12, 28 12 C 16 12, 10 22, 10 34 C 10 52, 28 70, 50 88 C 72 70, 90 52, 90 34 C 90 22, 84 12, 72 12 C 58 12, 50 22, 50 25 Z', fill: 'rgba(236, 72, 153, 0.2)', stroke: '#db2777', w: 3 }
      ],
      name: t('heart') || 'Heart'
    },
    line: { 
      paths: [
        { d: 'M 8 50 C 35 48, 65 52, 92 50', stroke: '#1f2933', w: 5 }
      ], 
      name: t('line') 
    },
    arrow: { 
      paths: [
        { d: 'M 10 50 C 35 48, 60 52, 82 50', stroke: '#1f2933', w: 5 },
        { d: 'M 62 30 C 68 36, 78 44, 84 50 C 78 56, 68 64, 62 70', stroke: '#1f2933', w: 5 }
      ], 
      name: t('arrow') 
    },
  };
  const s = shapes[kind] || shapes.rect;
  return new Element({ type: 'shape', name: s.name, paths: JSON.parse(JSON.stringify(s.paths)), vb: [100, 100], ...opts });
}
