// Server-side (Node) Microsoft Edge neural TTS. Runs inside the Vite dev server so it can set the
// Origin / User-Agent headers the service expects — which a BROWSER WebSocket cannot set, and which
// is why calling the endpoint straight from the browser fails and falls back to a robotic voice.
// Returns an MP3 Buffer.
//
// IMPORTANT: this speaks over a WebSocket handshake built BY HAND on a raw TLS socket instead of
// Node's global (undici) WebSocket, for two reasons:
//   1. Microsoft validates a Sec-MS-GEC security token AND the reported Edge version. When the
//      version falls behind, the service answers 403 Forbidden — so GEC_VERSION / the User-Agent
//      must track a reasonably current Edge build (bump both together when 403s reappear).
//   2. undici's WebSocket (Node 20-24) throws an opaque TypeError while processing a non-101
//      handshake response, hiding the real 403 and surfacing only "websocket error: unreachable".
// Talking to the socket directly gives us the true HTTP status and works on any Node version.

import tls from 'node:tls';
import crypto from 'node:crypto';

const TRUSTED = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const HOST = 'speech.platform.bing.com';
const WS_PATH = '/consumer/speech/synthesize/readaloud/edge/v1';
// Reported Edge build. Microsoft rejects stale versions with 403 and raises the floor over time, so
// this is only a STARTING point: on a 403 we auto-retry with newer major builds (see edgeTTSNode)
// and remember whichever one works for the rest of the process — the voice never silently dies just
// because Microsoft bumped the minimum again.
const BASE_CHROMIUM = '133.0.3065.82';
let activeChromium = BASE_CHROMIUM; // process-lifetime cache of the last version that worked
// 96 kbit — double the old 48 kbit. The readaloud service streams it for free, and the extra
// bandwidth audibly cleans up consonants/sibilants, which the older regional voices need most.
const OUTPUT_FORMAT = 'audio-24khz-96kbitrate-mono-mp3';

// Everything the version influences: the GEC version string and the User-Agent (both must agree).
function versionHeaders(chromium) {
  const major = chromium.split('.')[0];
  return {
    gecVersion: `1-${chromium}`,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) '
      + `Chrome/${major}.0.0.0 Safari/537.36 Edg/${major}.0.0.0`,
  };
}

// Candidate versions to try, in order: the last-known-good first (no churn on the happy path), then
// progressively newer majors (+2, +4, …) built from the base, deduped. Bumping the major is what
// clears Microsoft's 403 floor; the build/patch digits are kept plausible but aren't policed.
export function versionCandidates() {
  const baseMajor = parseInt(BASE_CHROMIUM.split('.')[0], 10);
  const tail = BASE_CHROMIUM.split('.').slice(1).join('.');
  const list = [activeChromium];
  for (const delta of [2, 4, 6, 8, 10, 12]) list.push(`${baseMajor + delta}.${tail}`);
  return [...new Set(list)];
}

export const is403 = (err) => /\b403\b/.test(err?.message || '');

export const EDGE_VOICES = {
  ar: { locale: 'ar-SA', name: 'HamedNeural' },   // female: ZariyahNeural
  en: { locale: 'en-US', name: 'GuyNeural' },      // female: AriaNeural
  tr: { locale: 'tr-TR', name: 'AhmetNeural' },    // female: EmelNeural
};

// Validate a client-supplied voice ({locale, name}) before it is spliced into SSML attributes:
// only strict identifier shapes pass (e.g. "ar-EG" / "SalmaNeural"); anything else → null, and
// the caller falls back to the language default. This keeps /api/tts safe from markup injection.
export function sanitizeVoice(v) {
  if (!v || typeof v !== 'object') return null;
  const locale = String(v.locale || '');
  const name = String(v.name || '');
  if (!/^[a-z]{2,3}-[A-Za-z]{2,10}$/.test(locale)) return null;
  if (!/^[A-Za-z]{2,40}$/.test(name)) return null;
  return { locale, name };
}

// Validate a client-supplied prosody rate ("-4%", "+10%") before it enters the SSML; anything
// outside the strict shape (or a silly magnitude) → null, and the default pace is used.
export function sanitizeRate(r) {
  const m = /^([+-])(\d{1,2})%$/.exec(String(r || ''));
  if (!m || Number(m[2]) > 50) return null;
  return m[0];
}

// Validate a client-supplied prosody pitch ("-2Hz", "+1Hz", "+10%") before it enters the SSML; anything
// outside the strict shape (or a silly magnitude) -> null, and the default pitch is used.
export function sanitizePitch(p) {
  const m = /^([+-])(\d{1,2})(%|Hz)$/i.exec(String(p || ''));
  if (!m || Number(m[2]) > 50) return null;
  return m[0];
}


// Sec-MS-GEC token: current time in Windows file-time ticks (100 ns units since 1601), floored to
// the nearest 5-minute boundary, concatenated with the trusted token, SHA-256, upper hex.
export function gecToken(nowMs = Date.now()) {
  let ticks = (nowMs / 1000 + 11644473600) * 1e7;
  ticks -= ticks % 3_000_000_000;
  return crypto.createHash('sha256').update(String(ticks) + TRUSTED).digest('hex').toUpperCase();
}
const uuid = () => crypto.randomUUID().replace(/-/g, '');
const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// Encode one masked client WebSocket frame (RFC 6455 §5). Clients MUST mask; opcode 0x1 = text.
function encodeFrame(payload, opcode = 0x1) {
  const data = Buffer.from(payload);
  const len = data.length;
  const mask = crypto.randomBytes(4);
  let header;
  if (len < 126) {
    header = Buffer.from([0x80 | opcode, 0x80 | len]);
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x80 | opcode; header[1] = 0x80 | 126; header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x80 | opcode; header[1] = 0x80 | 127;
    header.writeUInt32BE(0, 2); header.writeUInt32BE(len, 6);
  }
  const masked = Buffer.alloc(len);
  for (let i = 0; i < len; i++) masked[i] = data[i] ^ mask[i % 4];
  return Buffer.concat([header, mask, masked]);
}

// One synthesis attempt with a SPECIFIC Edge version. Rejects on any failure (403, blocked network,
// timeout, no audio); a 403 surfaces as an error whose message contains "403" so the caller can
// decide to retry with a newer build.
function synthOnce(text, lang, opts, chromium) {
  return new Promise((resolve, reject) => {
    const { gecVersion, userAgent } = versionHeaders(chromium);
    const voice = opts.voice || EDGE_VOICES[lang] || EDGE_VOICES.en;
    const voiceName = `Microsoft Server Speech Text to Speech Voice (${voice.locale}, ${voice.name})`;
    const path = `${WS_PATH}?TrustedClientToken=${TRUSTED}&Sec-MS-GEC=${gecToken()}`
      + `&Sec-MS-GEC-Version=${gecVersion}&ConnectionId=${uuid()}`;
    const wsKey = crypto.randomBytes(16).toString('base64');

    const chunks = [];
    let handshook = false;
    let buf = Buffer.alloc(0);
    let done = false;

    const sock = tls.connect(443, HOST, { servername: HOST }, () => {
      sock.write(
        `GET ${path} HTTP/1.1\r\n`
        + `Host: ${HOST}\r\n`
        + 'Upgrade: websocket\r\n'
        + 'Connection: Upgrade\r\n'
        + `Sec-WebSocket-Key: ${wsKey}\r\n`
        + 'Sec-WebSocket-Version: 13\r\n'
        + 'Origin: chrome-extension://jdiccldimpahdcmmkkimgheojfhoglja\r\n'
        + `User-Agent: ${userAgent}\r\n`
        + 'Pragma: no-cache\r\nCache-Control: no-cache\r\n\r\n',
      );
    });

    const finish = (err) => {
      if (done) return; done = true;
      try { sock.destroy(); } catch {}
      if (err && !chunks.length) return reject(err);
      if (!chunks.length) return reject(new Error('no audio received'));
      resolve(Buffer.concat(chunks));
    };

    const sendRequest = () => {
      sock.write(encodeFrame(
        `X-Timestamp:${new Date().toString()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n`
        + `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"${OUTPUT_FORMAT}"}}}}`,
      ));
      const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${voice.locale}'>`
        + `<voice name='${voiceName}'><prosody rate='${opts.rate || '+0%'}' pitch='${opts.pitch || '+0Hz'}'>`
        + `${escapeXml(text)}</prosody></voice></speak>`;
      sock.write(encodeFrame(
        `X-RequestId:${uuid()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${new Date().toString()}\r\nPath:ssml\r\n\r\n${ssml}`,
      ));
    };

    // Parse whatever complete server frames sit in `buf` (server→client frames are never masked).
    const parseFrames = () => {
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        const masked = buf[1] & 0x80;
        let len = buf[1] & 0x7f;
        let offset = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); offset = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); offset = 10; }
        if (masked) offset += 4;
        if (buf.length < offset + len) return; // wait for the rest of this frame
        const payload = buf.slice(offset, offset + len);
        buf = buf.slice(offset + len);
        if (opcode === 0x2) {
          // Binary audio: [uint16 BE headerLen][header][mp3 bytes]
          const headerLen = payload.readUInt16BE(0);
          if (2 + headerLen <= payload.length) chunks.push(payload.slice(2 + headerLen));
        } else if (opcode === 0x1) {
          if (payload.toString().includes('Path:turn.end')) return finish(null);
        } else if (opcode === 0x8) {
          return finish(null); // close
        }
      }
    };

    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      if (!handshook) {
        const i = buf.indexOf('\r\n\r\n');
        if (i < 0) return; // headers not complete yet
        const statusLine = buf.slice(0, buf.indexOf('\r\n')).toString();
        if (!statusLine.includes('101')) return finish(new Error(`handshake rejected: ${statusLine.trim()}`));
        handshook = true;
        buf = buf.slice(i + 4);
        sendRequest();
      }
      parseFrames();
    });
    sock.on('error', (e) => finish(new Error('socket error: ' + (e?.message || 'unreachable'))));
    sock.on('close', () => finish(new Error('closed before completion')));
    setTimeout(() => finish(new Error('timeout')), 15000);
  });
}

// One full synthesis with a GIVEN opts, self-healing against Microsoft's periodic version bumps:
// try the last-known-good build first, and on a 403 walk newer majors until one is accepted,
// caching it for the rest of the process. Non-403 failures (network/timeout) fail fast.
async function synthAllVersions(text, lang, opts) {
  let lastErr;
  for (const chromium of versionCandidates()) {
    try {
      const buf = await synthOnce(text, lang, opts, chromium);
      if (chromium !== activeChromium) {
        console.warn(`[edge-tts] Edge version updated to ${chromium} after a 403 (previous build was rejected).`);
        activeChromium = chromium; // remember the working build for subsequent requests
      }
      return buf;
    } catch (e) {
      lastErr = e;
      if (!is403(e)) throw e; // genuine network/timeout error — retrying a newer version won't help
      console.warn(`[edge-tts] version ${chromium} rejected with 403, trying a newer Edge build…`);
    }
  }
  throw lastErr; // every candidate 403'd — surface the last failure
}

// Synthesize `text` → MP3 Buffer. If a SPECIFIC voice was requested and it fails (the readaloud
// service offers only a subset of Azure's regional neural voices — an unsupported one yields
// "no audio received"), retry ONCE with the language's default voice so the scene still gets
// narration instead of falling silent. A 403 is not a voice problem, so it is not retried here.
export async function edgeTTSNode(text, lang = 'en', opts = {}) {
  try {
    return await synthAllVersions(text, lang, opts);
  } catch (e) {
    const fallback = EDGE_VOICES[lang] || EDGE_VOICES.en;
    const requested = opts.voice;
    if (requested && !is403(e) && (requested.name !== fallback.name || requested.locale !== fallback.locale)) {
      console.warn(`[edge-tts] voice ${requested.locale}/${requested.name} failed (${e.message}); retrying with default ${fallback.locale}/${fallback.name}`);
      return await synthAllVersions(text, lang, { ...opts, voice: fallback });
    }
    throw e;
  }
}
