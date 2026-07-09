// Build a .srt subtitle track from a project's per-scene narration. Pure (no DOM/network) so it is
// unit-testable and reusable. Each scene occupies a span on the timeline equal to its visual
// duration OR its measured narration audio, whichever is longer (mirroring how the player/exporter
// hold the last frame until the voiceover finishes). Within a scene the narration is split into
// sentences, each given a slice of the SPOKEN span proportional to its length — so the captions
// track the voice, not the drawing pace.

// Split narration into sentences on ., !, ?, the Arabic ؟, and the Devanagari danda ।
export function splitSentences(text) {
  return String(text || '')
    .split(/(?<=[.!?؟।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Seconds → "HH:MM:SS,mmm" (SRT uses a comma before milliseconds).
export function srtTime(sec) {
  sec = Math.max(0, sec || 0);
  const ms = Math.round((sec % 1) * 1000);
  const s = Math.floor(sec) % 60;
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  const p2 = (n) => String(n).padStart(2, '0');
  return `${p2(h)}:${p2(m)}:${p2(s)},${String(ms).padStart(3, '0')}`;
}

export function buildSRT(project) {
  const speed = project.playbackSpeed || 1;
  const cues = [];
  let t = 0;      // absolute start of the current scene on the timeline
  let idx = 1;
  for (const scene of project.scenes) {
    const visual = (scene.duration ? scene.duration(project) : 0) / speed;
    const audioDur = scene.audio?.duration || 0;
    const span = Math.max(visual, audioDur, 0.1);
    const narration = (scene.narration || '').trim();
    if (narration) {
      // Distribute captions over the SPOKEN span (fall back to the whole scene span if the audio
      // duration wasn't recorded, e.g. an older project or a silent build).
      const speakSpan = audioDur > 0 ? Math.min(audioDur, span) : span;
      const sentences = splitSentences(narration);
      const lens = sentences.map((s) => Math.max(1, s.replace(/\s+/g, '').length));
      const total = lens.reduce((a, b) => a + b, 0) || 1;
      let acc = 0;
      for (let i = 0; i < sentences.length; i++) {
        const s0 = t + (speakSpan * acc) / total;
        acc += lens[i];
        const s1 = t + (speakSpan * acc) / total;
        cues.push(`${idx++}\n${srtTime(s0)} --> ${srtTime(s1)}\n${sentences[i]}`);
      }
    }
    t += span;
  }
  return cues.join('\n\n') + (cues.length ? '\n' : '');
}
