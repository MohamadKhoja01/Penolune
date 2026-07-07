// Path measurement utilities. We keep a hidden <svg> in the DOM so we can use the
// browser's native getTotalLength()/getPointAtLength() on real SVGPathElements, while
// drawing onto the canvas with Path2D for performance and progressive stroking.

const NS = 'http://www.w3.org/2000/svg';
let _svg = null;

function host() {
  if (_svg) return _svg;
  _svg = document.createElementNS(NS, 'svg');
  _svg.setAttribute('width', '0');
  _svg.setAttribute('height', '0');
  _svg.style.cssText = 'position:absolute;left:-9999px;top:-9999px;overflow:hidden';
  document.body.appendChild(_svg);
  return _svg;
}

// A full circle written as a single ~360° arc whose start ≈ end (e.g. "a r r 0 1 0 0.1 0")
// is mathematically degenerate and renders with an ugly seam/notch. Rewrite it as two
// clean half-circle arcs so strokes and fills look crisp.
export function normalizeD(d) {
  if (typeof d !== 'string') return d;
  return d.replace(
    /M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*a\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s+0\s+1\s+0\s+0?\.\d+\s+0\s*Z/gi,
    (m, x, y, r) => {
      const X = +x, Y = +y, R = +r;
      return `M${X} ${Y} a ${R} ${R} 0 1 0 0 ${2 * R} a ${R} ${R} 0 1 0 0 ${-2 * R} Z`;
    }
  );
}

// Round helper for serialized contour coordinates.
const _r = (n) => { const v = Math.round(n * 1000) / 1000; return Object.is(v, -0) ? 0 : v; };

// Split a path "d" into its individual subpaths (one per moveto), each re-serialized with
// an absolute leading M so it can be measured and stroked on its own. This matters because
// the canvas line-dash phase RESTARTS at every subpath: a single multi-subpath <path>
// stroked with one setLineDash() would reveal all its pieces at once (in parallel from
// each piece's start) instead of following the pen sequentially. Drawing each contour
// separately makes the progressive reveal match getPointAtLength's sequential tip.
export function splitSubpaths(d) {
  if (typeof d !== 'string') return [d];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d*\.\d+|\d+\.?)(?:[eE][+-]?\d+)?)/g;
  const toks = []; let t;
  while ((t = re.exec(d))) toks.push(t[1] != null ? t[1] : parseFloat(t[2]));
  const contours = [];
  let cur = [], cmd = '', cx = 0, cy = 0, sx = 0, sy = 0, i = 0;
  const n = () => toks[i++];
  const flush = () => { if (cur.length) contours.push(cur.join(' ')); cur = []; };
  while (i < toks.length) {
    if (typeof toks[i] === 'string') cmd = toks[i++];
    else if (!cmd) { i++; continue; }
    const rel = cmd >= 'a';
    switch (cmd.toUpperCase()) {
      case 'M': { let x = n(), y = n(); if (rel) { x += cx; y += cy; } flush(); cx = sx = x; cy = sy = y; cur.push('M', _r(x), _r(y)); cmd = rel ? 'l' : 'L'; break; }
      case 'L': { let x = n(), y = n(); if (rel) { x += cx; y += cy; } cur.push('L', _r(x), _r(y)); cx = x; cy = y; break; }
      case 'H': { let x = n(); if (rel) x += cx; cur.push('L', _r(x), _r(cy)); cx = x; break; }
      case 'V': { let y = n(); if (rel) y += cy; cur.push('L', _r(cx), _r(y)); cy = y; break; }
      case 'C': { let x1=n(),y1=n(),x2=n(),y2=n(),x=n(),y=n(); if (rel){x1+=cx;y1+=cy;x2+=cx;y2+=cy;x+=cx;y+=cy;} cur.push('C',_r(x1),_r(y1),_r(x2),_r(y2),_r(x),_r(y)); cx=x; cy=y; break; }
      case 'S': { let x2=n(),y2=n(),x=n(),y=n(); if (rel){x2+=cx;y2+=cy;x+=cx;y+=cy;} cur.push('S',_r(x2),_r(y2),_r(x),_r(y)); cx=x; cy=y; break; }
      case 'Q': { let x1=n(),y1=n(),x=n(),y=n(); if (rel){x1+=cx;y1+=cy;x+=cx;y+=cy;} cur.push('Q',_r(x1),_r(y1),_r(x),_r(y)); cx=x; cy=y; break; }
      case 'T': { let x=n(),y=n(); if (rel){x+=cx;y+=cy;} cur.push('T',_r(x),_r(y)); cx=x; cy=y; break; }
      case 'A': { let rx=n(),ry=n(),rot=n(),laf=n(),sf=n(),x=n(),y=n(); if (rel){x+=cx;y+=cy;} cur.push('A',_r(rx),_r(ry),_r(rot),laf,sf,_r(x),_r(y)); cx=x; cy=y; break; }
      case 'Z': { cur.push('Z'); cx = sx; cy = sy; break; }
      default: i++;
    }
  }
  flush();
  return contours.length ? contours : [d];
}

// Build a measured representation of a list of path entries (strings or {d}).
// Returns { subs: [{ d, len, el, path2d, contours }], total }. `contours` holds each
// single moveto-to-end piece (with its own length + Path2D) so the renderer can reveal
// them one after another instead of all at once.
export function measurePaths(list) {
  const subs = [];
  let total = 0;
  for (const entry of list) {
    const d = normalizeD(typeof entry === 'string' ? entry : entry.d);
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', d);
    host().appendChild(el);
    let len = 0;
    try { len = el.getTotalLength(); } catch { len = 0; }
    if (!isFinite(len) || len <= 0) len = 1;
    // Sample the path once to cache a reliable bounding box + start point (getBBox is
    // unreliable in Safari, but getPointAtLength — which the hand tip already uses — is
    // fine). The renderer uses these to reveal the fill in step with the pen.
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity, start = { x: 0, y: 0 };
    try {
      const N = 24;
      for (let i = 0; i <= N; i++) {
        const pt = el.getPointAtLength((len * i) / N);
        if (i === 0) start = { x: pt.x, y: pt.y };
        if (pt.x < minx) minx = pt.x; if (pt.x > maxx) maxx = pt.x;
        if (pt.y < miny) miny = pt.y; if (pt.y > maxy) maxy = pt.y;
      }
    } catch { minx = miny = 0; maxx = maxy = 1; }
    if (!isFinite(minx)) { minx = miny = 0; maxx = maxy = 1; }
    // Per-contour pieces, measured individually so progressive stroking is sequential.
    const contours = [];
    for (const cd of splitSubpaths(d)) {
      const ce = document.createElementNS(NS, 'path');
      ce.setAttribute('d', cd);
      host().appendChild(ce);
      let clen = 0; try { clen = ce.getTotalLength(); } catch { clen = 0; }
      ce.remove();
      if (!isFinite(clen) || clen <= 0) clen = 0.0001;
      contours.push({ d: cd, len: clen, path2d: new Path2D(cd) });
    }
    // Keep the sub's traced length in sync with the pieces (equals getTotalLength, since
    // moveto gaps add nothing) so the hand tip and the stroke reveal stay aligned.
    const csum = contours.reduce((a, c) => a + c.len, 0);
    if (csum > 0) len = csum;
    subs.push({ d, len, el, path2d: new Path2D(d), bbox: { minx, miny, maxx, maxy }, start, contours });
    total += len;
  }
  return { subs, total };
}

export function disposeMeasure(measure) {
  if (!measure) return;
  for (const s of measure.subs) s.el?.remove();
}

// Given a measure and a global progress 0..1, return the drawing tip point in
// viewBox coordinates, plus which sub is active.
export function tipAt(measure, progress) {
  const want = progress * measure.total;
  let acc = 0;
  for (const s of measure.subs) {
    if (want <= acc + s.len) {
      const local = want - acc;
      let pt;
      try { pt = s.el.getPointAtLength(local); } catch { pt = { x: 0, y: 0 }; }
      return { x: pt.x, y: pt.y, sub: s };
    }
    acc += s.len;
  }
  const last = measure.subs[measure.subs.length - 1];
  let pt = { x: 0, y: 0 };
  try { pt = last.el.getPointAtLength(last.len); } catch {}
  return { x: pt.x, y: pt.y, sub: last };
}
