import { uid } from './util.js';
import { Element } from './element.js';
import { t } from '../ui/i18n.js';

// A scene is an ordered list of elements drawn sequentially on a whiteboard.
export class Scene {
  constructor(data = {}) {
    this.id = data.id || uid('scene');
    this.name = data.name || t('scene');
    this.background = data.background || '#ffffff';
    this.backgroundSize = data.backgroundSize ?? null;
    this.backgroundOpacity = data.backgroundOpacity ?? null;
    this.elements = (data.elements || []).map((e) => (e instanceof Element ? e : new Element(e)));
    this.narration = data.narration ?? '';
    this.audio = data.audio ?? null; // { src, duration }
    // Rendering style: 'whiteboard' = the pen draws each element on (default, unchanged);
    // 'motion' = elements appear with enter/exit animations and no hand (motion graphics).
    this.renderMode = data.renderMode || 'whiteboard';
    // Incoming transition from the PREVIOUS scene, played over this scene's opening seconds:
    // { type: 'none'|'fade'|'slide'|'wipe', duration }. Null/none = a hard cut (default,
    // unchanged). Purely visual — it never shifts the timeline or the audio (see Renderer).
    this.transition = data.transition ?? null;
  }

  add(el, index = -1) {
    if (index < 0 || index >= this.elements.length) this.elements.push(el);
    else this.elements.splice(index, 0, el);
    return el;
  }

  remove(id) {
    const i = this.elements.findIndex((e) => e.id === id);
    if (i >= 0) { this.elements[i].dispose?.(); this.elements.splice(i, 1); }
  }

  // Release every element's measurement DOM (used when the whole scene is discarded).
  dispose() {
    for (const el of this.elements) el.dispose?.();
  }

  move(id, dir) {
    const i = this.elements.findIndex((e) => e.id === id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= this.elements.length) return;
    [this.elements[i], this.elements[j]] = [this.elements[j], this.elements[i]];
  }

  reorder(fromId, toIndex) {
    const i = this.elements.findIndex((e) => e.id === fromId);
    if (i < 0) return;
    const [el] = this.elements.splice(i, 1);
    this.elements.splice(Math.max(0, Math.min(toIndex, this.elements.length)), 0, el);
  }

  // Compute absolute timing for every element. Elements are drawn one after another;
  // once drawn they persist on screen until the scene ends.
  schedule(project) {
    let cursor = 0;
    let maxExit = 0;
    const map = new Map();
    let isFirstZoom = true;
    for (const el of this.elements) {
      const start = cursor + (el.delay || 0);

      // Check if zoom is enabled to add a transition delay before drawing begins
      let zoomDelay = 0;
      if (project) {
        const isAlways = el.zoomOnDraw === 'always';
        const isNever = el.zoomOnDraw === 'never';
        const isProj = el.zoomOnDraw === 'default' || el.zoomOnDraw === undefined;
        const hasZoom = isAlways || (isProj && project.autoZoom);
        if (hasZoom) {
          if (isFirstZoom) {
            zoomDelay = 0.2; // 0.2s transition for the first zoom element to keep it fast and eliminate blank screen delay
            isFirstZoom = false;
          } else {
            zoomDelay = 0; // subsequent elements draw immediately
          }
        }
      }

      const drawStart = start + zoomDelay;
      const elementDrawTime = (el.drawTime || 0) / (el.speedMultiplier || 1.0);
      const drawEnd = drawStart + elementDrawTime;
      const holdEnd = drawEnd + (el.pause || 0);              // next element starts here
      const motionEnd = el.motionMaxEnd ? el.motionMaxEnd() : 0; // absolute scene-second it stops
      const spinEnd = el.spinMaxEnd ? el.spinMaxEnd() : 0;       // absolute scene-second the flip ends
      // The element stays on screen (holding, moving or flipping) until its pause AND its full
      // journey AND its flip are done — but these do NOT push later elements, so they can run
      // while the next ones are being drawn.
      const liveEnd = Math.max(drawEnd + (el.pause || 0), motionEnd, spinEnd);
      const exitEnd = el.exit === 'fade' ? liveEnd + (el.exitTime || 0) : liveEnd;
      map.set(el.id, { start, drawStart, drawEnd, holdEnd, liveEnd, exitEnd });
      cursor = holdEnd; // next element starts after this one's pause (not its motion)
      if (exitEnd > maxExit) maxExit = exitEnd;
    }
    return { map, duration: Math.max(cursor, maxExit) || 0.001 };
  }

  duration(project) {
    return this.schedule(project).duration;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      background: this.background,
      backgroundSize: this.backgroundSize,
      backgroundOpacity: this.backgroundOpacity,
      elements: this.elements.map((e) => e.toJSON()),
      narration: this.narration,
      audio: this.audio,
      renderMode: this.renderMode,
      transition: this.transition,
    };
  }
}
