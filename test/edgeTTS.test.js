import { describe, it, expect } from 'vitest';
import { gecToken, versionCandidates, is403 } from '../server/edgeTTSNode.mjs';

describe('gecToken', () => {
  it('is a 64-char uppercase hex SHA-256, stable within a 5-minute window', () => {
    const t = gecToken(1_700_000_000_000);
    expect(t).toMatch(/^[0-9A-F]{64}$/);
    // Same 5-minute bucket → identical token; a later bucket → different.
    expect(gecToken(1_700_000_000_000 + 10_000)).toBe(t);
    expect(gecToken(1_700_000_000_000 + 6 * 60_000)).not.toBe(t);
  });
});

describe('versionCandidates', () => {
  it('starts with the active build then climbs newer majors, deduped', () => {
    const c = versionCandidates();
    expect(c[0]).toBe('133.0.3065.82');
    expect(c).toContain('135.0.3065.82');
    expect(c).toContain('137.0.3065.82');
    expect(new Set(c).size).toBe(c.length); // no duplicates
  });
});

describe('is403', () => {
  it('detects 403 in an error message, ignores others', () => {
    expect(is403(new Error('handshake rejected: HTTP/1.1 403 Forbidden'))).toBe(true);
    expect(is403(new Error('timeout'))).toBe(false);
    expect(is403(null)).toBe(false);
  });
});
