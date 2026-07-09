import { h, icon } from './components.js';
import { t } from './i18n.js';

export function mountCanvasInteractions(app) {
  const stage = document.getElementById('stage');
  const overlay = document.getElementById('overlay');
  const canvasEl = document.getElementById('canvas');
  let snapGuides = []; // alignment guide lines drawn while dragging (project-space X/Y positions)

  // Live display scale measured from the canvas's ACTUAL rendered size. Using the cached
  // app.displayScale can go stale if the layout shifts without a window-resize event
  // (late fonts, scrollbars, panel reflow) — and a wrong scale offsets the selection box
  // more the farther an element sits from the origin, so the box looked fine at the top
  // but clipped shapes lower/right on the canvas.
  const liveScale = () => {
    const r = canvasEl.getBoundingClientRect();
    return (r.width / (app.project.width || 1)) || app.displayScale || 1;
  };

  const toCanvas = (clientX, clientY) => {
    const r = canvasEl.getBoundingClientRect();
    const s = liveScale();
    const tx = (clientX - r.left) / s;
    const ty = (clientY - r.top) / s;

    // Map from zoomed canvas space back to project space:
    const sc = app.scene;
    const isZoomActive = app.player.playing;
    if (sc && isZoomActive) {
      const sched = sc.schedule(app.project);
      const cam = app.player.renderer.getCameraTransform(sc, app.player.time, sched);
      const px = (tx - app.project.width / 2) / cam.scale + cam.cx;
      const py = (ty - app.project.height / 2) / cam.scale + cam.cy;
      return { x: px, y: py };
    }
    return { x: tx, y: ty };
  };

  function hitTest(cx, cy) {
    const els = app.scene.elements;
    const t = app.player.time;
    for (let i = els.length - 1; i >= 0; i--) {
      const el = els[i];
      const b = el.bounds();
      // The bbox is computed at the element's draw spot (el.x/el.y). If it has travelled
      // along its motion path, its visible box is shifted by the same amount the overlay
      // shifts the selection box — so test against the DISPLACED box, otherwise a moved
      // element becomes unclickable where it actually appears.
      let dx = 0, dy = 0;
      if (el.motion && el.motion.on && el.posAt) {
        const mp = el.posAt(t);
        dx = mp.x - el.x; dy = mp.y - el.y;
      }
      if (cx >= b.x + dx && cx <= b.x + dx + b.w && cy >= b.y + dy && cy <= b.y + dy + b.h) return el;
    }
    return null;
  }

  // click to select / deselect
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.handle')) return; // handled by handle drag
    const { x, y } = toCanvas(e.clientX, e.clientY);
    const hit = hitTest(x, y);
    if (hit) {
      app.select(hit.id);
      startMove(e, hit);
    } else {
      app.select(null);
    }
  });

  // Snap the dragged element's center to the board center and to the centers of other elements,
  // within a small screen-space threshold, returning the snapped position + the guide lines to
  // draw. Holding Alt disables snapping (handled by the caller). Alignment snapping is what makes
  // it easy to center a drawing or line two up without nudging pixel by pixel.
  function computeSnap(el, nx, ny) {
    const thresh = 7 / (liveScale() || 1); // ~7 screen px, converted to project units
    const xs = [app.project.width / 2];
    const ys = [app.project.height / 2];
    for (const o of app.scene.elements) { if (o.id !== el.id) { xs.push(o.x); ys.push(o.y); } }
    let bestX = null, bestY = null;
    for (const v of xs) { const d = Math.abs(nx - v); if (d <= thresh && (!bestX || d < bestX.d)) bestX = { v, d }; }
    for (const v of ys) { const d = Math.abs(ny - v); if (d <= thresh && (!bestY || d < bestY.d)) bestY = { v, d }; }
    const guides = [];
    if (bestX) guides.push({ axis: 'v', v: bestX.v });
    if (bestY) guides.push({ axis: 'h', v: bestY.v });
    return { x: bestX ? bestX.v : nx, y: bestY ? bestY.v : ny, guides };
  }

  function startMove(e, el) {
    const start = toCanvas(e.clientX, e.clientY);
    const ox = el.x, oy = el.y;
    const move = (ev) => {
      const p = toCanvas(ev.clientX, ev.clientY);
      let nx = ox + (p.x - start.x);
      let ny = oy + (p.y - start.y);
      if (ev.altKey) { snapGuides = []; }
      else { const s = computeSnap(el, nx, ny); nx = s.x; ny = s.y; snapGuides = s.guides; }
      el.x = nx; el.y = ny;
      app.player.draw();
      renderOverlay();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      snapGuides = [];
      renderOverlay();
      app.refreshProperties();
      app.scheduleAutosave();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startScale(e, el) {
    e.stopPropagation();
    const startD = dist(toCanvas(e.clientX, e.clientY), { x: el.x, y: el.y }) || 1;
    const s0 = el.scale;
    const move = (ev) => {
      const d = dist(toCanvas(ev.clientX, ev.clientY), { x: el.x, y: el.y });
      el.scale = Math.max(0.05, s0 * (d / startD));
      app.player.draw();
      renderOverlay();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      app.refreshProperties();
      app.scheduleAutosave();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  function startRotate(e, el) {
    e.stopPropagation();
    const center = { x: el.x, y: el.y };
    const move = (ev) => {
      const p = toCanvas(ev.clientX, ev.clientY);
      const ang = Math.atan2(p.y - center.y, p.x - center.x) * 180 / Math.PI + 90;
      el.rotation = Math.round(ang);
      app.player.draw();
      renderOverlay();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      app.refreshProperties();
      app.scheduleAutosave();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  // Pink alignment guides shown while dragging (board/element center snapping). Screen X = project
  // X × displayScale (the camera is never zoomed while editing, so no camera term is needed).
  function drawSnapGuides() {
    if (!snapGuides.length) return;
    const s = liveScale();
    for (const g of snapGuides) {
      const line = document.createElement('div');
      line.style.cssText = g.axis === 'v'
        ? `position:absolute;top:0;bottom:0;left:${g.v * s}px;width:1px;background:#ff3d90;pointer-events:none;z-index:5;`
        : `position:absolute;left:0;right:0;top:${g.v * s}px;height:1px;background:#ff3d90;pointer-events:none;z-index:5;`;
      overlay.appendChild(line);
    }
  }

  function renderOverlay() {
    overlay.innerHTML = '';
    drawSnapGuides();
    const el = app.selected;
    if (!el) return;
    const b = el.bounds();
    const s = liveScale();

    const sc = app.scene;
    const sched = sc.schedule(app.project);
    const isZoomActive = app.player.playing;
    const cam = isZoomActive
      ? app.player.renderer.getCameraTransform(sc, app.player.time, sched)
      : { scale: 1.0, cx: app.project.width / 2, cy: app.project.height / 2 };

    let bx = b.x;
    let by = b.y;
    if (el.motion && el.motion.on && el.posAt) {
      const mp = el.posAt(app.player.time);
      bx += mp.x - el.x;
      by += mp.y - el.y;
    }

    // Transform bbox top-left to zoomed project coords:
    const tx1 = (bx - cam.cx) * cam.scale + app.project.width / 2;
    const ty1 = (by - cam.cy) * cam.scale + app.project.height / 2;

    // Transform bbox bottom-right to zoomed project coords:
    const tx2 = (bx + b.w - cam.cx) * cam.scale + app.project.width / 2;
    const ty2 = (by + b.h - cam.cy) * cam.scale + app.project.height / 2;

    // Constant gap in SCREEN pixels, so the box sits a clear, even distance from the art
    // no matter the element's scale or the canvas zoom.
    const GAP = 10;
    const left = tx1 * s - GAP;
    const top = ty1 * s - GAP;
    const width = (tx2 - tx1) * s + 2 * GAP;
    const height = (ty2 - ty1) * s + 2 * GAP;
    const box = h('div', { class: 'selbox', style: {
      left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`,
    } });
    overlay.appendChild(box);

    // scale handle (bottom-right of the gapped box)
    const sh = h('div', { class: 'handle', title: t('resize'), style: { left: `${left + width}px`, top: `${top + height}px` } });
    sh.addEventListener('pointerdown', (e) => startScale(e, el));
    overlay.appendChild(sh);

    // rotate handle (top-center of the gapped box)
    const rh = h('div', { class: 'handle', title: t('rotate'), style: { left: `${left + width / 2}px`, top: `${top - 22}px`, background: 'var(--accent-2)' } });
    rh.addEventListener('pointerdown', (e) => startRotate(e, el));
    overlay.appendChild(rh);

    // quick toolbar above the box — mirror flips PLUS one-tap toggles for the animated flip
    // and the motion path, so the common animations can be turned on right on the canvas
    // without opening the properties panel. Every button shares the same flip-tool look.
    const flipBar = h('div', { class: 'flipbar', style: { left: `${left}px`, top: `${top - 38}px` } });
    const mkTool = (label, title, active, onClick) => {
      const btn = h('button', { class: 'flip-tool' + (active ? ' active' : ''), title }, label);
      // keep the click from starting a move/deselect on the stage underneath
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      return btn;
    };
    const nowT = +(+app.player.time).toFixed(2); // start animations from the parked playhead second
    flipBar.appendChild(mkTool(icon('flip-h', 16), t('tooltipFlipH'), el.flipX, () => app.updateSelected({ flipX: !el.flipX }, { rebuild: true })));
    flipBar.appendChild(mkTool(icon('flip-v', 16), t('tooltipFlipV'), el.flipY, () => app.updateSelected({ flipY: !el.flipY }, { rebuild: true })));
    // animated flip (قلب متحرك) toggle
    flipBar.appendChild(mkTool(icon('rotate', 16), t('tooltipFlipOnShape'), !!(el.spin && el.spin.on), () => {
      const sp = el.spin || { axis: 'x', count: 2 };
      app.updateSelected({ spin: { ...sp, on: !(sp && sp.on), start: nowT, end: +(nowT + 2).toFixed(2) } }, { rebuild: true });
    }));
    // motion path (تحريك مسار) toggle
    flipBar.appendChild(mkTool(icon('move', 16), t('tooltipMotionPath'), !!(el.motion && el.motion.on), () => {
      const mo = el.motion || { ease: 'smooth', points: [] };
      const points = (mo.points && mo.points.length) ? mo.points
        : [{ x: Math.round(el.x + 220), y: Math.round(el.y), start: nowT, end: +(nowT + 2).toFixed(2) }];
      app.updateSelected({ motion: { on: !(mo && mo.on), ease: mo.ease || 'smooth', points } }, { rebuild: true });
    }));

    // Zoom toggle button (تفعيل/تعطيل زوم العنصر)
    const hasZoom = el.zoomOnDraw === 'always' || (el.zoomOnDraw === 'default' && app.project.autoZoom);
    flipBar.appendChild(mkTool(
      icon('search', 16),
      t('tooltipZoomToggle'),
      hasZoom,
      () => {
        const nextZoom = hasZoom ? 'never' : 'always';
        app.updateSelected({ zoomOnDraw: nextZoom }, { rebuild: true });
      }
    ));

    // Speed multiplier cycle button (تعديل سرعة رسم العنصر بالدوران)
    const speeds = [0.5, 0.75, 1.0, 1.5, 2.0];
    const currentSpeed = el.speedMultiplier || 1.0;
    const speedIndex = speeds.indexOf(currentSpeed);
    const nextSpeed = speeds[(speedIndex + 1) % speeds.length];
    const speedLabel = h('span', { style: { display: 'flex', alignItems: 'center', gap: '3px', padding: '0 2px' } },
      icon('clock', 13),
      h('span', { style: { fontSize: '10px', fontWeight: 'bold' } }, `${currentSpeed}x`)
    );
    const speedBtn = mkTool(
      speedLabel,
      t('tooltipSpeedMultiplier'),
      currentSpeed !== 1.0,
      () => {
        app.updateSelected({ speedMultiplier: nextSpeed }, { rebuild: true });
      }
    );
    speedBtn.style.width = '52px';
    flipBar.appendChild(speedBtn);

    overlay.appendChild(flipBar);

    // Motion path: a dashed line from the draw spot through every waypoint, with numbered
    // draggable dots so the path can be shaped directly on the board.
    if (el.motion && el.motion.on && el.motion.points.length) {
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('style', 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none');
      
      const transformPt = (p) => {
        const tx = (p.x - cam.cx) * cam.scale + app.project.width / 2;
        const ty = (p.y - cam.cy) * cam.scale + app.project.height / 2;
        return { x: tx * s, y: ty * s };
      };

      const pts = [{ x: el.x, y: el.y }, ...el.motion.points].map(transformPt);
      const poly = document.createElementNS(NS, 'polyline');
      poly.setAttribute('points', pts.map((p) => `${p.x},${p.y}`).join(' '));
      poly.setAttribute('style', 'fill:none;stroke:var(--accent-2);stroke-width:2;stroke-dasharray:6 5;opacity:.85');
      svg.appendChild(poly);
      const start = document.createElementNS(NS, 'circle');
      const startTransformed = transformPt({ x: el.x, y: el.y });
      start.setAttribute('cx', startTransformed.x); start.setAttribute('cy', startTransformed.y); start.setAttribute('r', '4');
      start.setAttribute('style', 'fill:var(--accent-2)');
      svg.appendChild(start);
      overlay.appendChild(svg);

      el.motion.points.forEach((pt, i) => {
        const ptTransformed = transformPt(pt);
        const dot = h('div', { class: 'motion-dot', title: t('destinationDrag', { i: i + 1 }),
          style: { left: `${ptTransformed.x}px`, top: `${ptTransformed.y}px` } }, String(i + 1));
        dot.addEventListener('pointerdown', (e) => startMovePoint(e, el, i));
        overlay.appendChild(dot);
      });
    }
  }

  function startMovePoint(e, el, i) {
    e.stopPropagation();
    const move = (ev) => {
      const p = toCanvas(ev.clientX, ev.clientY);
      el.motion.points[i].x = Math.round(p.x);
      el.motion.points[i].y = Math.round(p.y);
      app.player.draw();
      renderOverlay();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      app.refreshProperties();
      app.scheduleAutosave();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }

  app._overlay = renderOverlay;
  renderOverlay();

  if (document.fonts) {
    document.fonts.addEventListener('loadingdone', () => {
      app.player.draw();
      renderOverlay();
    });
  }

  window.addEventListener('penolune-bg-loaded', () => {
    app.player.draw();
    renderOverlay();
  });
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
