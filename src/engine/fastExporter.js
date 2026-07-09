import { Renderer } from './renderer.js';

// Faster-than-realtime exporter using WebCodecs: frames are drawn and encoded as fast as the machine
// allows (a 5-minute video exports in well under a minute) instead of being recorded in real time.
// Audio is mixed offline into a single track, so narration stays perfectly in sync without playing
// anything back. Supports two containers: WebM (VP9 + Opus) and MP4 (H.264 + AAC, for iMovie /
// WhatsApp / phones). Falls back to the realtime MediaRecorder path where WebCodecs or the codecs
// aren't available (see Exporter / topbar). Produces a Blob.
export class FastExporter {
  constructor(project, format = 'webm') {
    this.project = project;
    this.format = format; // 'webm' | 'mp4'
    this.renderer = new Renderer();
    this.renderer.project = project;
  }

  // Codec/muxer config for the chosen container. Kept in one place so export() stays format-agnostic.
  _profile() {
    if (this.format === 'mp4') {
      return {
        mime: 'video/mp4', muxer: () => import('mp4-muxer'),
        muxVideo: { codec: 'avc', width: this.project.width, height: this.project.height },
        muxAudio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 },
        muxExtra: { fastStart: 'in-memory' },
        videoConfig: { codec: 'avc1.640028', avc: { format: 'avc' } },
        audioCodec: 'mp4a.40.2',
      };
    }
    return {
      mime: 'video/webm', muxer: () => import('webm-muxer'),
      muxVideo: { codec: 'V_VP9', width: this.project.width, height: this.project.height, frameRate: this.project.fps || 30 },
      muxAudio: { codec: 'A_OPUS', numberOfChannels: 2, sampleRate: 48000 },
      muxExtra: { firstTimestampBehavior: 'offset' },
      videoConfig: { codec: 'vp09.00.10.08', latencyMode: 'realtime' },
      audioCodec: 'opus',
    };
  }

  static async supported(format = 'webm') {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
    const codec = format === 'mp4' ? 'avc1.42001f' : 'vp09.00.10.08';
    try {
      const v = await VideoEncoder.isConfigSupported({ codec, width: 1280, height: 720, bitrate: 4e6, framerate: 30 });
      return !!v.supported;
    } catch { return false; }
  }

  // Effective per-scene timeline. A scene lasts as long as its visuals OR its narration, whichever is
  // longer — mirroring the live player, which holds the last frame until the voiceover finishes.
  // The project's background MUSIC (p.audio) is decoded once and mixed across the WHOLE video, just
  // like the live player plays it as one continuous track — the realtime recorder captured it via
  // audio.exportTrack(), but this faster-than-realtime path used to drop it entirely.
  async _timeline() {
    const p = this.project;
    const speed = p.playbackSpeed || 1.0;
    const scenes = [];
    let t = 0;
    for (const scene of p.scenes) {
      const sched = scene.schedule(p);
      const visualDur = sched.duration / speed;
      let audioBuf = null;
      if (scene.audio?.src) audioBuf = await this._decode(scene.audio.src).catch(() => null);
      const audioDur = audioBuf ? audioBuf.duration : 0;
      const duration = Math.max(visualDur, audioDur, 0.1);
      scenes.push({ scene, sched, start: t, duration, visualDur, audioBuf, volume: scene.audio?.volume ?? 1 });
      t += duration;
    }
    let music = null;
    if (p.audio?.src) music = await this._decode(p.audio.src).catch(() => null);
    return { scenes, total: t, speed, music, musicVolume: p.audio?.volume ?? 1 };
  }

  async _decode(dataUrl) {
    const ab = await (await fetch(dataUrl)).arrayBuffer();
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    // A throwaway context just to decode; the real mix happens in a right-sized OfflineAudioContext.
    const tmp = new Ctx(1, 1, 48000);
    return await tmp.decodeAudioData(ab);
  }

  // onProgress(0..1) → Promise<Blob>. `signal` (optional AbortSignal) cancels between frames /
  // audio chunks: the encoders are torn down and an AbortError is thrown so the caller can bail.
  async export({ onProgress, signal } = {}) {
    const p = this.project;
    const abortIfNeeded = (enc) => {
      if (!signal?.aborted) return;
      for (const e of enc) { try { e.close(); } catch {} }
      throw new DOMException('Export cancelled', 'AbortError');
    };
    const fps = p.fps || 30;
    const width = p.width, height = p.height;
    const tl = await this._timeline();
    const hasAudio = tl.scenes.some((s) => s.audioBuf) || !!tl.music;
    const profile = this._profile();

    const { Muxer, ArrayBufferTarget } = await profile.muxer();
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: profile.muxVideo,
      ...(hasAudio ? { audio: profile.muxAudio } : {}),
      ...profile.muxExtra,
    });

    // ── Video ────────────────────────────────────────────────────────────────────────────────────
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');

    let encErr = null;
    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (e) => { encErr = e; },
    });
    videoEncoder.configure({
      ...profile.videoConfig, width, height,
      bitrate: 8_000_000, framerate: fps,
    });

    const frameDurUs = Math.round(1_000_000 / fps);
    const totalFrames = Math.max(1, Math.round(tl.total * fps));
    const gop = fps * 2; // keyframe every 2 seconds

    for (let i = 0; i < totalFrames; i++) {
      if (encErr) throw encErr;
      abortIfNeeded([videoEncoder]);
      const t = i / fps;
      const si = this._sceneAt(tl, t);
      const local = t - si.start;
      const renderT = Math.min(local * tl.speed, si.sched.duration);
      // Cross-scene transition: composite this scene's opening over the previous scene, matching
      // the live preview and realtime exporter. Audio/timeline are untouched — purely a visual overlay.
      const prevIdx = tl.scenes.indexOf(si) - 1;
      const prev = prevIdx >= 0 ? tl.scenes[prevIdx] : null;
      if (prev) this.renderer.renderComposited(ctx, si.scene, renderT, si.sched, { playing: true }, prev.scene, prev.sched);
      else this.renderer.renderFrame(ctx, si.scene, renderT, si.sched, { playing: true });

      const frame = new VideoFrame(canvas, { timestamp: i * frameDurUs, duration: frameDurUs });
      videoEncoder.encode(frame, { keyFrame: i % gop === 0 });
      frame.close();

      // Report ~90% of progress to video, the last 10% to audio+mux, and relieve encoder backpressure.
      if (i % 5 === 0) {
        onProgress && onProgress((i / totalFrames) * (hasAudio ? 0.9 : 0.98));
        if (videoEncoder.encodeQueueSize > 20) await new Promise((r) => setTimeout(r));
      }
    }
    await videoEncoder.flush();

    // ── Audio ────────────────────────────────────────────────────────────────────────────────────
    if (hasAudio) {
      onProgress && onProgress(0.92);
      const mixed = await this._mix(tl);
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (e) => { encErr = e; },
      });
      audioEncoder.configure({ codec: profile.audioCodec, numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 });

      const ch0 = mixed.getChannelData(0);
      const ch1 = mixed.numberOfChannels > 1 ? mixed.getChannelData(1) : ch0;
      const CHUNK = 24000; // 0.5s at 48k
      for (let off = 0; off < ch0.length; off += CHUNK) {
        if (encErr) throw encErr;
        abortIfNeeded([videoEncoder, audioEncoder]);
        const n = Math.min(CHUNK, ch0.length - off);
        const planar = new Float32Array(n * 2);
        planar.set(ch0.subarray(off, off + n), 0);
        planar.set(ch1.subarray(off, off + n), n);
        const data = new AudioData({
          format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2,
          timestamp: Math.round((off / 48000) * 1_000_000), data: planar,
        });
        audioEncoder.encode(data);
        data.close();
        if (audioEncoder.encodeQueueSize > 20) await new Promise((r) => setTimeout(r));
      }
      await audioEncoder.flush();
    }

    if (encErr) throw encErr;
    muxer.finalize();
    onProgress && onProgress(1);
    return new Blob([muxer.target.buffer], { type: profile.mime });
  }

  _sceneAt(tl, t) {
    for (const s of tl.scenes) if (t < s.start + s.duration) return s;
    return tl.scenes[tl.scenes.length - 1];
  }

  // Mix every scene's narration AND the project's background music into one 48k stereo buffer.
  // Narration clips start at their scene offset; the music plays continuously from t=0 (as the live
  // player does), ducked to 25% during any scene that has narration so the voice stays clear.
  async _mix(tl) {
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const length = Math.max(1, Math.ceil(tl.total * 48000));
    const octx = new Ctx(2, length, 48000);
    for (const s of tl.scenes) {
      if (!s.audioBuf) continue;
      const src = octx.createBufferSource();
      src.buffer = s.audioBuf;
      const gain = octx.createGain();
      gain.gain.value = s.volume;
      src.connect(gain); gain.connect(octx.destination);
      src.start(s.start);
    }
    if (tl.music) {
      const src = octx.createBufferSource();
      src.buffer = tl.music;
      const gain = octx.createGain();
      const vol = tl.musicVolume;
      // Step the music volume down during narration scenes and back up otherwise — the same
      // ducking AudioManager applies live (bg × 0.25 while a voiceover is present).
      gain.gain.setValueAtTime(tl.scenes[0]?.audioBuf ? vol * 0.25 : vol, 0);
      for (const s of tl.scenes) {
        gain.gain.setValueAtTime(s.audioBuf ? vol * 0.25 : vol, s.start);
      }
      src.connect(gain); gain.connect(octx.destination);
      src.start(0);
    }
    return await octx.startRendering();
  }
}
