import { Renderer } from './renderer.js';

// Exports the whole project (all scenes, sequentially) to a WebM video using
// canvas.captureStream + MediaRecorder, rendered in real time so audio stays in sync.
export class Exporter {
  constructor(project, audioManager) {
    this.project = project;
    this.audio = audioManager;
    this.renderer = new Renderer();
    this.renderer.project = project;
  }

  static supported() {
    return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  }

  pickMime() {
    const cands = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm',
    ];
    return cands.find((c) => MediaRecorder.isTypeSupported(c)) || 'video/webm';
  }

  // onProgress(0..1), returns Promise<Blob>. `signal` (optional AbortSignal) stops the recording
  // early and rejects with an AbortError instead of resolving a partial video.
  async export({ onProgress, signal } = {}) {
    const p = this.project;
    const canvas = document.createElement('canvas');
    canvas.width = p.width;
    canvas.height = p.height;
    const ctx = canvas.getContext('2d');

    const fps = p.fps || 30;
    const stream = canvas.captureStream(fps);

    // Fully stop any prior audio to prevent bleed/repetition from previous playback
    if (this.audio) {
      this.audio.stop();
      this.audio.unloadVoiceOver();
    }

    // Load the first scene's voiceover so exportTrack() can capture it
    const firstScene = p.scenes[0];
    if (this.audio && firstScene?.audio?.src) {
      this.audio.loadVoiceOver(firstScene.audio.src, firstScene.audio.volume ?? 1);
    }

    // attach audio if present
    let audioTrack = null;
    if (this.audio && (this.audio.el || this.audio.voEl)) {
      audioTrack = this.audio.exportTrack();
      if (audioTrack) stream.addTrack(audioTrack);
    }

    const rec = new MediaRecorder(stream, { mimeType: this.pickMime(), videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

    const speed = p.playbackSpeed || 1.0;
    const sceneInfo = p.scenes.map((s) => ({ scene: s, sched: s.schedule(p) }));

    // Cumulative scene-time prefix sums, used only to drive a smooth progress bar. The
    // actual scene switching is event-driven (see below), not tied to this timeline.
    const sceneDurs = sceneInfo.map((si) => si.sched.duration);
    const totalSceneTime = sceneDurs.reduce((a, b) => a + b, 0) || 0.001;
    const prefix = [];
    { let a = 0; for (const d of sceneDurs) { prefix.push(a); a += d; } }

    // restart audio from 0
    if (this.audio) {
      try {
        this.audio.play(0);
      } catch {}
    }

    // Load and start the voiceover for a scene, re-wiring it into the export audio graph.
    const startSceneAudio = (idx) => {
      if (!this.audio) return;
      const nextScene = sceneInfo[idx].scene;
      this.audio.stop();
      if (nextScene.audio?.src) {
        this.audio.loadVoiceOver(nextScene.audio.src, nextScene.audio.volume ?? 1);
        // Re-connect to the export audio graph if it's an Audio element
        if (this.audio.voEl && !(this.audio.speechInfo) && this.audio._ctx && this.audio._dest) {
          try {
            if (this.audio._voSrcNode) { try { this.audio._voSrcNode.disconnect(); } catch {} }
            this.audio._voSrcNode = this.audio._ctx.createMediaElementSource(this.audio.voEl);
            const voGain = this.audio._ctx.createGain();
            voGain.gain.value = this.audio.voVolume;
            this.audio._voSrcNode.connect(voGain);
            voGain.connect(this.audio._dest);
            voGain.connect(this.audio._ctx.destination);
          } catch (e) { console.warn('Failed to re-connect voiceover for export:', e); }
        }
        this.audio.play(0);
      } else {
        this.audio.unloadVoiceOver();
      }
    };

    return new Promise((resolve, reject) => {
      let cancelled = false;
      rec.onstop = () => {
        if (this.audio) {
          this.audio.stop();
          this.audio.unloadVoiceOver();
        }
        if (cancelled) return reject(new DOMException('Export cancelled', 'AbortError'));
        resolve(new Blob(chunks, { type: 'video/webm' }));
      };
      if (signal) {
        signal.addEventListener('abort', () => {
          cancelled = true;
          try { rec.stop(); } catch { reject(new DOMException('Export cancelled', 'AbortError')); }
        }, { once: true });
      }
      rec.start();

      // Event-driven playback: we render each scene at its own local time and only advance
      // to the next scene once its visuals are done AND its narration has finished speaking.
      // This mirrors the live player and guarantees the voiceover is NEVER cut off, even if
      // a scene's visual duration was estimated a little short.
      let sceneIdx = 0;
      let sceneElapsed = 0;
      let last = performance.now();

      const tick = () => {
        const now = performance.now();
        const dt = Math.min(0.1, (now - last) / 1000); // clamp huge gaps (tab throttling)
        last = now;
        sceneElapsed += dt * speed;

        const { scene, sched } = sceneInfo[sceneIdx];
        const dur = sched.duration;
        // Hold on the final frame once visuals are done, while narration finishes.
        const renderT = Math.min(sceneElapsed, dur);
        // Cross-scene transition: composite this scene's opening over the previous scene, matching
        // the live preview. The previous scene's clock/audio are untouched — purely a visual overlay.
        const prev = sceneIdx > 0 ? sceneInfo[sceneIdx - 1] : null;
        if (prev) this.renderer.renderComposited(ctx, scene, renderT, sched, { playing: true }, prev.scene, prev.sched);
        else this.renderer.renderFrame(ctx, scene, renderT, sched, { playing: true });

        onProgress && onProgress(Math.min(0.999, (prefix[sceneIdx] + renderT) / totalSceneTime));

        const visualsDone = sceneElapsed >= dur;
        const voPlaying = this.audio && this.audio.isVoiceOverPlaying && this.audio.isVoiceOverPlaying();
        // Safety cap: never wait more than 10s beyond the visuals for a stuck audio track.
        const maxHoldReached = sceneElapsed >= dur + 10;

        if (visualsDone && (!voPlaying || maxHoldReached)) {
          if (sceneIdx < sceneInfo.length - 1) {
            sceneIdx++;
            sceneElapsed = 0;
            startSceneAudio(sceneIdx);
          } else {
            onProgress && onProgress(1);
            setTimeout(() => rec.stop(), 150);
            return;
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
}
