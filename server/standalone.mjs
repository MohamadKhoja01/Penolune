// Standalone production server for Penolune.
//
// The Edge neural-TTS endpoint (/api/tts) only exists inside the Vite DEV server, so a plain
// static deploy of dist/ would have NO voice. This tiny zero-dependency Node server fixes that:
// it serves the built app from dist/ AND exposes the same /api/tts endpoint — same origin, so no
// CORS needed — giving deployed builds the exact professional voice the dev server has.
//
//   npm run build && npm run serve      → open http://localhost:3939
//
// CORS is enabled too, so the endpoint can also be hosted separately and pointed at from a
// statically-hosted app via localStorage.tts_endpoint = 'https://your-host/api/tts'.

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { edgeTTSNode, sanitizeVoice, sanitizeRate, sanitizePitch } from './edgeTTSNode.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3939;
// A single scene's narration is a few hundred characters; cap well above that so legitimate use is
// never blocked, but a giant payload (accidental or abusive) is rejected before it reaches the
// synth. The request body is also capped while reading so a huge upload can't buffer unbounded.
const MAX_TTS_CHARS = 5000;
const MAX_BODY_BYTES = 64 * 1024;

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.ico': 'image/x-icon', '.webp': 'image/webp', '.webm': 'video/webm',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.map': 'application/json',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', (c) => {
      b += c;
      if (b.length > MAX_BODY_BYTES) { req.destroy(); reject(new Error('body too large')); }
    });
    req.on('end', () => resolve(b));
    req.on('error', reject);
  });
}

async function handleTTS(req, res) {
  let body;
  try { body = await readBody(req); }
  catch { res.writeHead(413, { 'Access-Control-Allow-Origin': '*' }); return res.end('payload too large'); }
  let text = '', lang = 'en', voice = null, rate = null, pitch = null;
  try {
    const j = JSON.parse(body || '{}');
    text = j.text || ''; lang = j.lang || 'en'; voice = sanitizeVoice(j.voice); rate = sanitizeRate(j.rate); pitch = sanitizePitch(j.pitch);
  } catch {}
  if (!text) { res.writeHead(400); return res.end('missing text'); }
  if (text.length > MAX_TTS_CHARS) { res.writeHead(413, { 'Access-Control-Allow-Origin': '*' }); return res.end('text too long'); }
  const t0 = Date.now();
  try {
    const mp3 = await edgeTTSNode(text, lang, { ...(voice && { voice }), ...(rate && { rate }), ...(pitch && { pitch }) });
    res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    res.end(mp3);
    console.log(`[edge-tts] ✅ ${lang}${voice ? ` · ${voice.name}` : ''} · ${mp3.length} bytes · ${Date.now() - t0}ms · "${text.slice(0, 40)}…"`);
  } catch (e) {
    console.warn(`[edge-tts] ❌ ${e.message}`);
    res.writeHead(502, { 'Access-Control-Allow-Origin': '*' });
    res.end(String(e.message || e));
  }
}

async function serveStatic(req, res) {
  // Map the URL to a file inside dist/, defaulting to index.html; block path traversal.
  let path = decodeURIComponent((req.url || '/').split('?')[0]);
  if (path === '/' || path === '') path = '/index.html';
  const filePath = normalize(join(DIST, path));
  if (!filePath.startsWith(DIST)) { res.writeHead(403); return res.end('forbidden'); }
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) throw new Error('dir');
    const data = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': MIME[extname(filePath).toLowerCase()] || 'application/octet-stream' });
    res.end(data);
  } catch {
    // Unknown path → serve index.html (single-page app), or a hint if the app isn't built yet.
    try {
      res.writeHead(200, { 'Content-Type': MIME['.html'] });
      res.end(await readFile(join(DIST, 'index.html')));
    } catch {
      res.writeHead(404, { 'Content-Type': MIME['.html'] });
      res.end('<h1>Penolune</h1><p>Build the app first: <code>npm run build</code></p>');
    }
  }
}

http.createServer(async (req, res) => {
  if (req.url && req.url.startsWith('/api/tts')) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      return res.end();
    }
    if (req.method === 'POST') return handleTTS(req, res);
    res.writeHead(405); return res.end('method not allowed');
  }
  return serveStatic(req, res);
}).listen(PORT, () => {
  console.log(`\n✍️  Penolune server → http://localhost:${PORT}`);
  console.log(`   Serving: ${DIST}`);
  console.log(`   Voice:   POST /api/tts  (Microsoft Edge neural TTS)\n`);
});
