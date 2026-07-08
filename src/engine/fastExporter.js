import { Renderer } from './renderer.js';
import { Muxer, ArrayBufferTarget } from 'webm-muxer';

// Faster-than-realtime exporter using WebCodecs: frames are drawn and encoded as fast as the machine
// allows (a 5-minute video exports in well under a minute) instead of being recorded in real time.
// Audio is mixed offline into a single track and Opus-encoded, so narration stays perfectly in sync
// without playing anything back. Falls back to the realtime MediaRecorder path where WebCodecs or the
// codecs aren't available (see Exporter / topbar). Produces a WebM Blob.
export class FastExporter {
  constructor(project) {
    this.project = project;
    this.renderer = new Renderer();
    this.renderer.project = project;
  }

  static async supported() {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return false;
    try {
      const v = await VideoEncoder.isConfigSupported({ codec: 'vp09.00.10.08', width: 1280, height: 720, bitrate: 4e6, framerate: 30 });
      return !!v.supported;
    } catch { return false; }
  }

  // Effective per-scene timeline. A scene lasts as long as its visuals OR its narration, whichever is
  // longer — mirroring the live player, which holds the last frame until the voiceover finishes.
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
    return { scenes, total: t, speed };
  }

  async _decode(dataUrl) {
    const ab = await (await fetch(dataUrl)).arrayBuffer();
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    // A throwaway context just to decode; the real mix happens in a right-sized OfflineAudioContext.
    const tmp = new Ctx(1, 1, 48000);
    return await tmp.decodeAudioData(ab);
  }

  // onProgress(0..1) → Promise<Blob>
  async export({ onProgress } = {}) {
    const p = this.project;
    const fps = p.fps || 30;
    const width = p.width, height = p.height;
    const tl = await this._timeline();
    const hasAudio = tl.scenes.some((s) => s.audioBuf);

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'V_VP9', width, height, frameRate: fps },
      ...(hasAudio ? { audio: { codec: 'A_OPUS', numberOfChannels: 2, sampleRate: 48000 } } : {}),
      firstTimestampBehavior: 'offset',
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
      codec: 'vp09.00.10.08', width, height,
      bitrate: 8_000_000, framerate: fps,
      latencyMode: 'realtime',
    });

    const frameDurUs = Math.round(1_000_000 / fps);
    const totalFrames = Math.max(1, Math.round(tl.total * fps));
    const gop = fps * 2; // keyframe every 2 seconds

    for (let i = 0; i < totalFrames; i++) {
      if (encErr) throw encErr;
      const t = i / fps;
      const si = this._sceneAt(tl, t);
      const local = t - si.start;
      const renderT = Math.min(local * tl.speed, si.sched.duration);
      this.renderer.renderFrame(ctx, si.scene, renderT, si.sched, { playing: true });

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
      audioEncoder.configure({ codec: 'opus', numberOfChannels: 2, sampleRate: 48000, bitrate: 128_000 });

      const ch0 = mixed.getChannelData(0);
      const ch1 = mixed.numberOfChannels > 1 ? mixed.getChannelData(1) : ch0;
      const CHUNK = 24000; // 0.5s at 48k
      for (let off = 0; off < ch0.length; off += CHUNK) {
        if (encErr) throw encErr;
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
    return new Blob([muxer.target.buffer], { type: 'video/webm' });
  }

  _sceneAt(tl, t) {
    for (const s of tl.scenes) if (t < s.start + s.duration) return s;
    return tl.scenes[tl.scenes.length - 1];
  }

  // Mix every scene's narration into one 48k stereo buffer, each clip starting at its scene offset.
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
    return await octx.startRendering();
  }
}
