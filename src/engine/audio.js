// Wraps background music and voiceover tracks for synchronized playback and video export.
export class AudioManager {
  constructor() {
    this.el = null;        // Background music element
    this.voEl = null;      // Voiceover / narration element
    this.volume = 1;       // Background music volume
    this.voVolume = 1;     // Voiceover volume
    this.playbackRate = 1.0;
    
    this._ctx = null;
    this._srcNode = null;
    this._voSrcNode = null;
    this._dest = null;
  }

  load(src, volume = 1) {
    this.unload();
    this.el = new Audio();
    this.el.src = src;
    this.el.volume = volume;
    this.el.preload = 'auto';
    this.volume = volume;
  }

  unload() {
    this.stop();
    if (this._srcNode) { try { this._srcNode.disconnect(); } catch {} }
    this._srcNode = null;
    this.el = null;
  }

  loadVoiceOver(src, volume = 1) {
    this.unloadVoiceOver();
    // The robotic browser SpeechSynthesis ("Google") voice has been retired. A "speech:" src only
    // exists in OLD projects generated before the neural voice was fixed — it now loads as SILENCE
    // (no voiceover) instead of speaking robotically. Regenerate the video to get real narration.
    if (!src || src.startsWith('speech:')) {
      this.voEl = null;
      this.voVolume = volume;
      return;
    }
    this.voEl = new Audio();
    this.voEl.src = src;
    this.voEl.volume = volume;
    this.voEl.preload = 'auto';
    this.voEl.loop = false; // Guarantee voiceover never loops on its own
    this.voVolume = volume;
  }

  unloadVoiceOver() {
    if (this.voEl) {
      try {
        this.voEl.pause();
        this.voEl.src = ""; // Clear src to flush buffer and stop ghost playback
        this.voEl.load();
      } catch {}
    }
    if (this._voSrcNode) { try { this._voSrcNode.disconnect(); } catch {} }
    this._voSrcNode = null;
    this.voEl = null;
  }

  setVolume(v) {
    this.volume = v;
    if (this.el) {
      // Duck background music volume if voiceover is present
      this.el.volume = this.voEl ? v * 0.25 : v;
    }
  }

  setPlaybackRate(rate) {
    this.playbackRate = rate;
    if (this.el) {
      try { this.el.playbackRate = rate; } catch {}
    }
    if (this.voEl) {
      try {
        this.voEl.playbackRate = rate;
        this.voEl.defaultPlaybackRate = rate;
      } catch {}
    }
  }

  play(voOffset = 0, bgOffset = null) {
    // Resume AudioContext if it was suspended (e.g. after video export or browser standby)
    if (this._ctx && this._ctx.resume) {
      this._ctx.resume().catch(() => {});
    }

    const bgTime = bgOffset !== null ? bgOffset : voOffset;
    // Duck background music volume during playback if voiceover is present
    if (this.el) {
      try {
        this.el.volume = this.voEl ? this.volume * 0.25 : this.volume;
        this.el.playbackRate = this.playbackRate;
        if (this.el.paused || Math.abs(this.el.currentTime - bgTime) > 0.5) {
          this.el.currentTime = bgTime;
        }
      } catch {}
      if (this.el.paused) {
        this.el.play().catch(() => {});
      }
    }

    if (this.voEl) {
      try {
        this.voEl.volume = this.voVolume;
        this.voEl.currentTime = voOffset;
        this.voEl.playbackRate = this.playbackRate;
      } catch {}
      this.voEl.play().catch(() => {});
    }
  }

  seek(voTime, bgTime = null) {
    if (this.el) { try { this.el.currentTime = bgTime !== null ? bgTime : voTime; } catch {} }
    if (this.voEl) { try { this.voEl.currentTime = voTime; } catch {} }
  }

  stop() {
    if (this.el) { try { this.el.pause(); } catch {} }
    if (this.voEl && this.voEl.pause) { try { this.voEl.pause(); } catch {} }
  }

  // For export: returns a mixed audio MediaStreamTrack routed through Web Audio
  exportTrack() {
    if (!this.el && !this.voEl) return null;
    try {
      this._ctx = this._ctx || new (window.AudioContext || window.webkitAudioContext)();
      this._dest = this._dest || this._ctx.createMediaStreamDestination();
      
      const gain = this._ctx.createGain();
      gain.gain.value = 1.0;

      if (this.el) {
        if (!this._srcNode) {
          this._srcNode = this._ctx.createMediaElementSource(this.el);
        } else {
          try { this._srcNode.disconnect(); } catch {}
        }
        const bgGain = this._ctx.createGain();
        bgGain.gain.value = this.voEl ? this.volume * 0.25 : this.volume;
        this._srcNode.connect(bgGain);
        bgGain.connect(gain);
      }

      if (this.voEl) {
        if (!this._voSrcNode) {
          this._voSrcNode = this._ctx.createMediaElementSource(this.voEl);
        } else {
          try { this._voSrcNode.disconnect(); } catch {}
        }
        const voGain = this._ctx.createGain();
        voGain.gain.value = this.voVolume;
        this._voSrcNode.connect(voGain);
        voGain.connect(gain);
      }

      gain.connect(this._dest);
      gain.connect(this._ctx.destination);
      return this._dest.stream.getAudioTracks()[0] || null;
    } catch (e) {
      console.warn('Web Audio export error:', e);
      return null;
    }
  }

  isVoiceOverPlaying() {
    if (this.voEl) {
      return !this.voEl.paused && !this.voEl.ended && this.voEl.currentTime < this.voEl.duration - 0.15;
    }
    return false;
  }
}
