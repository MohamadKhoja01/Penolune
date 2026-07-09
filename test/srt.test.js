import { describe, it, expect } from 'vitest';
import { buildSRT, srtTime, splitSentences } from '../src/engine/srt.js';

// A minimal scene stub: buildSRT only needs scene.duration(project), scene.audio, scene.narration.
const scene = (narration, dur, audioDur) => ({
  narration,
  audio: audioDur ? { duration: audioDur } : null,
  duration: () => dur,
});

describe('srtTime', () => {
  it('formats HH:MM:SS,mmm', () => {
    expect(srtTime(0)).toBe('00:00:00,000');
    expect(srtTime(65.5)).toBe('00:01:05,500');
    expect(srtTime(3661.25)).toBe('01:01:01,250');
  });
});

describe('splitSentences', () => {
  it('splits on ./?/! and Arabic ؟', () => {
    expect(splitSentences('One. Two! Three?')).toEqual(['One.', 'Two!', 'Three?']);
    expect(splitSentences('مرحبا. كيف حالك؟')).toEqual(['مرحبا.', 'كيف حالك؟']);
  });
});

describe('buildSRT', () => {
  it('returns empty string when no scene has narration', () => {
    const project = { scenes: [scene('', 4, 0)] };
    expect(buildSRT(project)).toBe('');
  });

  it('emits one cue per sentence, timed within the audio span and offset by scene', () => {
    const project = {
      playbackSpeed: 1,
      scenes: [
        scene('Hello world. Second line.', 6, 4), // audio 4s → two ~2s cues
        scene('Next scene.', 5, 3),               // starts at 6s (max(visual 6, audio 4))
      ],
    };
    const srt = buildSRT(project);
    const blocks = srt.trim().split('\n\n');
    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toContain('1\n00:00:00,000 --> 00:00:02,000');
    expect(blocks[0]).toContain('Hello world.');
    expect(blocks[1]).toContain('00:00:02,000 --> 00:00:04,000');
    // Third cue belongs to scene 2, which starts at t=6s (scene 1's visual span dominated).
    expect(blocks[2]).toContain('00:00:06,000 -->');
    expect(blocks[2]).toContain('Next scene.');
  });

  it('falls back to the scene span when audio duration is unknown', () => {
    const project = { scenes: [scene('Only one.', 4, 0)] };
    const srt = buildSRT(project);
    expect(srt).toContain('00:00:00,000 --> 00:00:04,000');
  });
});
