import { Renderer } from './renderer.js';

// Drives playback across all scenes of a project on a canvas.
export class Player {
  constructor(canvas, project) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.renderer = new Renderer();
    this.project = project;
    this.time = 0;            // global time within current scene playback model
    this.playing = false;
    this._raf = null;
    this._last = 0;
    this.onTick = null;       // (time, sceneDuration, scene) => void
    this.onEnd = null;
    this.activeSceneId = project.scenes[0]?.id || null;
    this.audio = null;        // AudioManager
    this.playMode = 'all';    // 'all' = play all scenes sequentially, 'single' = play active scene only
    this.onSceneSwitch = null; // (id) => void
  }

  get project() {
    return this._project;
  }

  set project(p) {
    this._project = p;
    if (this.renderer) {
      this.renderer.project = p;
    }
  }

  get scene() {
    return this.project.scenes.find((s) => s.id === this.activeSceneId) || this.project.scenes[0];
  }

  activeSceneStartTime() {
    let sum = 0;
    for (const sc of this.project.scenes) {
      if (sc.id === this.activeSceneId) break;
      sum += sc.duration(this.project);
    }
    return sum;
  }

  setActiveScene(id) {
    this.activeSceneId = id;
    this.time = 0;
    const sc = this.scene;
    if (this.audio) {
      if (sc && sc.audio && sc.audio.src) {
        this.audio.loadVoiceOver(sc.audio.src);
      } else {
        this.audio.unloadVoiceOver();
      }
      if (this.playing) {
        const bgOffset = this.playMode === 'all' ? (this.activeSceneStartTime() + this.time) : this.time;
        this.audio.play(this.time, bgOffset);
      }
    }
    this.draw();
  }

  duration() {
    const sc = this.scene;
    return sc ? sc.schedule(this.project).duration : 0.001;
  }

  draw() {
    const sc = this.scene;
    if (!sc) return;
    const sched = sc.schedule(this.project);
    // Cross-scene transition: only when playing all scenes sequentially and this isn't the first
    // scene. Editing/scrubbing a single scene renders it plainly, with no previous-scene overlay.
    let prevScene = null, prevSched = null;
    // Only overlay the transition during actual playback — while editing/scrubbing a scene we show
    // it plainly so its opening frames aren't masked by the previous scene. Exports always apply it.
    if (this.playing && this.playMode === 'all') {
      const idx = this.project.scenes.findIndex((s) => s.id === this.activeSceneId);
      if (idx > 0) { prevScene = this.project.scenes[idx - 1]; prevSched = prevScene.schedule(this.project); }
    }
    if (prevScene) this.renderer.renderComposited(this.ctx, sc, this.time, sched, { playing: this.playing }, prevScene, prevSched);
    else this.renderer.renderFrame(this.ctx, sc, this.time, sched, { playing: this.playing });
    this.onTick && this.onTick(this.time, sched.duration, sc);
  }

  play() {
    if (this.playing) return;
    const dur = this.duration();
    if (this.time >= dur - 0.001) {
      if (this.playMode === 'all') {
        const idx = this.project.scenes.findIndex((s) => s.id === this.activeSceneId);
        if (idx === this.project.scenes.length - 1) {
          this.setActiveScene(this.project.scenes[0].id);
          if (this.onSceneSwitch) this.onSceneSwitch(this.project.scenes[0].id);
        }
      }
      this.time = 0;
    }
    this.playing = true;
    this._last = performance.now();
    if (this.audio) {
      this.audio.setPlaybackRate(this.project?.playbackSpeed || 1.0);
      const bgOffset = this.playMode === 'all' ? (this.activeSceneStartTime() + this.time) : this.time;
      this.audio.play(this.time, bgOffset);
    }
    const loop = (now) => {
      if (!this.playing) return;
      const dt = (now - this._last) / 1000;
      this._last = now;
      this.time += dt * (this.project?.playbackSpeed || 1.0);
      const d = this.duration();
      if (this.time >= d) {
        // Wait for voiceover to finish speaking before transitioning to the next scene or pausing
        if (this.audio && this.audio.isVoiceOverPlaying && this.audio.isVoiceOverPlaying()) {
          this.time = d - 0.01;
          this.draw();
          this._raf = requestAnimationFrame(loop);
          return;
        }

        if (this.playMode === 'all') {
          const idx = this.project.scenes.findIndex((s) => s.id === this.activeSceneId);
          if (idx >= 0 && idx < this.project.scenes.length - 1) {
            const nextScene = this.project.scenes[idx + 1];
            this.setActiveScene(nextScene.id);
            if (this.onSceneSwitch) {
              this.onSceneSwitch(nextScene.id);
            }
            this._last = performance.now();
            this._raf = requestAnimationFrame(loop);
            return;
          }
        }
        this.time = d;
        this.draw();
        this.pause();
        this.onEnd && this.onEnd();
        return;
      }
      this.draw();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }

  pause() {
    this.playing = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
    if (this.audio) this.audio.stop();
  }

  toggle() { this.playing ? this.pause() : this.play(); }

  seek(t) {
    this.time = Math.max(0, Math.min(t, this.duration()));
    if (this.audio) {
      const bgOffset = this.playMode === 'all' ? (this.activeSceneStartTime() + this.time) : this.time;
      this.audio.seek(this.time, bgOffset);
    }
    this.draw();
  }

  setHand(on) { this.renderer.showHand = on; this.draw(); }
}
