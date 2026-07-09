import { clamp } from './util.js';
import { tipAt, measurePaths, disposeMeasure } from './paths.js';
import { resolveHand, DEFAULT_HAND } from '../data/hand.js';
import { isTextReady, buildTextPaths, getOtf, getUpm } from './textPaths.js';
import { sampleTransform, ease } from './anim.js';

// Renders a scene to a 2D canvas context at an arbitrary time. Pure function of state,
// so it's used for both live preview and frame-by-frame export.
export class Renderer {
  constructor() {
    this.showHand = true;
    this.handScale = 0.62;
    this.setHandConfig(DEFAULT_HAND);
  }

  setHandConfig(hand) {
    const r = resolveHand(hand);
    this.hand = r.img;
    this.handTipFx = r.tipFx;
    this.handTipFy = r.tipFy;
    this.handAspect = r.aspect;
    this.handRot = (hand && hand.rot != null) ? hand.rot : (r.rot || 0);
  }

  fontOf(el) {
    // Always include an Arabic-capable fallback stack so Arabic glyphs shape correctly.
    const style = el.italic ? 'italic ' : '';
    return `${style}${el.fontWeight} ${el.fontSize}px "${el.fontFamily}", "Segoe UI", Tahoma, "Noto Sans Arabic", sans-serif`;
  }

  // Pen/letter thickness for handwriting (px in glyph space). Heavier weight or a larger
  // thickness slider dilates each letter, so the writing reads bolder or finer.
  penWidthOf(el) {
    const frac = el.fontWeight >= 900 ? 0.040 : el.fontWeight >= 700 ? 0.024 : 0.012;
    const thick = Math.max(0.15, (el.strokeWidth ?? 4) / 4);
    return Math.max(0.5, el.fontSize * frac * thick);
  }

  // measure a text element using REAL font metrics so ascenders/descenders (e.g. the
  // dots above/below Arabic letters) are never clipped. Sets el.vb and returns metrics.
  measureText(ctx, el) {
    ctx.save();
    ctx.font = this.fontOf(el);
    ctx.textBaseline = 'alphabetic';
    try { ctx.letterSpacing = `${el.letterSpacing || 0}px`; } catch {}
    const lines = (el.text || '').split('\n');
    const rtl = isRTL(el.text);
    let textW = 0;
    for (const ln of lines) {
      const m = ctx.measureText(ln || ' ');
      textW = Math.max(textW, m.width);
    }
    ctx.restore();

    let asc, desc, lineH;
    const otf = getOtf();
    const upm = getUpm();
    if (isTextReady() && otf) {
      asc = (otf.ascender / upm) * el.fontSize;
      desc = Math.abs(otf.descender / upm) * el.fontSize;
      lineH = (asc + desc + el.fontSize * 0.18) * (el.lineHeight || 1);
    } else {
      asc = el.fontSize * 0.85;
      desc = el.fontSize * 0.35;
      lineH = (asc + desc) * 1.08 * (el.lineHeight || 1);
    }

    const padX = el.fontSize * 0.22;  // room for glyph side-bearings
    const padY = el.fontSize * 0.28;  // room for dots above/below
    const textWc = Math.max(10, textW);
    const w = textWc + padX * 2;
    const h = lines.length * lineH + padY * 2;
    el.vb = [w, h];
    return { lines, lineH, asc, rtl, textW: textWc, padX, padY, w, h };
  }

  // Map a point from the element's local art space to canvas/screen space.
  _toScreen(ctx, px, py) {
    const m = ctx.getTransform();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }

  // Motion-graphics enter/exit for one element at scene-time `t`, given its schedule entry `s`.
  // Returns a transform delta { dx, dy, scaleMul, alpha } that the draw loop folds onto the
  // element: the enter plays over `enterTime` from s.start; the exit plays over `exitTime` after
  // s.liveEnd (the element's on-screen span). Presets are resolved here so the timeline stays the
  // single source of truth for WHEN each element lives — the preset only decides HOW it appears.
  _motionTransform(el, s, t) {
    const D = 320; // slide travel distance (canvas px)
    let dx = 0, dy = 0, scaleMul = 1, alpha = 1;

    // ENTER (from the element's start), shaped by the element's chosen easing curve.
    const et = Math.max(0.0001, el.enterTime || 0.5);
    const e = clamp((t - s.start) / et);
    const eo = ease(el.enterEase || 'easeOut', e);
    switch (el.enter) {
      case 'none': break;
      case 'slide-left':  dx = (1 - eo) * D;  alpha = e; break; // travels left into place
      case 'slide-right': dx = -(1 - eo) * D; alpha = e; break;
      case 'slide-up':    dy = (1 - eo) * D;  alpha = e; break;
      case 'slide-down':  dy = -(1 - eo) * D; alpha = e; break;
      case 'pop':  scaleMul = ease('back', e); alpha = clamp(e * 2); break; // dedicated bounce preset
      case 'zoom': scaleMul = eo;              alpha = e; break;             // scale-in with chosen easing
      case 'fade':
      default: alpha = e; break;
    }

    // EXIT (after the element's live span ends)
    if (el.exit && el.exit !== 'none' && t > s.liveEnd) {
      const xt = Math.max(0.0001, el.exitTime || 0.5);
      const x = clamp((t - s.liveEnd) / xt);
      const xi = ease(el.exitEase || 'easeIn', x);
      switch (el.exit) {
        case 'slide-left':  dx += -xi * D; alpha *= (1 - x); break;
        case 'slide-right': dx +=  xi * D; alpha *= (1 - x); break;
        case 'slide-up':    dy += -xi * D; alpha *= (1 - x); break;
        case 'slide-down':  dy +=  xi * D; alpha *= (1 - x); break;
        case 'pop':  scaleMul *= (1 - x); alpha *= (1 - x); break;
        case 'fade':
        default: alpha *= (1 - x); break;
      }
    }
    return { dx, dy, scaleMul, alpha };
  }

  // Apply element transform so subsequent drawing happens in viewBox coords (0..vbW,0..vbH).
  // `_rscale`/`_rrot` are per-frame motion-graphics overrides (null in whiteboard mode → the
  // element's static scale/rotation are used, so behavior is unchanged there).
  _applyTransform(ctx, el) {
    const scale = el._rscale ?? el.scale;
    const rot = el._rrot ?? el.rotation;
    ctx.translate(el._mx ?? el.x, el._my ?? el.y);
    ctx.rotate((rot * Math.PI) / 180);
    const fsx = el._fsx ?? 1, fsy = el._fsy ?? 1; // animated in-place flip factors
    ctx.scale(scale * (el.flipX ? -1 : 1) * fsx, scale * (el.flipY ? -1 : 1) * fsy);
    ctx.translate(-el.vb[0] / 2, -el.vb[1] / 2);
  }

  // Camera keyframes for a scene. Rebuilding them every frame (filter + bounds + posAt + sort) is
  // wasteful during export/playback, where the scene is static across thousands of frames. We cache
  // the result keyed by a COMPLETE signature of every input the keyframes depend on, so ANY edit —
  // dragging/scaling/rotating an element, changing its timing or zoom flag, toggling project
  // autoZoom, switching scene, or resizing the project — changes the signature and rebuilds at once.
  // The camera can therefore never go stale while editing (verified against the un-cached output).
  getSceneCameraKeyframes(scene, sched) {
    const sig = this._cameraKeyframeSignature(scene, sched);
    const cache = this._camKfCache;
    if (cache && cache.sig === sig) return cache.kfs;
    const kfs = this._buildSceneCameraKeyframes(scene, sched);
    this._camKfCache = { sig, kfs };
    return kfs;
  }

  // A cheap, complete fingerprint of everything _buildSceneCameraKeyframes reads. Mirrors its zoom
  // filter exactly and folds in each zoom element's box, timing and motion path, plus the project
  // framing/autoZoom, scene identity and scene duration. Any change here => a new signature.
  _cameraKeyframeSignature(scene, sched) {
    const W = this.project?.width || 1920;
    const H = this.project?.height || 1080;
    const az = this.project?.autoZoom ? 1 : 0;
    let sig = `${W}x${H}|${az}|${scene?.id || ''}|${(sched.duration || 0).toFixed(4)}`;
    for (const el of (scene?.elements || [])) {
      const s = sched.map.get(el.id);
      if (!s) continue;
      const isAlways = el.zoomOnDraw === 'always';
      const isProj = el.zoomOnDraw === 'default' || el.zoomOnDraw === undefined;
      if (!(isAlways || (isProj && this.project?.autoZoom))) continue; // same filter as the builder
      const b = el.bounds();
      const mo = (el.motion && el.motion.on)
        ? (el.motion.points || []).map((p) => `${p.x},${p.y},${p.start},${p.end}`).join('~')
        : '';
      sig += `#${el.id},${el.zoomOnDraw || ''},${(s.drawStart ?? s.start).toFixed(3)},${s.drawEnd.toFixed(3)},`
           + `${b.x.toFixed(2)},${b.y.toFixed(2)},${b.w.toFixed(2)},${b.h.toFixed(2)},${el.x.toFixed(2)},${el.y.toFixed(2)},${mo}`;
    }
    return sig;
  }

  _buildSceneCameraKeyframes(scene, sched) {
    const W = this.project?.width || 1920;
    const H = this.project?.height || 1080;
    const defaultCX = W / 2;
    const defaultCY = H / 2;
    const defaultScale = 1.0;

    const zoomElements = (scene?.elements || []).filter(el => {
      const s = sched.map.get(el.id);
      if (!s) return false;
      const isAlways = el.zoomOnDraw === 'always';
      const isNever = el.zoomOnDraw === 'never';
      const isProj = el.zoomOnDraw === 'default' || el.zoomOnDraw === undefined;
      return isAlways || (isProj && this.project?.autoZoom);
    });

    if (zoomElements.length === 0) {
      return [];
    }

    const keyframes = [];
    const transit = 0.5; // transition duration in seconds
    const firstZoomTransit = 0.8; // smoother transition for the first zoom

    for (let i = 0; i < zoomElements.length; i++) {
      const el = zoomElements[i];
      const s = sched.map.get(el.id);

      // Determine target zoom scale and center (cap zoom at a mild level to keep whiteboard context)
      let targetScale = 1.25;
      const bbox = el.bounds();
      if (bbox && bbox.w > 0 && bbox.h > 0) {
        const sX = (W * 0.6) / bbox.w;
        const sY = (H * 0.6) / bbox.h;
        // Limit zoom from 1.0 (no zoom for large elements) to 1.3 (gentle zoom for small elements)
        targetScale = Math.max(1.0, Math.min(1.3, Math.min(sX, sY)));
      }

      const drawStart = s.drawStart ?? s.start;
      const posStart = el.posAt ? el.posAt(drawStart) : { x: el.x, y: el.y };
      const posEnd = el.posAt ? el.posAt(s.drawEnd) : { x: el.x, y: el.y };
      const startCX = posStart.x;
      const startCY = posStart.y;
      const endCX = posEnd.x;
      const endCY = posEnd.y;

      const prevKf = keyframes[keyframes.length - 1];

      if (!prevKf) {
        // First zoom keyframe.
        keyframes.push({ time: 0, scale: defaultScale, cx: defaultCX, cy: defaultCY });
        if (s.start > 0) {
          keyframes.push({ time: s.start, scale: defaultScale, cx: defaultCX, cy: defaultCY });
        }
        // Camera zooms in from s.start to drawStart (which is s.start + 0.2)
        keyframes.push({ time: drawStart, scale: targetScale, cx: startCX, cy: startCY });
      } else {
        // Transition from previous zoom element.
        if (s.start - prevKf.time >= transit) {
          // Return to default in between
          keyframes.push({ time: prevKf.time + transit, scale: defaultScale, cx: defaultCX, cy: defaultCY });
          // Zoom in starts transit seconds before s.start
          keyframes.push({ time: s.start - transit, scale: defaultScale, cx: defaultCX, cy: defaultCY });
          keyframes.push({ time: s.start, scale: targetScale, cx: startCX, cy: startCY });
        } else {
          // Direct transition. Nothing to add in between.
          keyframes.push({ time: s.start, scale: targetScale, cx: startCX, cy: startCY });
        }
      }

      // Add zoom end keyframe
      keyframes.push({ time: s.drawEnd, scale: targetScale, cx: endCX, cy: endCY });
    }

    // Zoom back out to a slightly wider "summary" view (0.90 scale) that reveals the whole
    // scene, timed to FINISH exactly at the scene's end. The exporter/player then hold this
    // fully zoomed-out frame while any remaining narration plays. Anchoring the END of the
    // zoom-out to `duration` (instead of a fixed `lastKf.time + transit`, which could fall
    // past the scene's end) guarantees the zoom-out always completes fully, even when the
    // last element's pause is short.
    const lastKf = keyframes[keyframes.length - 1];
    if (lastKf) {
      const summaryScale = 0.90;
      const duration = sched.duration;
      const outStart = Math.max(lastKf.time, duration - transit);
      if (outStart > lastKf.time + 0.0001) {
        // hold the zoomed-in view until the closing zoom-out begins
        keyframes.push({ time: outStart, scale: lastKf.scale, cx: lastKf.cx, cy: lastKf.cy });
      }
      keyframes.push({ time: Math.max(outStart + 0.0001, duration), scale: summaryScale, cx: defaultCX, cy: defaultCY });
    }

    keyframes.sort((a, b) => a.time - b.time);
    return keyframes;
  }

  getCameraTransform(scene, t, sched) {
    const W = this.project?.width || 1920;
    const H = this.project?.height || 1080;
    const defaultCX = W / 2;
    const defaultCY = H / 2;
    const defaultScale = 1.0;

    const kfs = this.getSceneCameraKeyframes(scene, sched);
    if (kfs.length === 0) {
      return { scale: defaultScale, cx: defaultCX, cy: defaultCY };
    }

    if (t <= kfs[0].time) {
      return { scale: kfs[0].scale, cx: kfs[0].cx, cy: kfs[0].cy };
    }
    if (t >= kfs[kfs.length - 1].time) {
      const last = kfs[kfs.length - 1];
      return { scale: last.scale, cx: last.cx, cy: last.cy };
    }

    for (let i = 0; i < kfs.length - 1; i++) {
      const kf1 = kfs[i];
      const kf2 = kfs[i+1];
      if (t >= kf1.time && t <= kf2.time) {
        const dt = kf2.time - kf1.time;
        const frac = dt > 0.0001 ? (t - kf1.time) / dt : 1.0;
        const easeFrac = frac < 0.5 ? 4 * frac * frac * frac : 1 - Math.pow(-2 * frac + 2, 3) / 2;
        return {
          scale: kf1.scale + (kf2.scale - kf1.scale) * easeFrac,
          cx: kf1.cx + (kf2.cx - kf1.cx) * easeFrac,
          cy: kf1.cy + (kf2.cy - kf1.cy) * easeFrac,
        };
      }
    }

    return { scale: defaultScale, cx: defaultCX, cy: defaultCY };
  }

  // Draw the whole scene at time t. Returns the screen-space hand tip (or null).
  renderFrame(ctx, scene, t, sched, opts = {}) {
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Explicitly clear the entire canvas before drawing to prevent ghost/shadow artifacts
    // from prior frames bleeding through during camera zoom and pan transitions.
    ctx.clearRect(0, 0, W, H);

    const isContiguous = this._lastHandTime != null && Math.abs(t - this._lastHandTime) < 0.15;
    this._lastHandTime = t;

    // 1. Determine camera translation and scale (zoom). The zoom-in-on-each-element camera is a
    // whiteboard behavior; motion-graphics projects keep a static full-board framing.
    const isZoomActive = !!opts.playing && this.project?.kind !== 'animation';
    const cam = isZoomActive
      ? this.getCameraTransform(scene, t, sched)
      : { scale: 1.0, cx: W / 2, cy: H / 2 };

    // 2. Draw the background (scaled around the center of the canvas, without panning translation)
    // This scales the texture/grains perfectly with the zoom, but prevents white borders at the edges during pans.
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-W / 2, -H / 2);
    this._drawSceneBackground(ctx, scene, W, H);
    ctx.restore();

    // 3. Set camera translation and scale (zoom) for subsequent element drawings
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.cx, -cam.cy);

    let handPoint = null;
    let firstZoomElementId = null;
    let handScaleMultiplier = 1.0;

    const zoomElements = (scene?.elements || []).filter(el => {
      const s = sched.map.get(el.id);
      if (!s) return false;
      const isAlways = el.zoomOnDraw === 'always';
      const isNever = el.zoomOnDraw === 'never';
      const isProj = el.zoomOnDraw === 'default' || el.zoomOnDraw === undefined;
      return isAlways || (isProj && this.project?.autoZoom);
    });
    if (zoomElements.length > 0) {
      firstZoomElementId = zoomElements[0].id;
    }

    // A project's kind decides the studio: an 'animation' project renders every scene in motion
    // mode; a 'whiteboard' project draws with the pen. (scene.renderMode can still override a
    // single scene, but the project kind is the primary switch that separates the two sections.)
    const motionMode = this.project?.kind === 'animation' || scene.renderMode === 'motion';
    for (let idx = 0; idx < scene.elements.length; idx++) {
      const el = scene.elements[idx];
      const s = sched.map.get(el.id);
      if (!s || t < s.start) continue;

      // progress of the draw-in animation. In motion mode there is no pen reveal — the element
      // is fully rendered (p=1) and instead animated via its enter/exit transform below.
      const drawStart = s.drawStart ?? s.start;
      const elementDrawTime = (el.drawTime || 0) / (el.speedMultiplier || 1.0);
      const p = motionMode ? 1 : clamp((t - drawStart) / Math.max(0.0001, elementDrawTime));
      // animated position: the element can travel along its motion path (absolute scene time)
      const mpos = el.posAt ? el.posAt(t) : null;
      el._mx = mpos ? mpos.x : el.x;
      el._my = mpos ? mpos.y : el.y;
      // in-place flip (left↔right / up↔down) factors at this scene time
      const spin = el.spinAt ? el.spinAt(t) : null;
      el._fsx = spin ? spin.sx : 1;
      el._fsy = spin ? spin.sy : 1;
      // Motion-graphics keyframe tracks (null in whiteboard mode). When present they OVERRIDE the
      // element's transform for this frame: position/scale/rotation via runtime fields, and
      // opacity folded into the alpha multiplier below. Reset each frame so nothing goes stale.
      el._rscale = null;
      el._rrot = null;
      let animAlpha = 1;
      const anim = sampleTransform(el, t);
      if (anim) {
        if (anim.x != null) el._mx = anim.x;
        if (anim.y != null) el._my = anim.y;
        if (anim.scale != null) el._rscale = anim.scale;
        if (anim.rotation != null) el._rrot = anim.rotation;
        if (anim.opacity != null) animAlpha = clamp(anim.opacity);
      }
      let exitAlpha = animAlpha;
      if (motionMode) {
        // Motion graphics: enter animation from the element's start, exit animation after its
        // live span — applied as a position offset, a scale multiplier and an alpha factor.
        const mt = this._motionTransform(el, s, t);
        el._mx += mt.dx;
        el._my += mt.dy;
        el._rscale = (el._rscale ?? el.scale) * mt.scaleMul;
        exitAlpha *= mt.alpha;
      } else if (el.exit === 'fade' && t > s.liveEnd) {
        // Whiteboard exit fade — begins only after the element finished its pause and journey.
        exitAlpha *= 1 - clamp((t - s.liveEnd) / Math.max(0.0001, el.exitTime));
      }
      if (exitAlpha <= 0) continue;

      const tip = this._drawElement(ctx, el, p, exitAlpha);
      // Hand sits on the element currently being focused/drawn (whiteboard mode only).
      const isDrawingOrFocusing = !motionMode && (t >= s.start && t < s.drawEnd);
      if (this.showHand && isDrawingOrFocusing && tip) {
        if (el.id === firstZoomElementId && t >= s.start && t < s.start + 0.2) {
          const totalTransit = 0.2;
          const frac = (t - s.start) / totalTransit;
          const scaleEase = frac < 0.5 ? 4 * frac * frac * frac : 1 - Math.pow(-2 * frac + 2, 3) / 2;
          handScaleMultiplier = 0.6 + 0.4 * scaleEase; // interpolate hand scale smoothly

          if (t < s.start + 0.15) {
            const glideFrac = (t - s.start) / 0.15;
            const glideEase = 1 - Math.pow(1 - glideFrac, 3); // cubic ease-out for natural deceleration
            const offX = W * 0.95;
            const offY = H * 1.25;
            handPoint = {
              x: offX + (tip.x - offX) * glideEase,
              y: offY + (tip.y - offY) * glideEase
            };
          } else {
            handPoint = tip;
          }
        } else if (idx > 0 && t >= s.start && t < s.start + 0.25 && isContiguous && this._lastHandPoint) {
          // Subsequent elements: glide transition from last position to new start point
          const glideFrac = (t - s.start) / 0.25;
          const glideEase = glideFrac < 0.5 ? 2 * glideFrac * glideFrac : 1 - Math.pow(-2 * glideFrac + 2, 2) / 2;
          const startPt = this._lastHandPoint;
          handPoint = {
            x: startPt.x + (tip.x - startPt.x) * glideEase,
            y: startPt.y + (tip.y - startPt.y) * glideEase
          };
        } else {
          handPoint = tip;
        }
      }
    }

    if (handPoint && this.showHand && !opts.noHand) this._drawHand(ctx, handPoint, H, t, handScaleMultiplier);
    this._lastHandPoint = handPoint ? { x: handPoint.x, y: handPoint.y } : null;
    return handPoint;
  }

  // A reusable offscreen canvas of the given size (one per slot, recreated only when the size
  // changes). Used to render two scenes independently for a cross-scene transition.
  _offscreen(slot, W, H) {
    const key = `_off${slot}`;
    let c = this[key];
    if (!c || c.width !== W || c.height !== H) {
      c = this[key] = document.createElement('canvas');
      c.width = W; c.height = H;
      this[`${key}ctx`] = c.getContext('2d');
    }
    return { canvas: c, ctx: this[`${key}ctx`] };
  }

  // Render a scene, applying its INCOMING transition from the previous scene over its opening
  // `transition.duration` seconds. This is purely visual: the scene's clock, schedule and audio
  // are untouched, so the two exporters and the live player stay perfectly in sync. Outside the
  // transition window (or with no previous scene / a hard cut) it's exactly renderFrame().
  renderComposited(ctx, scene, t, sched, opts, prevScene, prevSched) {
    const tr = scene && scene.transition;
    const type = tr && tr.type;
    const dur = (type && type !== 'none' && prevScene)
      ? Math.min(Math.max(0.05, tr.duration || 0.5), sched.duration)
      : 0;
    if (!dur || t >= dur) { this.renderFrame(ctx, scene, t, sched, opts); return; }

    const W = ctx.canvas.width, H = ctx.canvas.height;
    const prog = clamp(t / dur, 0, 1); // 0 at the cut → 1 when fully arrived
    const prev = this._offscreen('A', W, H);
    const cur = this._offscreen('B', W, H);
    // Render the outgoing scene's FINAL frame (frozen) and the incoming scene at its live time.
    // Preserve hand-continuity state so painting the prev frame doesn't perturb the main scene.
    const savedHandTime = this._lastHandTime;
    this.renderFrame(prev.ctx, prevScene, prevSched.duration, prevSched, opts);
    this.renderFrame(cur.ctx, scene, t, sched, opts);
    this._lastHandTime = savedHandTime;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (type === 'slide') {
      // New scene slides in from the right, pushing the old one out to the left.
      ctx.drawImage(prev.canvas, -Math.round(prog * W), 0);
      ctx.drawImage(cur.canvas, Math.round((1 - prog) * W), 0);
    } else if (type === 'wipe') {
      // New scene is revealed left-to-right over the old one.
      ctx.drawImage(prev.canvas, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, Math.round(prog * W), H);
      ctx.clip();
      ctx.drawImage(cur.canvas, 0, 0);
      ctx.restore();
    } else {
      // fade (default): cross-dissolve the old frame into the new one.
      ctx.globalAlpha = 1;
      ctx.drawImage(prev.canvas, 0, 0);
      ctx.globalAlpha = prog;
      ctx.drawImage(cur.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }
  }

  _drawElement(ctx, el, p, exitAlpha) {
    if (el.type === 'image') return this._drawImage(ctx, el, p, exitAlpha);
    if (el.type === 'text') return this._drawText(ctx, el, p, exitAlpha);
    return this._drawStrokes(ctx, el, p, exitAlpha); // svg | shape
  }

  // ---- SVG / shape: outline first, then colour — two separate passes ----
  _drawStrokes(ctx, el, p, exitAlpha) {
    const measure = el.measure();
    if (!measure || !measure.subs.length) return null;
    const styled = el.styled();
    const resolved = measure.subs.map((sub, i) => el.resolveStyle(styled[i] || {}));

    if (el.anim === 'fade') {
      ctx.save();
      this._applyTransform(ctx, el);
      ctx.globalAlpha = el.opacity * exitAlpha * p;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      measure.subs.forEach((sub, i) => {
        const style = resolved[i];
        if (style.fill) {
          ctx.fillStyle = style.fill;
          ctx.fill(sub.path2d);
        }
        if (style.stroke && style.w) {
          ctx.strokeStyle = style.stroke;
          ctx.lineWidth = style.w;
          ctx.stroke(sub.path2d);
        }
      });
      ctx.restore();
      return null;
    }

    if (el.anim === 'pop') {
      ctx.save();
      this._applyTransform(ctx, el);
      const sc = 0.6 + 0.4 * p;
      ctx.globalAlpha = el.opacity * exitAlpha * p;
      const w = el.vb[0];
      const h = el.vb[1];
      ctx.translate(w / 2, h / 2);
      ctx.scale(sc, sc);
      ctx.translate(-w / 2, -h / 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      measure.subs.forEach((sub, i) => {
        const style = resolved[i];
        if (style.fill) {
          ctx.fillStyle = style.fill;
          ctx.fill(sub.path2d);
        }
        if (style.stroke && style.w) {
          ctx.strokeStyle = style.stroke;
          ctx.lineWidth = style.w;
          ctx.stroke(sub.path2d);
        }
      });
      ctx.restore();
      return null;
    }

    if (el.anim === 'wipe') {
      const w = el.vb[0];
      const h = el.vb[1];
      ctx.save();
      this._applyTransform(ctx, el);
      ctx.globalAlpha = el.opacity * exitAlpha;
      const edgeX = w * p;
      ctx.beginPath();
      ctx.rect(0, 0, edgeX, h);
      ctx.clip();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      measure.subs.forEach((sub, i) => {
        const style = resolved[i];
        if (style.fill) {
          ctx.fillStyle = style.fill;
          ctx.fill(sub.path2d);
        }
        if (style.stroke && style.w) {
          ctx.strokeStyle = style.stroke;
          ctx.lineWidth = style.w;
          ctx.stroke(sub.path2d);
        }
      });
      const screen = this._toScreen(ctx, edgeX, h / 2);
      ctx.restore();
      return screen;
    }

    const showStroke = el.anim !== 'draw-fill-only';
    const showFill = el.anim !== 'draw-stroke-only';

    const anyFill = showFill && resolved.some((s) => s.fill && s.fill !== 'none');
    const anyStroke = showStroke && resolved.some((s) => s.stroke && s.stroke !== 'none' && s.w > 0);
    const SF = (anyFill && anyStroke) ? 0.5 : (anyStroke ? 1.0 : 0.0);
    const pStroke = SF > 0 ? clamp(p / SF) : 0;
    const pFill = SF < 1 ? (SF > 0 ? clamp((p - SF) / (1 - SF)) : p) : 0;
    const inFillStage = SF < 1 && p >= SF;

    ctx.save();
    this._applyTransform(ctx, el);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokeLen = pStroke * measure.total;
    const fillLen = pFill * measure.total;
    let fillTip = null;
    let acc = 0;
    measure.subs.forEach((sub, i) => {
      const style = resolved[i];
      const subStart = acc;
      acc += sub.len;

      // --- colour pass (only once tracing is done, or if only filling) ---
      if (showFill && style.fill) {
        const fLocal = clamp(fillLen - subStart, 0, sub.len);
        if (fLocal > 0) {
          ctx.globalAlpha = el.opacity * exitAlpha;
          ctx.fillStyle = style.fill;
          if (fLocal >= sub.len - 0.01) ctx.fill(sub.path2d);
          else {
            this._wipeFill(ctx, sub, fLocal / sub.len);
            fillTip = this._fillEdge(sub, fLocal / sub.len);
          }
        }
      }

      // --- outline pass ---
      if (showStroke && style.stroke) {
        const sLocal = clamp(strokeLen - subStart, 0, sub.len);
        if (sLocal > 0) {
          ctx.globalAlpha = el.opacity * exitAlpha;
          ctx.strokeStyle = style.stroke;
          ctx.lineWidth = style.w;
          if (sLocal >= sub.len - 0.01) { ctx.setLineDash([]); ctx.stroke(sub.path2d); }
          else this._strokeProgress(ctx, sub, sLocal);
        }
      }
    });
    ctx.setLineDash([]);
    ctx.restore();

    let tipLocal;
    if (inFillStage) {
      tipLocal = fillTip || tipAt(measure, 1);
    } else if (showStroke) {
      tipLocal = tipAt(measure, pStroke);
    } else {
      tipLocal = fillTip || tipAt(measure, pFill);
    }

    ctx.save();
    this._applyTransform(ctx, el);
    const screen = this._toScreen(ctx, tipLocal.x, tipLocal.y);
    ctx.restore();
    return screen;
  }

  // Stroke a sub up to `sLocal` units, one contour at a time. Each contour is a single
  // subpath, so its line-dash phase is well-defined — the reveal advances piece-by-piece
  // in the same order getPointAtLength walks, instead of every piece appearing at once.
  _strokeProgress(ctx, sub, sLocal) {
    const contours = (sub.contours && sub.contours.length) ? sub.contours : [{ path2d: sub.path2d, len: sub.len }];
    let acc = 0;
    for (const c of contours) {
      const cLocal = sLocal - acc;
      if (cLocal <= 0) break;
      if (cLocal >= c.len - 0.01) { ctx.setLineDash([]); ctx.stroke(c.path2d); }
      else { ctx.setLineDash([cLocal, c.len + 10]); ctx.lineDashOffset = 0; ctx.stroke(c.path2d); }
      acc += c.len;
    }
  }

  // Geometry of the colouring wipe for a sub at fill-progress (0..1). The leading edge is
  // TILTED (like a marker held at an angle) instead of a perfectly straight scan line — the
  // single change that makes the colour look hand-applied rather than machine-swept. Shared by
  // _wipeFill (the clip polygon) and _fillEdge (the hand-tip point) so they can never diverge.
  _wipeGeom(sub, progress) {
    const bb = sub.bbox;
    const w = bb.maxx - bb.minx, hgt = bb.maxy - bb.miny;
    const horizontal = w >= hgt;
    const tilt = Math.min(w, hgt) * 0.28;           // slant of the colouring edge
    const main = horizontal ? w : hgt;
    const total = main + 2 + tilt;                  // must overshoot so the slanted edge clears
    const adv = total * progress;                   // leading corner's advancement
    const fromMin = horizontal
      ? (sub.start.x - bb.minx) <= (bb.maxx - sub.start.x)
      : (sub.start.y - bb.miny) <= (bb.maxy - sub.start.y);
    return { bb, w, hgt, horizontal, tilt, adv, fromMin };
  }

  // The local-space point of the wipe's leading edge for a sub at fill-progress (0..1) — so
  // the hand can sit exactly on the colour front during the colouring stage. Mirrors _wipeFill.
  _fillEdge(sub, progress) {
    const { bb, w, hgt, horizontal, tilt, adv, fromMin } = this._wipeGeom(sub, progress);
    const cx = (bb.minx + bb.maxx) / 2, cy = (bb.miny + bb.maxy) / 2;
    if (Math.max(w, hgt) < 0.5) return { x: cx, y: cy };
    if (horizontal) {
      const mid = clamp(fromMin ? bb.minx - 1 + adv - tilt / 2 : bb.maxx + 1 - adv + tilt / 2, bb.minx, bb.maxx);
      return { x: mid, y: cy };
    }
    const mid = clamp(fromMin ? bb.miny - 1 + adv - tilt / 2 : bb.maxy + 1 - adv + tilt / 2, bb.miny, bb.maxy);
    return { x: cx, y: mid };
  }

  // Reveal a path's fill as a wipe that grows with the pen (proportional to how much of
  // the outline has been traced), sweeping along the path's longest axis from the side the
  // trace starts on, with a tilted marker-like leading edge (see _wipeGeom). The clip
  // guarantees the colour never extends past the pen's progress.
  _wipeFill(ctx, sub, progress) {
    const { bb, w, hgt, horizontal, tilt, adv, fromMin } = this._wipeGeom(sub, progress);
    if (Math.max(w, hgt) < 0.5) { if (progress > 0.5) ctx.fill(sub.path2d); return; } // degenerate
    ctx.save();
    ctx.beginPath();
    if (horizontal) {
      const top = bb.miny - 2, bot = bb.maxy + 2;
      if (fromMin) {
        const x0 = bb.minx - 1;
        // leading corner runs ahead at the top, trailing corner lags by `tilt` at the bottom
        ctx.moveTo(x0, top); ctx.lineTo(x0 + adv, top); ctx.lineTo(x0 + adv - tilt, bot); ctx.lineTo(x0, bot);
      } else {
        const x1 = bb.maxx + 1;
        ctx.moveTo(x1, top); ctx.lineTo(x1 - adv, top); ctx.lineTo(x1 - adv + tilt, bot); ctx.lineTo(x1, bot);
      }
    } else {
      const left = bb.minx - 2, right = bb.maxx + 2;
      if (fromMin) {
        const y0 = bb.miny - 1;
        ctx.moveTo(left, y0); ctx.lineTo(left, y0 + adv); ctx.lineTo(right, y0 + adv - tilt); ctx.lineTo(right, y0);
      } else {
        const y1 = bb.maxy + 1;
        ctx.moveTo(left, y1); ctx.lineTo(left, y1 - adv); ctx.lineTo(right, y1 - adv + tilt); ctx.lineTo(right, y1);
      }
    }
    ctx.closePath();
    ctx.clip();
    ctx.fill(sub.path2d);
    ctx.restore();
  }

  // ---- Image: left-to-right wipe reveal (or fade) ----
  _drawImage(ctx, el, p, exitAlpha) {
    const img = el.image();
    if (!img || !img.complete || !img.naturalWidth) return null;
    const w = el.vb[0];
    const h = el.vb[1];
    ctx.save();
    this._applyTransform(ctx, el);

    let edgeX = w;
    if (el.anim === 'fade') {
      ctx.globalAlpha = el.opacity * exitAlpha * p;
      ctx.drawImage(img, 0, 0, w, h);
    } else if (el.anim === 'pop') {
      const sc = 0.6 + 0.4 * p;
      ctx.globalAlpha = el.opacity * exitAlpha * p;
      ctx.translate(w / 2, h / 2); ctx.scale(sc, sc); ctx.translate(-w / 2, -h / 2);
      ctx.drawImage(img, 0, 0, w, h);
    } else {
      // wipe
      ctx.globalAlpha = el.opacity * exitAlpha;
      edgeX = w * p;
      ctx.beginPath();
      ctx.rect(0, 0, edgeX, h);
      ctx.clip();
      ctx.drawImage(img, 0, 0, w, h);
    }

    const screen = this._toScreen(ctx, el.anim === 'wipe' ? edgeX : w / 2, h / 2);
    ctx.restore();
    return el.anim === 'wipe' ? screen : null;
  }

  // Build & cache the real glyph-outline paths for a text element (handwriting mode).
  _hwText(el) {
    if (!isTextReady()) return null;
    const key = `${el.text}|${el.fontSize}|${el.fontWeight}|${el.italic ? 1 : 0}|${el.underline ? 1 : 0}|${el.letterSpacing || 0}|${el.lineHeight || 1}`;
    if (el._hw && el._hw.key === key) return el._hw.measure ? el._hw : null;
    if (el._hw) disposeMeasure(el._hw.measure);
    const built = buildTextPaths(el.text, el.fontSize, {
      slant: el.italic ? 0.22 : 0,
      letterSpacing: el.letterSpacing || 0,
      lineHeight: el.lineHeight || 1,
      underline: el.underline,
    });
    if (!built || !built.paths.length) { el._hw = { key }; return null; }
    el._hw = { key, measure: measurePaths(built.paths.map((p) => p.d)), vb: built.vb };
    el.vb = built.vb; // for selection bounds
    return el._hw;
  }

  // ---- Real handwriting: the pen traces each glyph's actual outline, then it fills in.
  _drawHandwriting(ctx, el, hw, p, exitAlpha) {
    const measure = hw.measure;
    el.vb = hw.vb;
    ctx.save();
    this._applyTransform(ctx, el);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traceW = this.penWidthOf(el);
    const drawnLen = p * measure.total;
    let acc = 0;
    for (const sub of measure.subs) {
      if (drawnLen <= acc) break;
      const local = Math.min(sub.len, drawnLen - acc);
      const gp = local / sub.len;
      // fill each letter in step with the pen (completed glyphs fill fully; the active one
      // wipes in) so ink never appears where the pen hasn't written yet
      ctx.fillStyle = el.color;
      ctx.globalAlpha = el.opacity * exitAlpha;
      if (local >= sub.len - 0.01) ctx.fill(sub.path2d);
      else this._wipeFill(ctx, sub, gp);
      // the pen line
      ctx.globalAlpha = el.opacity * exitAlpha;
      ctx.strokeStyle = el.color;
      ctx.lineWidth = traceW;
      if (local >= sub.len - 0.01) { ctx.setLineDash([]); ctx.stroke(sub.path2d); }
      else this._strokeProgress(ctx, sub, local);
      acc += sub.len;
    }
    ctx.setLineDash([]);
    ctx.restore();

    const tip = tipAt(measure, p);
    ctx.save();
    this._applyTransform(ctx, el);
    const screen = this._toScreen(ctx, tip.x, tip.y);
    ctx.restore();
    return screen;
  }

  // ---- Text: real handwriting when the engine is ready; reveal as fallback. ----
  _drawText(ctx, el, p, exitAlpha) {
    if (el.anim === 'write' && el.fontFamily === 'Cairo') {
      const hw = this._hwText(el);
      if (hw && hw.measure) return this._drawHandwriting(ctx, el, hw, p, exitAlpha);
    }
    const m = this.measureText(ctx, el);
    ctx.save();
    this._applyTransform(ctx, el);
    ctx.font = this.fontOf(el);
    ctx.textBaseline = 'alphabetic';
    try { ctx.letterSpacing = `${el.letterSpacing || 0}px`; } catch {}
    ctx.direction = m.rtl ? 'rtl' : 'ltr';
    ctx.textAlign = m.rtl ? 'right' : 'left';
    ctx.fillStyle = el.color;

    const anchorX = m.rtl ? (m.padX + m.textW) : m.padX;
    const underlineY = (i) => m.padY + m.asc + i * m.lineH + el.fontSize * 0.14;
    const drawUnderline = (i, x0, w) => {
      if (!el.underline) return;
      ctx.save(); ctx.strokeStyle = el.color; ctx.lineWidth = Math.max(1, el.fontSize * 0.06);
      ctx.beginPath(); ctx.moveTo(x0, underlineY(i)); ctx.lineTo(x0 + w, underlineY(i)); ctx.stroke(); ctx.restore();
    };

    // fade in (no writing)
    if (el.anim === 'fade') {
      ctx.globalAlpha = el.opacity * exitAlpha * p;
      m.lines.forEach((ln, i) => {
        ctx.fillText(ln, anchorX, m.padY + m.asc + i * m.lineH);
        const lw = ctx.measureText(ln).width;
        drawUnderline(i, m.rtl ? anchorX - lw : anchorX, lw);
      });
      ctx.restore();
      return null;
    }

    ctx.globalAlpha = el.opacity * exitAlpha;
    const lineChars = m.lines.map((l) => Math.max(1, l.length));
    const totalChars = lineChars.reduce((a, b) => a + b, 0);
    const shown = p * totalChars; // fractional characters revealed across all lines

    let penX = anchorX, penY = m.padY + m.lineH * 0.5;
    let acc = 0;
    for (let i = 0; i < m.lines.length; i++) {
      const ln = m.lines[i];
      const lc = lineChars[i];
      const baseY = m.padY + m.asc + i * m.lineH;
      const lineTop = m.padY + i * m.lineH;
      const local = shown - acc; // characters revealed into this line
      if (local <= 0) { acc += lc; continue; } // line not started yet

      // reveal each letter quickly then pause briefly → clear "letter by letter" rhythm
      const whole = Math.floor(Math.min(lc, local));
      const frac = Math.min(1, (Math.min(lc, local) - whole) * 1.7);
      const revealChars = Math.min(lc, whole + frac);
      const lineW = ctx.measureText(ln).width || 1;
      const revealW = lineW * (revealChars / lc);

      ctx.save();
      if (m.rtl) {
        ctx.beginPath(); ctx.rect(anchorX - revealW - 1, lineTop, revealW + 2, m.lineH + 4); ctx.clip();
        penX = anchorX - revealW;
      } else {
        ctx.beginPath(); ctx.rect(anchorX - 1, lineTop, revealW + 2, m.lineH + 4); ctx.clip();
        penX = anchorX + revealW;
      }
      ctx.fillText(ln, anchorX, baseY);
      drawUnderline(i, m.rtl ? anchorX - lineW : anchorX, lineW);
      ctx.restore();
      penY = lineTop + m.lineH * 0.5;

      acc += lc;
      if (shown < acc) break; // active line found; later lines stay hidden
    }

    const screen = this._toScreen(ctx, penX, penY);
    ctx.restore();
    return screen;
  }

  // ---- The drawing hand (rotated around the pen tip, with a subtle writing wobble) ----
  _drawHand(ctx, pt, canvasH, t = 0, scaleMultiplier = 1.0) {
    if (!this.hand || !this.hand.complete || !this.hand.naturalWidth) return;
    const drawH = canvasH * this.handScale * scaleMultiplier;
    const drawW = drawH * this.handAspect;
    const tx = this.handTipFx * drawW;
    const ty = this.handTipFy * drawH;
    // gentle, smooth "actually writing" motion (oscillation around the fixed pen tip)
    const wob = (Math.sin(t * 12) * 1.3 + Math.sin(t * 7.3) * 0.6) * Math.PI / 180;
    const baseRot = (this.handRot || 0) * Math.PI / 180;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 1;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(baseRot + wob);
    ctx.drawImage(this.hand, -tx, -ty, drawW, drawH);
    ctx.restore();
  }

  _drawSceneBackground(ctx, scene, W, H) {
    this._bgImages = this._bgImages || new Map();
    let type = 'solid';
    const bg = (scene && typeof scene === 'object' ? scene.background : scene) || '#ffffff';
    let val = bg;

    if (bg.includes(':')) {
      const parts = bg.split(':');
      type = parts[0];
      val = parts.slice(1).join(':'); // Preserve DataURLs containing colons
    } else if (['grid', 'dots', 'lined'].includes(bg)) {
      type = bg;
      val = '#ffffff';
    } else if (bg.startsWith('#') || bg.startsWith('rgb') || bg.length > 20) {
      type = 'solid';
      val = bg;
    }

    // Default sizes for patterns if no customized backgroundSize is saved
    let defaultSize = 40;
    if (type === 'grid') defaultSize = 45;
    else if (type === 'dots' || type === 'lined') defaultSize = 32;

    const bgSize = (scene && typeof scene === 'object' ? scene.backgroundSize : defaultSize) ?? defaultSize;

    // Default opacities for patterns if no customized backgroundOpacity is saved
    let defaultOpacity = 0.3;
    if (type === 'grid') defaultOpacity = 0.18;
    else if (type === 'dots') defaultOpacity = 0.35;
    else if (type === 'lined') defaultOpacity = 0.22;

    const bgOpacity = (scene && typeof scene === 'object' ? scene.backgroundOpacity : defaultOpacity) ?? defaultOpacity;

    // Draw background
    ctx.save();
    if (type === 'image') {
      let img = this._bgImages.get(val);
      if (!img) {
        img = new Image();
        img.src = val;
        img.onload = () => {
          window.dispatchEvent(new CustomEvent('penolune-bg-loaded'));
        };
        this._bgImages.set(val, img);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      this._drawPatternImage(ctx, img, W, H);
    } else if (type === 'preset') {
      this._drawPresetBackground(ctx, val, W, H);
    } else {
      // Draw base fill color
      ctx.fillStyle = val;
      ctx.fillRect(0, 0, W, H);

      // Determine pattern line color and margin color based on background darkness
      const isDark = isColorDark(val);
      const patternColor = isDark ? `rgba(255, 255, 255, ${bgOpacity})` : `rgba(148, 163, 184, ${bgOpacity})`;
      const marginColor = isDark ? `rgba(252, 165, 165, ${bgOpacity * 1.5})` : `rgba(239, 68, 68, ${bgOpacity * 1.5})`;

      // Draw pattern overlays
      if (type === 'grid') {
        this._drawPatternGrid(ctx, W, H, bgSize, patternColor);
      } else if (type === 'dots') {
        this._drawPatternDots(ctx, W, H, bgSize, patternColor);
      } else if (type === 'lined') {
        this._drawPatternLined(ctx, W, H, bgSize, patternColor, marginColor);
      }
    }
    ctx.restore();
  }

  _drawPatternImage(ctx, img, W, H) {
    if (!img.complete || !img.naturalWidth) return;
    ctx.save();
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const r = Math.max(W / iw, H / ih);
    const nw = iw * r;
    const nh = ih * r;
    const cx = (W - nw) / 2;
    const cy = (H - nh) / 2;
    ctx.drawImage(img, cx, cy, nw, nh);
    ctx.restore();
  }

  _drawPatternGrid(ctx, W, H, size, strokeStyle) {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < W; x += size) {
      ctx.moveTo(x, 0); ctx.lineTo(x, H);
    }
    for (let y = 0; y < H; y += size) {
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawPatternDots(ctx, W, H, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    for (let x = size / 2; x < W; x += size) {
      for (let y = size / 2; y < H; y += size) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawPatternLined(ctx, W, H, size, lineCol, marginCol) {
    ctx.save();
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = size; y < H; y += size) {
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();
    
    // Notebook margin line
    ctx.strokeStyle = marginCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Use Arabic/RTL margin position if document is RTL
    const isRtl = document.documentElement.dir === 'rtl';
    const marginX = isRtl ? W - 120 : 120;
    ctx.moveTo(marginX, 0); ctx.lineTo(marginX, H);
    ctx.stroke();
    ctx.restore();
  }

  _drawPresetBackground(ctx, name, W, H) {
    ctx.save();
    let col = '#ffffff';

    if (name === 'cream') col = '#fdfbf7';
    else if (name === 'mint') col = '#f2f9f5';
    else if (name === 'gray') col = '#f5f6f8';
    else if (name === 'blue') col = '#f0f7ff';
    else if (name === 'pink') col = '#fff5f7';
    else if (name === 'yellow') col = '#fffdf0';
    // Backward compatibility fallbacks
    else if (name === 'sunset') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#ff7e5f');
      grad.addColorStop(1, '#feb47b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    } else if (name === 'space') {
      const grad = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.85);
      grad.addColorStop(0, '#1a1a3a');
      grad.addColorStop(1, '#08080f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      for (let i = 0; i < 90; i++) {
        const x = ((i * 37) % 100) / 100 * W;
        const y = ((i * 43) % 100) / 100 * H;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      ctx.restore();
      return;
    } else if (name === 'slate') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#2c3e50');
      grad.addColorStop(1, '#3498db');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    } else if (name === 'lavender') {
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#e0c3fc');
      grad.addColorStop(1, '#8ec5fc');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
      return;
    } else if (name === 'cork') {
      ctx.fillStyle = '#b7864b';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.07)';
      for (let i = 0; i < 700; i++) {
        const x = ((i * 47) % 100) / 100 * W;
        const y = ((i * 59) % 100) / 100 * H;
        ctx.fillRect(x, y, Math.random() * 2.5 + 0.5, Math.random() * 2 + 0.5);
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      for (let i = 0; i < 300; i++) {
        const x = ((i * 31) % 100) / 100 * W;
        const y = ((i * 67) % 100) / 100 * H;
        ctx.fillRect(x, y, Math.random() * 2 + 0.5, Math.random() * 1.5 + 0.5);
      }
      ctx.restore();
      return;
    } else if (name === 'vintage') {
      ctx.fillStyle = '#f4eedb';
      ctx.fillRect(0, 0, W, H);
      const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
      grad.addColorStop(0, 'rgba(139, 69, 19, 0.0)');
      grad.addColorStop(0.6, 'rgba(139, 69, 19, 0.05)');
      grad.addColorStop(1, 'rgba(139, 69, 19, 0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(100, 50, 0, 0.03)';
      for (let i = 0; i < 200; i++) {
        const x = ((i * 19) % 100) / 100 * W;
        const y = ((i * 73) % 100) / 100 * H;
        ctx.fillRect(x, y, Math.random() * 3 + 1, 1.2);
      }
      ctx.restore();
      return;
    }

    ctx.fillStyle = col;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

// Detect right-to-left scripts (Arabic, Hebrew) to choose writing direction.
function isRTL(text = '') {
  return /[֐-׿؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/.test(text);
}

function isColorDark(colorStr) {
  if (!colorStr) return false;
  const s = colorStr.trim().toLowerCase();
  if (s === 'black' || s === 'navy' || s === 'darkblue' || s === 'indigo') return true;
  if (s === 'white' || s === 'yellow' || s === 'lightgray' || s === 'lightblue') return false;
  if (s.startsWith('#')) {
    const hex = s.replace('#', '');
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      return (r * 0.299 + g * 0.587 + b * 0.114) < 130;
    } else if (hex.length === 6) {
      const r = parseInt(hex.substring(0, 2), 16);
      const g = parseInt(hex.substring(2, 4), 16);
      const b = parseInt(hex.substring(4, 6), 16);
      return (r * 0.299 + g * 0.587 + b * 0.114) < 130;
    }
  }
  if (s.startsWith('rgb')) {
    const parts = s.match(/\d+/g);
    if (parts && parts.length >= 3) {
      const r = parseInt(parts[0]);
      const g = parseInt(parts[1]);
      const b = parseInt(parts[2]);
      return (r * 0.299 + g * 0.587 + b * 0.114) < 130;
    }
  }
  return false;
}
