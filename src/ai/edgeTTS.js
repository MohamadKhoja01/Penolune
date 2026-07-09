// Free, high-quality neural Text-to-Speech via Microsoft Edge's "read aloud" service.
//
// It speaks with the same natural neural voices Edge uses (far better than the browser's built-in
// SpeechSynthesis), costs nothing, and needs no account. The service is a WebSocket endpoint that
// requires a time-based security token (Sec-MS-GEC) computed here with Web Crypto — so the whole
// thing runs client-side with no proxy. It returns a real MP3 (as a data URL), so its duration is
// measured exactly downstream, giving both a better voice AND tight audio/visual sync.
//
// NOTE: browsers can open cross-origin WebSockets, but some sandboxed/CSP-locked environments
// block them; edgeTTS() resolves to null on any failure so the caller can fall back gracefully.

const TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
const WSS_BASE = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1';
const GEC_VERSION = '1-133.0.3065.82'; // must track a current Edge build — stale versions get 403
// 96 kbit — double the old 48 kbit; free on the same service and audibly cleaner (see edgeTTSNode).
const OUTPUT_FORMAT = 'audio-24khz-96kbitrate-mono-mp3';

// Recommended natural voices per language. Full SSML voice names follow Microsoft's pattern:
// "Microsoft Server Speech Text to Speech Voice (<locale>, <ShortName>)".
export const EDGE_VOICES = {
  ar: { locale: 'ar-SA', name: 'HamedNeural' },       // Arabic (male, warm) — try ZariyahNeural for female
  en: { locale: 'en-US', name: 'GuyNeural' },         // English (male, narration)
  tr: { locale: 'tr-TR', name: 'AhmetNeural' },       // Turkish (male)
};

// Sec-MS-GEC security token: current time in Windows file-time "ticks" (100 ns units since 1601),
// rounded DOWN to the nearest 5 minutes, concatenated with the trusted token, SHA-256, upper hex.
export async function secMsGecToken(nowMs = Date.now()) {
  let ticks = (nowMs / 1000 + 11644473600) * 1e7; // unix→filetime, in 100 ns ticks
  ticks -= ticks % 3_000_000_000;                  // floor to 5-minute boundary (5·60·1e7)
  const bytes = new TextEncoder().encode(String(ticks) + TRUSTED_TOKEN);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).replace(/-/g, '');

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

// One binary message = [uint16 BE headerLength][header text][audio bytes]. Return the audio slice.
function audioPayload(arrayBuffer) {
  if (arrayBuffer.byteLength < 2) return null;
  const headerLen = new DataView(arrayBuffer).getUint16(0);
  const start = 2 + headerLen;
  if (start >= arrayBuffer.byteLength) return null;
  return new Uint8Array(arrayBuffer, start);
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

// Synthesize `text` to an MP3 data URL using an Edge neural voice. Resolves to a data URL string,
// or null if the service is unreachable (blocked WebSocket, bad token, timeout, etc.).
// opts: { rate: '+0%'|'-10%'|…, pitch: '+0Hz'|… , voice: {locale,name} }
export async function edgeTTS(text, lang = 'en', opts = {}) {
  if (!text || typeof WebSocket === 'undefined' || !crypto?.subtle) return null;
  const voice = opts.voice || EDGE_VOICES[lang] || EDGE_VOICES.en;
  const rate = opts.rate || '+0%';
  const pitch = opts.pitch || '+0Hz';
  const voiceName = `Microsoft Server Speech Text to Speech Voice (${voice.locale}, ${voice.name})`;

  let token;
  try { token = await secMsGecToken(); } catch { return null; }

  const url = `${WSS_BASE}?TrustedClientToken=${TRUSTED_TOKEN}&Sec-MS-GEC=${token}`
    + `&Sec-MS-GEC-Version=${GEC_VERSION}&ConnectionId=${uuid()}`;

  return new Promise((resolve) => {
    let ws;
    let done = false;
    const chunks = [];
    const finish = (result) => {
      if (done) return; done = true;
      try { ws && ws.close(); } catch {}
      resolve(result);
    };

    try { ws = new WebSocket(url); } catch { return resolve(null); }
    ws.binaryType = 'arraybuffer';

    const requestId = uuid();
    const stamp = () => new Date().toString();

    ws.onopen = () => {
      // 1) audio output config
      ws.send(`X-Timestamp:${stamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n`
        + `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"${OUTPUT_FORMAT}"}}}}`);
      // 2) the SSML to speak
      const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${voice.locale}'>`
        + `<voice name='${voiceName}'><prosody rate='${rate}' pitch='${pitch}'>${escapeXml(text)}</prosody></voice></speak>`;
      ws.send(`X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp()}\r\nPath:ssml\r\n\r\n${ssml}`);
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) {
          if (!chunks.length) return finish(null);
          blobToDataUrl(new Blob(chunks, { type: 'audio/mpeg' })).then(finish).catch(() => finish(null));
        }
      } else {
        const audio = audioPayload(ev.data);
        if (audio && audio.length) chunks.push(audio);
      }
    };
    const finishFromChunks = () => {
      if (!chunks.length) return finish(null);
      blobToDataUrl(new Blob(chunks, { type: 'audio/mpeg' })).then(finish).catch(() => finish(null));
    };
    ws.onerror = () => finish(null);
    ws.onclose = () => { if (!done) finishFromChunks(); }; // use audio if any arrived before close
    setTimeout(() => { if (!done) finishFromChunks(); }, 15000); // safety timeout
  });
}
