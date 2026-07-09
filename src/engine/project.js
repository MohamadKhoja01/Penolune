import { uid } from './util.js';
import { Scene } from './scene.js';
import { normalizeHand, DEFAULT_HAND } from '../data/hand.js';
import { t } from '../ui/i18n.js';

export class Project {
  constructor(data = {}) {
    this.id = data.id || uid('proj');
    this.name = data.name || t('defaultProject');
    // Which studio this project belongs to. 'whiteboard' = the pen draws each element (default);
    // 'animation' = motion graphics (elements appear with enter/exit animations, no hand). The
    // two are separate sections that share one engine — the kind decides how every scene renders.
    this.kind = data.kind || 'whiteboard';
    this.width = data.width || 1920;
    this.height = data.height || 1080;
    this.fps = data.fps || 30;
    this.scenes = (data.scenes && data.scenes.length)
      ? data.scenes.map((s) => new Scene(s))
      : [new Scene({ name: `${t('scene')} 1` })];
    this.audio = data.audio || null; // { name, src(dataURL), volume }
    // Always a real gallery/uploaded hand. normalizeHand() upgrades any legacy "vector"
    // hand saved in old projects to the default gallery hand, so the old drawn hand that
    // looked bad can never reappear.
    this.hand = normalizeHand(data.hand) || DEFAULT_HAND;
    this.handScale = data.handScale ?? 0.62;
    this.autoZoom = data.autoZoom ?? false;
    this.playbackSpeed = data.playbackSpeed ?? 1.0;
  }

  addScene() {
    const sc = new Scene({ name: `${t('scene')} ${this.scenes.length + 1}` });
    this.scenes.push(sc);
    return sc;
  }

  removeScene(id) {
    if (this.scenes.length <= 1) return false;
    const i = this.scenes.findIndex((s) => s.id === id);
    if (i >= 0) { this.scenes[i].dispose?.(); this.scenes.splice(i, 1); }
    return true;
  }

  totalDuration() {
    return this.scenes.reduce((sum, s) => sum + s.duration(this), 0);
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      kind: this.kind,
      width: this.width,
      height: this.height,
      fps: this.fps,
      audio: this.audio,
      hand: this.hand,
      handScale: this.handScale,
      scenes: this.scenes.map((s) => s.toJSON()),
      autoZoom: this.autoZoom,
      playbackSpeed: this.playbackSpeed,
    };
  }

  static fromJSON(json) {
    return new Project(typeof json === 'string' ? JSON.parse(json) : json);
  }
}
