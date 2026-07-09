import { defineConfig } from 'vite';
import { edgeTTSNode, sanitizeVoice, sanitizeRate, sanitizePitch } from './server/edgeTTSNode.mjs';

const MAX_TTS_CHARS = 5000;      // one scene's narration is a few hundred chars; cap well above
const MAX_BODY_BYTES = 64 * 1024; // reject oversized payloads before they buffer unbounded

// Dev-server endpoint that speaks text with Microsoft Edge's free neural voices, SERVER-SIDE.
// The browser can't set the headers the service needs on a WebSocket, so it must go through Node
// here. Logs to the terminal so you can see exactly whether the good voice worked or fell back.
function edgeTtsPlugin() {
  return {
    name: 'edge-tts-endpoint',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/tts')) return next();
        let body = '', tooLarge = false;
        req.on('data', (c) => { body += c; if (body.length > MAX_BODY_BYTES) { tooLarge = true; req.destroy(); } });
        req.on('end', async () => {
          if (tooLarge) { res.statusCode = 413; return res.end('payload too large'); }
          let text = '', lang = 'en', voice = null, rate = null, pitch = null;
          try {
            const j = JSON.parse(body || '{}');
            text = j.text || ''; lang = j.lang || 'en'; voice = sanitizeVoice(j.voice); rate = sanitizeRate(j.rate); pitch = sanitizePitch(j.pitch);
          } catch {}
          if (!text) { res.statusCode = 400; return res.end('missing text'); }
          if (text.length > MAX_TTS_CHARS) { res.statusCode = 413; return res.end('text too long'); }
          const t0 = Date.now();
          try {
            const mp3 = await edgeTTSNode(text, lang, { ...(voice && { voice }), ...(rate && { rate }), ...(pitch && { pitch }) });
            res.setHeader('Content-Type', 'audio/mpeg');
            res.setHeader('Cache-Control', 'no-store');
            res.end(mp3);
            console.log(`[edge-tts] ✅ ${lang}${voice ? ` · ${voice.name}` : ''} · ${mp3.length} bytes · ${Date.now() - t0}ms · "${text.slice(0, 40)}…"`);
          } catch (e) {
            console.warn(`[edge-tts] ❌ ${e.message} — the browser will use its built-in (robotic) voice instead`);
            res.statusCode = 502; res.end(String(e.message || e));
          }
        });
      });
    },
  };
}

export default defineConfig({
  root: '.',
  plugins: [edgeTtsPlugin()],
  // Unit tests (vitest). Pure logic only — no browser/network — so the default node environment is
  // enough; individual files opt into happy-dom via a `@vitest-environment` comment when they need DOM.
  test: {
    include: ['test/**/*.test.js'],
    environment: 'node',
  },
  server: {
    // Honor an injected PORT (e.g. preview tooling) but default to 5173 for local dev.
    port: Number(process.env.PORT) || 5173,
    open: true,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
  },
});
