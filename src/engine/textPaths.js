// Real handwriting: converts text into actual glyph OUTLINE paths (properly shaped —
// including connected/cursive Arabic via HarfBuzz) so the hand can trace each letter's
// shape like a person writing, instead of revealing pre-printed text.
//
// Pipeline: HarfBuzz (shaping + bidi) → glyph ids + positions → opentype.js glyph paths.

const OPENTYPE_URL = 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.min.js';
const HBJS_URL = 'https://cdn.jsdelivr.net/npm/harfbuzzjs@0.3.6/hbjs.js';
const HBWASM_URL = 'https://cdn.jsdelivr.net/npm/harfbuzzjs@0.3.6/hb.wasm';
// Cairo covers Arabic + Latin and matches the UI font.
const FONT_URL = 'https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/cairo/Cairo%5Bslnt,wght%5D.ttf';

let _ready = null;
let otf = null, hb = null, hbfont = null, upm = 1000;

function loadScript(src) {
  return new Promise((res, rej) => {
    if ([...document.scripts].some((s) => s.src === src)) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src));
    document.head.appendChild(s);
  });
}

export function ensureTextEngine() {
  if (_ready) return _ready;
  _ready = (async () => {
    await Promise.all([loadScript(OPENTYPE_URL), loadScript(HBJS_URL)]);
    const fontBuf = await (await fetch(FONT_URL)).arrayBuffer();
    otf = window.opentype.parse(fontBuf);
    upm = otf.unitsPerEm || 1000;
    const wasm = await WebAssembly.instantiate(await (await fetch(HBWASM_URL)).arrayBuffer());
    hb = window.hbjs(wasm.instance);
    const face = hb.createFace(hb.createBlob(new Uint8Array(fontBuf)), 0);
    hbfont = hb.createFont(face);
    hbfont.setScale(upm, upm);
    return true;
  })().catch((e) => { console.warn('handwriting engine unavailable:', e); return false; });
  return _ready;
}

export function isTextReady() { return !!otf && !!hbfont; }
export function getOtf() { return otf; }
export function getUpm() { return upm; }

function isRTL(t) { return /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(t); }

// One character's bidi class: strong L (Latin letters/digits), strong R (Arabic/Hebrew), or
// neutral (spaces/punctuation). Digits are treated as L so numbers stay left-to-right.
function charDir(ch) {
  if (/[A-Za-z0-9]/.test(ch)) return 'L';
  if (/[֐-׿؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(ch)) return 'R';
  return 'N';
}

// Split a line into maximal same-direction runs (a simplified Unicode bidi algorithm): each
// neutral attaches to its neighbours when they agree, otherwise to the base direction. Returns
// runs in LOGICAL (reading) order as { rtl, text }. HarfBuzz shapes one direction per buffer and
// does NO bidi reordering, so we must feed it each run separately in its own direction —
// otherwise an English word inside an Arabic line comes out reversed.
function bidiRuns(line, baseRtl) {
  const chars = [...line];
  const dirs = chars.map(charDir);
  const n = dirs.length;
  const baseD = baseRtl ? 'R' : 'L';
  for (let i = 0; i < n; i++) {
    if (dirs[i] !== 'N') continue;
    let p = i - 1; while (p >= 0 && dirs[p] === 'N') p--;
    let q = i + 1; while (q < n && dirs[q] === 'N') q++;
    const prev = p >= 0 ? dirs[p] : baseD;
    const next = q < n ? dirs[q] : baseD;
    dirs[i] = prev === next ? prev : baseD;
  }
  const runs = [];
  let cur = null;
  for (let i = 0; i < n; i++) {
    const rtl = dirs[i] === 'R';
    if (cur && cur.rtl === rtl) cur.text += chars[i];
    else { cur = { rtl, text: chars[i] }; runs.push(cur); }
  }
  return runs;
}

function shiftPath(path, dx, dy) {
  for (const c of path.commands) {
    if (c.x != null) c.x += dx; if (c.y != null) c.y += dy;
    if (c.x1 != null) c.x1 += dx; if (c.y1 != null) c.y1 += dy;
    if (c.x2 != null) c.x2 += dx; if (c.y2 != null) c.y2 += dy;
  }
}

// Slant (italic) by shearing every point horizontally around the line's baseline:
// points above the baseline lean to the right, giving a true oblique without re-shaping.
function shearPath(path, baseY, slant) {
  for (const c of path.commands) {
    if (c.x != null && c.y != null) c.x += slant * (baseY - c.y);
    if (c.x1 != null && c.y1 != null) c.x1 += slant * (baseY - c.y1);
    if (c.x2 != null && c.y2 != null) c.x2 += slant * (baseY - c.y2);
  }
}

// Build ordered glyph-outline paths for the given text.
// opts: { slant, letterSpacing, lineHeight, underline }
// Returns { paths: [{ d }], vb:[w,h] } in WRITING order, or null if the engine isn't ready.
export function buildTextPaths(text, fontSize, opts = {}) {
  if (!isTextReady() || !text) return null;
  const slant = opts.slant || 0;
  const letterSpacing = opts.letterSpacing || 0;
  const lineMul = opts.lineHeight || 1;
  const underline = !!opts.underline;
  const scale = fontSize / upm;
  const asc = (otf.ascender / upm) * fontSize;
  const desc = Math.abs(otf.descender / upm) * fontSize;
  const lineH = (asc + desc + fontSize * 0.18) * lineMul;
  const padX = fontSize * 0.22;
  const padY = fontSize * 0.28;
  const lines = text.split('\n');

  const glyphs = []; // { path|underline, li, w } — w = writing order within the whole text
  let maxLineWidth = 0;
  let wCounter = 0;

  lines.forEach((line, li) => {
    if (!line) return;
    const baseRtl = isRTL(line);
    const baseY = asc + li * lineH;

    // Shape each directional run on its own so mixed Arabic+English lays out correctly (the
    // Latin word stays left-to-right instead of being reversed by a single RTL shaping pass).
    const runs = bidiRuns(line, baseRtl); // logical order
    const shapedRuns = runs.map((run) => {
      const buf = hb.createBuffer();
      buf.addText(run.text);
      buf.setDirection(run.rtl ? 'rtl' : 'ltr');
      buf.guessSegmentProperties();                      // fills script/language for shaping/joining
      buf.setDirection(run.rtl ? 'rtl' : 'ltr');         // keep our direction (guess can't override)
      hb.shape(hbfont, buf);
      const shaped = buf.json(hbfont);
      buf.destroy();
      let width = 0;
      for (const sh of shaped) width += sh.ax * scale + letterSpacing;
      return { run, shaped, width };
    });

    // Lay runs out left→right in VISUAL order (runs reversed when the line's base is RTL), and
    // give each run its horizontal offset.
    const visualRuns = baseRtl ? [...shapedRuns].reverse() : shapedRuns;
    const xOff = new Map();
    let vx = 0;
    for (const sr of visualRuns) { xOff.set(sr, vx); vx += sr.width; }

    // Emit glyphs in natural WRITING order: runs in logical (reading) order, each written in its
    // own reading direction, while positioning every glyph at its correct VISUAL x.
    for (const sr of shapedRuns) {
      const positions = [];
      let cx = xOff.get(sr);
      for (const sh of sr.shaped) { positions.push(cx + sh.dx * scale); cx += sh.ax * scale + letterSpacing; }
      const order = sr.run.rtl ? [...sr.shaped.keys()].reverse() : [...sr.shaped.keys()];
      for (const k of order) {
        const sh = sr.shaped[k];
        const x = positions[k];
        const y = baseY - sh.dy * scale;
        const glyph = otf.glyphs.get(sh.g);
        const path = glyph.getPath(x, y, fontSize);
        if (!path.commands || !path.commands.length) continue; // spaces etc.
        if (slant) shearPath(path, baseY, slant);
        glyphs.push({ path, li, w: wCounter++ });
      }
    }

    if (vx > maxLineWidth) maxLineWidth = vx;

    // underline: a baseline-following stroke across the whole line, drawn after its letters
    if (underline && vx > 0) {
      const yU = baseY + fontSize * 0.14;
      const x1 = 0 + slant * (baseY - yU);
      const x2 = vx + slant * (baseY - yU);
      glyphs.push({ underline: { x1, x2, y: yU }, li, w: wCounter++ });
    }
  });

  if (!glyphs.length) return null;

  const textW = Math.max(10, maxLineWidth);
  const textH = lines.length * lineH;
  const vb = [textW + 2 * padX, textH + 2 * padY];
  const offX = padX;
  const offY = padY;

  // writing order: top line first, then the order glyphs were emitted within each line
  glyphs.sort((a, b) => (a.li !== b.li ? a.li - b.li : a.w - b.w));

  const paths = glyphs.map((g) => {
    if (g.underline) {
      const { x1, x2, y } = g.underline;
      return { d: `M${(x1 + offX).toFixed(2)} ${(y + offY).toFixed(2)} L${(x2 + offX).toFixed(2)} ${(y + offY).toFixed(2)}` };
    }
    shiftPath(g.path, offX, offY);
    return { d: g.path.toPathData(2) };
  });
  return { paths, vb };
}
