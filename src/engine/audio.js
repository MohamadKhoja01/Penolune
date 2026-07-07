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
    this._speechTimeout = null;  // Tracks pending speech setTimeout to prevent double-play
    this._speechGen = 0;         // Generation counter: stale callbacks compare and bail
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
    // speechInfo stays null, so every SpeechSynthesis code path below is unreachable.
    this.speechInfo = null;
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
    // Cancel any pending speech setTimeout to prevent ghost double-play
    if (this._speechTimeout) { clearTimeout(this._speechTimeout); this._speechTimeout = null; }
    this._speechGen++;
    if (this.speechInfo) {
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch {}
      this.speechInfo = null;
    }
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

  setPlaybackRate(rate, currentVoTime = null, sceneDuration = null) {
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
    if (this.speechInfo && currentVoTime !== null && sceneDuration !== null) {
      try {
        if (this._speechTimeout) { clearTimeout(this._speechTimeout); this._speechTimeout = null; }
        this._speechGen++;
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
        
        let textToSpeak = this.speechInfo.text;
        if (currentVoTime > 0.5 && sceneDuration > 0) {
          const pct = Math.min(0.9, currentVoTime / sceneDuration);
          const charIndex = Math.floor(pct * textToSpeak.length);
          const spaceOffset = textToSpeak.substring(charIndex).indexOf(' ');
          if (spaceOffset >= 0) {
            textToSpeak = textToSpeak.substring(charIndex + spaceOffset + 1);
          } else {
            textToSpeak = textToSpeak.substring(charIndex);
          }
        }
        
        if (textToSpeak.trim().length > 0) {
          const gen = this._speechGen;
          this._speechTimeout = setTimeout(() => {
            this._speechTimeout = null;
            if (!this.speechInfo || gen !== this._speechGen) return;
            const utterance = new SpeechSynthesisUtterance(textToSpeak);
            utterance.lang = this.speechInfo.lang;
            utterance.volume = this.voVolume;
            utterance.rate = rate;
            if (window.speechSynthesis.getVoices) {
              const voices = window.speechSynthesis.getVoices();
              const voice = voices.find(v => v.lang.toLowerCase().startsWith(this.speechInfo.lang.toLowerCase()));
              if (voice) utterance.voice = voice;
            }
            window.speechSynthesis.speak(utterance);
          }, 60);
        }
      } catch (e) {
        console.warn('Failed to slice/resume speech synthesis on speed change:', e);
      }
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
      if (this.speechInfo) {
        try {
          // Cancel any pending speech timeout first to prevent double-play
          if (this._speechTimeout) { clearTimeout(this._speechTimeout); this._speechTimeout = null; }
          this._speechGen++;
          window.speechSynthesis.resume(); // Resume first to unlock Chrome's SpeechSynthesis engine if stuck
          window.speechSynthesis.cancel();
          if (voOffset < 100) {
            // Delay speaking by 60ms to let the browser cancel/clear its speech queue.
            // This prevents Chrome/Safari from repeating or double-playing the voiceover.
            const gen = this._speechGen;
            this._speechTimeout = setTimeout(() => {
              this._speechTimeout = null;
              if (!this.speechInfo || gen !== this._speechGen) return; // Stale callback — bail
              const utterance = new SpeechSynthesisUtterance(this.speechInfo.text);
              utterance.lang = this.speechInfo.lang;
              utterance.volume = this.voVolume;
              utterance.rate = this.playbackRate;
              
              if (window.speechSynthesis.getVoices) {
                const voices = window.speechSynthesis.getVoices();
                const voice = voices.find(v => v.lang.toLowerCase().startsWith(this.speechInfo.lang.toLowerCase()));
                if (voice) utterance.voice = voice;
              }
              window.speechSynthesis.speak(utterance);
            }, 60);
          }
        } catch (e) {
          console.warn('Speech synthesis playback error:', e);
        }
      } else {
        try {
          this.voEl.volume = this.voVolume;
          this.voEl.currentTime = voOffset;
          this.voEl.playbackRate = this.playbackRate;
        } catch {}
        this.voEl.play().catch(() => {});
      }
    }
  }

  seek(voTime, bgTime = null) {
    if (this.el) { try { this.el.currentTime = bgTime !== null ? bgTime : voTime; } catch {} }
    if (this.voEl && !this.speechInfo) { try { this.voEl.currentTime = voTime; } catch {} }
    if (this.speechInfo) {
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch {}
    }
  }

  stop() {
    // Cancel any pending speech setTimeout to prevent lingering playback after stop
    if (this._speechTimeout) { clearTimeout(this._speechTimeout); this._speechTimeout = null; }
    this._speechGen++;
    if (this.el) { try { this.el.pause(); } catch {} }
    if (this.voEl && !this.speechInfo && this.voEl.pause) { try { this.voEl.pause(); } catch {} }
    if (this.speechInfo) {
      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.cancel();
      } catch {}
    }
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
      if (this.speechInfo) {
        return window.speechSynthesis.speaking;
      }
      return !this.voEl.paused && !this.voEl.ended && this.voEl.currentTime < this.voEl.duration - 0.15;
    }
    return false;
  }
}
