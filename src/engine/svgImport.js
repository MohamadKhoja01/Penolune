// Flattens an arbitrary SVG string into our drawable path model:
//   { vb:[w,h], paths:[{ d, stroke, fill, w }] }
// Handles <path>, <rect>, <circle>, <ellipse>, <line>, <polyline>, <polygon>,
// inherited presentation attributes (fill/stroke/stroke-width), inline styles, and
// flat group nesting. This lets any open-source icon (Tabler, Lucide, Twemoji, …) or a
// user-uploaded SVG become a hand-drawable, colorable element.

const CUR = '#1f2933';

function styleObj(str = '') {
  const o = {};
  str.split(';').forEach((kv) => {
    const i = kv.indexOf(':');
    if (i > 0) o[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
  });
  return o;
}

// Elements that DEFINE things rather than draw them. They must never be flattened into paths —
// crucially <clipPath>, which in many emoji sets (Fluent, Twemoji) wraps a full-canvas
// `<path fill="#fff" d="M0 0h32v32H0z"/>`; drawn literally that white rectangle covers the whole icon
// and it renders as a blank WHITE square. They can appear nested inside a <g>, not just at the top
// level, so we skip them wherever they occur.
const SKIP_TAGS = new Set([
  'defs', 'clippath', 'mask', 'pattern', 'symbol', 'marker', 'filter',
  'lineargradient', 'radialgradient', 'style', 'title', 'metadata', 'desc', 'script', 'foreignobject',
]);

function resolveColor(v, gradients) {
  if (!v || v === 'none' || v === 'transparent') return null;
  if (v === 'currentColor') return CUR;
  // Gradient/pattern paint references (fill="url(#…)") can't be drawn as a canvas gradient here, but
  // we approximate a <linearGradient>/<radialGradient> by the AVERAGE of its stop colors so colourful
  // sets (fluent-color, marketeq…) keep their real hue instead of turning flat grey. Unknown refs
  // (patterns, missing ids) still fall back to a neutral tone so the shape shows rather than breaks.
  const m = /^url\(["']?#([^"')]+)["']?\)/i.exec(v);
  if (m) return (gradients && gradients[m[1]]) || '#9aa4b2';
  if (/^url\(/i.test(v)) return '#9aa4b2';
  return v;
}

// Parse a CSS colour string to [r,g,b] (hex #rgb/#rrggbb and rgb()/rgba()); null if unrecognised.
export function toRgb(c) {
  if (!c) return null;
  c = String(c).trim();
  let m;
  if ((m = c.match(/^#([0-9a-f]{3})$/i))) return [0, 1, 2].map((i) => parseInt(m[1][i] + m[1][i], 16));
  if ((m = c.match(/^#([0-9a-f]{6})$/i))) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
  if ((m = c.match(/^rgba?\(([^)]+)\)/i))) { const p = m[1].split(',').map((s) => parseFloat(s)); return [p[0], p[1], p[2]]; }
  return null;
}
export function rgbToHex(rgb) {
  const h = (n) => Math.round(Math.max(0, Math.min(255, n))).toString(16).padStart(2, '0');
  return '#' + h(rgb[0]) + h(rgb[1]) + h(rgb[2]);
}

// Build { gradientId → flat hex } from every gradient in the document. A gradient with no stops of
// its own inherits them via href/xlink:href from a template gradient (common in icon sets).
function buildGradients(doc) {
  const byId = {};
  doc.querySelectorAll('[id]').forEach((e) => { byId[e.getAttribute('id')] = e; });
  const collectStops = (g, seen) => {
    const own = [...g.children].filter((c) => c.tagName.toLowerCase() === 'stop');
    if (own.length) return own;
    const href = g.getAttribute('href') || g.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
    if (href && href.startsWith('#') && !seen.has(href)) {
      seen.add(href);
      const ref = byId[href.slice(1)];
      if (ref) return collectStops(ref, seen);
    }
    return [];
  };
  const map = {};
  for (const g of doc.querySelectorAll('linearGradient, radialGradient')) {
    const id = g.getAttribute('id');
    if (!id) continue;
    const cols = collectStops(g, new Set()).map((s) => {
      const st = styleObj(s.getAttribute('style') || '');
      return toRgb(s.getAttribute('stop-color') ?? st['stop-color']);
    }).filter(Boolean);
    if (!cols.length) continue;
    const avg = cols.reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]).map((v) => v / cols.length);
    map[id] = rgbToHex(avg);
  }
  return map;
}

// presentation value with fallbacks: attribute → inline style → inherited
function pget(el, name, inherited, st) {
  return el.getAttribute(name) ?? st[name] ?? inherited[name];
}

function num(el, name, def = 0) {
  const v = parseFloat(el.getAttribute(name));
  return isNaN(v) ? def : v;
}

function circlePath(cx, cy, r) {
  return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
}
function ellipsePath(cx, cy, rx, ry) {
  return `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${rx * 2} 0 a ${rx} ${ry} 0 1 0 ${-rx * 2} 0 Z`;
}
function rectPath(x, y, w, h, rx, ry) {
  rx = rx || 0; ry = ry || rx || 0; if (rx && !ry) ry = rx; if (ry && !rx) rx = ry;
  rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
  if (!rx && !ry) return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
  return `M${x + rx} ${y} H${x + w - rx} A${rx} ${ry} 0 0 1 ${x + w} ${y + ry} `
    + `V${y + h - ry} A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h} `
    + `H${x + rx} A${rx} ${ry} 0 0 1 ${x} ${y + h - ry} `
    + `V${y + ry} A${rx} ${ry} 0 0 1 ${x + rx} ${y} Z`;
}
function pointsPath(pts, close) {
  const nums = (pts || '').trim().split(/[\s,]+/).map(Number).filter((n) => !isNaN(n));
  if (nums.length < 4) return '';
  let d = `M ${nums[0]} ${nums[1]}`;
  for (let i = 2; i < nums.length - 1; i += 2) d += ` L ${nums[i]} ${nums[i + 1]}`;
  return d + (close ? ' Z' : '');
}

// ---- transform support ----
// Icons (Twemoji, Fluent, …) frequently position shapes with a `transform` on the
// element or an ancestor <g>. Without applying it, those shapes render at their raw
// coordinates — e.g. a flag's background rect drawn far from its white emblem. We
// accumulate the transform down the tree and bake it into each path's geometry so the
// rest of the pipeline (measuring, hand-drawing) keeps working on plain `d` strings.

// Parse an SVG `transform` attribute into a DOMMatrix (handles the chained list form).
function parseTransform(str) {
  let m = new DOMMatrix();
  if (!str) return m;
  const re = /(\w+)\s*\(([^)]*)\)/g;
  let mt;
  while ((mt = re.exec(str))) {
    const fn = mt[1];
    const a = mt[2].trim().split(/[\s,]+/).map(Number).filter((n) => !isNaN(n));
    if (fn === 'translate') m = m.translate(a[0] || 0, a[1] || 0);
    else if (fn === 'scale') m = m.scale(a[0] ?? 1, a[1] ?? a[0] ?? 1);
    else if (fn === 'rotate') m = m.translate(a[1] || 0, a[2] || 0).rotate(a[0] || 0).translate(-(a[1] || 0), -(a[2] || 0));
    else if (fn === 'skewX') m = m.skewX(a[0] || 0);
    else if (fn === 'skewY') m = m.skewY(a[0] || 0);
    else if (fn === 'matrix' && a.length === 6) m = m.multiply(new DOMMatrix(a));
  }
  return m;
}

const rnd = (n) => { const r = Math.round(n * 1000) / 1000; return Object.is(r, -0) ? 0 : r; };

// Transform an arc's radii / x-rotation / sweep under a matrix's linear part. The ellipse
// is the image of the unit circle, so M·Mᵀ (symmetric) gives its principal axes & radii.
function transformArc(rx, ry, xrot, sf, M) {
  if (!rx || !ry) return { rx, ry, xrot, sf };
  const phi = (xrot * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi);
  // ellipse matrix E = R(phi)·diag(rx,ry), then N = L·E (L = linear part of M)
  const e00 = cp * rx, e01 = -sp * ry, e10 = sp * rx, e11 = cp * ry;
  const n00 = M.a * e00 + M.c * e10, n01 = M.a * e01 + M.c * e11;
  const n10 = M.b * e00 + M.d * e10, n11 = M.b * e01 + M.d * e11;
  const p = n00 * n00 + n01 * n01, r = n10 * n10 + n11 * n11, q = n00 * n10 + n01 * n11;
  const disc = Math.hypot((p - r) / 2, q), mid = (p + r) / 2;
  const nrx = Math.sqrt(Math.max(0, mid + disc)), nry = Math.sqrt(Math.max(0, mid - disc));
  const theta = (0.5 * Math.atan2(2 * q, p - r) * 180) / Math.PI;
  const det = M.a * M.d - M.b * M.c;
  return { rx: nrx, ry: nry, xrot: theta, sf: det < 0 ? 1 - sf : sf };
}

// Bake a matrix into a path `d` string (converts everything to absolute commands).
function transformPath(d, M) {
  if (!d || M.isIdentity) return d;
  const P = (x, y) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f];
  const toks = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;
  let t;
  while ((t = re.exec(d))) toks.push(t[1] != null ? t[1] : parseFloat(t[2]));
  const out = [];
  let i = 0, cmd = '', cx = 0, cy = 0, sx = 0, sy = 0;
  const n = () => toks[i++];
  while (i < toks.length) {
    if (typeof toks[i] === 'string') cmd = toks[i++];
    const rel = cmd >= 'a';
    const ax = (v) => (rel ? cx + v : v), ay = (v) => (rel ? cy + v : v);
    switch (cmd.toUpperCase()) {
      case 'M': { const x = ax(n()), y = ay(n()); out.push('M', ...P(x, y).map(rnd)); cx = sx = x; cy = sy = y; cmd = rel ? 'l' : 'L'; break; }
      case 'L': { const x = ax(n()), y = ay(n()); out.push('L', ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'H': { const x = rel ? cx + n() : n(); out.push('L', ...P(x, cy).map(rnd)); cx = x; break; }
      case 'V': { const y = rel ? cy + n() : n(); out.push('L', ...P(cx, y).map(rnd)); cy = y; break; }
      case 'C': { const x1 = ax(n()), y1 = ay(n()), x2 = ax(n()), y2 = ay(n()), x = ax(n()), y = ay(n()); out.push('C', ...P(x1, y1).map(rnd), ...P(x2, y2).map(rnd), ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'S': { const x2 = ax(n()), y2 = ay(n()), x = ax(n()), y = ay(n()); out.push('S', ...P(x2, y2).map(rnd), ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'Q': { const x1 = ax(n()), y1 = ay(n()), x = ax(n()), y = ay(n()); out.push('Q', ...P(x1, y1).map(rnd), ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'T': { const x = ax(n()), y = ay(n()); out.push('T', ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'A': { const rx = n(), ry = n(), xr = n(), laf = n(), sf = n(), x = ax(n()), y = ay(n()); const arc = transformArc(rx, ry, xr, sf, M); out.push('A', rnd(arc.rx), rnd(arc.ry), rnd(arc.xrot), laf, arc.sf, ...P(x, y).map(rnd)); cx = x; cy = y; break; }
      case 'Z': { out.push('Z'); cx = sx; cy = sy; break; }
      default: i++;
    }
  }
  return out.join(' ');
}

function walk(el, inherited, out, mtx, gradients) {
  const tag = el.tagName.toLowerCase();
  if (SKIP_TAGS.has(tag)) return; // definitions/non-rendered nodes — never flatten (see SKIP_TAGS)

  const st = styleObj(el.getAttribute('style') || '');
  const ctx = {
    fill: pget(el, 'fill', inherited, st),
    stroke: pget(el, 'stroke', inherited, st),
    'stroke-width': pget(el, 'stroke-width', inherited, st),
    'fill-opacity': pget(el, 'fill-opacity', inherited, st),
  };
  // Accumulate this element's own transform onto the inherited matrix; it applies to
  // this shape's geometry and is inherited by its children.
  const m = mtx.multiply(parseTransform(el.getAttribute('transform')));

  let d = null;
  if (tag === 'path') d = el.getAttribute('d');
  else if (tag === 'rect') d = rectPath(num(el, 'x'), num(el, 'y'), num(el, 'width'), num(el, 'height'), num(el, 'rx'), num(el, 'ry'));
  else if (tag === 'circle') d = circlePath(num(el, 'cx'), num(el, 'cy'), num(el, 'r'));
  else if (tag === 'ellipse') d = ellipsePath(num(el, 'cx'), num(el, 'cy'), num(el, 'rx'), num(el, 'ry'));
  else if (tag === 'line') d = `M ${num(el, 'x1')} ${num(el, 'y1')} L ${num(el, 'x2')} ${num(el, 'y2')}`;
  else if (tag === 'polyline') d = pointsPath(el.getAttribute('points'), false);
  else if (tag === 'polygon') d = pointsPath(el.getAttribute('points'), true);

  if (d) {
    // SVG spec: an unspecified fill defaults to BLACK — many logo/glyph icons (e.g. logos:500px)
    // are a bare <path d="…"/> with no paint attributes at all. Dropping them rendered the icon
    // as "no drawable shapes"; painting them black matches exactly what the thumbnail shows.
    const fill = resolveColor(ctx.fill === undefined ? '#000000' : ctx.fill, gradients);
    const stroke = resolveColor(ctx.stroke, gradients);
    let w = parseFloat(ctx['stroke-width']);
    if (isNaN(w)) w = stroke ? 2 : 0;
    const fo = ctx['fill-opacity'] != null ? parseFloat(ctx['fill-opacity']) : 1;
    if (fill || stroke) out.push({ d: transformPath(d, m), stroke, fill: fo === 0 ? null : fill, w: w || null });
  }

  for (const child of el.children) walk(child, ctx, out, m, gradients);
}

export function parseSVG(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svg = doc.querySelector('svg');
  if (!svg || doc.querySelector('parsererror')) throw new Error('SVG غير صالح');

  // viewBox or width/height
  let vb = [100, 100];
  const vbAttr = svg.getAttribute('viewBox');
  if (vbAttr) {
    const p = vbAttr.trim().split(/[\s,]+/).map(Number);
    if (p.length === 4) vb = [p[2], p[3]];
  } else {
    vb = [num(svg, 'width', 100) || 100, num(svg, 'height', 100) || 100];
  }

  // Root presentation defaults (e.g. Tabler sets fill="none" stroke="currentColor")
  const rootSt = styleObj(svg.getAttribute('style') || '');
  const inherited = {
    fill: svg.getAttribute('fill') ?? rootSt.fill,
    stroke: svg.getAttribute('stroke') ?? rootSt.stroke,
    'stroke-width': svg.getAttribute('stroke-width') ?? rootSt['stroke-width'],
  };

  const gradients = buildGradients(doc);
  const out = [];
  for (const child of svg.children) {
    const t = child.tagName.toLowerCase();
    if (t === 'defs' || t === 'style' || t === 'title' || t === 'metadata') continue;
    walk(child, inherited, out, new DOMMatrix(), gradients);
  }
  if (!out.length) throw new Error('لا توجد أشكال قابلة للرسم في الـ SVG');
  return { vb, paths: out };
}
