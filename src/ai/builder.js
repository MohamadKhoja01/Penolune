// Builder engine to compile script.json into a complete Penolune project.
import { Project } from '../engine/project.js';
import { Scene } from '../engine/scene.js';
import { Element, elementShape, elementText } from '../engine/element.js';
import { fetchIcon, searchCombined, canonName, iconUrl } from '../data/online.js';
import { LIBRARY } from '../data/library.js';
import { applySceneLayout } from './layout.js';
import { edgeTTS } from './edgeTTS.js';
import { t } from '../ui/i18n.js';
import { translateArabicIcon } from '../data/arDict.js';
import { narrationWindows, naturalDrawTime } from './timing.js';
import { resolveVoice } from './voices.js';
import { completeJSON, VISION_PROVIDERS } from './providers.js';

// Convert a Blob to a base64 Data URL
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Generate high quality TTS Audio (returns Data URL or falls back to speech:).
// `voice` = { locale, name } — the narrator chosen for the WHOLE video (user pick or random).
// Pace: Arabic narration reads noticeably more naturally a touch slower (the older regional
// voices rush and it amplifies their robotic feel), so it defaults to -6%; any language can be
// overridden via localStorage.tts_rate (e.g. '-10%' / '+5%'). Timing stays perfectly in sync
// because the drawing schedule is built from the MEASURED audio duration downstream.
export async function generateVoiceoverAudio(text, lang, voice = null) {
  const provider = localStorage.getItem('ai_provider') || 'gemini';
  const apiKey = localStorage.getItem('ai_apikey') || '';
  
  const voiceRate = voice && voice.rate ? voice.rate : (lang === 'ar' ? '-6%' : '+0%');
  const rate = localStorage.getItem('tts_rate') || voiceRate;
  
  const voicePitch = voice && voice.pitch ? voice.pitch : '+0Hz';
  const pitch = localStorage.getItem('tts_pitch') || voicePitch;

  // 0) Microsoft Edge neural TTS — free, no key, natural voices, returns a real MP3.
  if (localStorage.getItem('tts_disable_edge') !== '1') {
    // 0a) Preferred: a SERVER-SIDE endpoint does it where the required headers can be set — this is
    //     what actually works. Same origin by default: the Vite dev server AND the production
    //     standalone server (server/standalone.mjs) both expose /api/tts. If the app is hosted
    //     statically elsewhere, point it at a running TTS server via
    //     localStorage.tts_endpoint = 'https://your-host/api/tts'. Watch for [edge-tts] logs.
    const ttsEndpoint = (typeof localStorage !== 'undefined' && localStorage.getItem('tts_endpoint')) || '/api/tts';
    try {
      const resp = await fetch(ttsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang, voice, rate, pitch }),
      });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob && blob.size > 0) return await blobToDataUrl(blob);
      }
    } catch (e) { /* no dev server (static build) → try the browser path below */ }

    // 0b) Fallback: try Edge directly from the browser (works only where the WS isn't blocked).
    try {
      const url = await edgeTTS(text, lang, { rate, pitch, ...(voice && { voice }) });
      if (url) return url;
    } catch (e) {
      console.warn('Edge TTS unavailable, trying next provider:', e);
    }
  }

  if (provider === 'openai' && apiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'tts-1',
          input: text,
          voice: 'alloy'
        })
      });
      if (response.ok) {
        const blob = await response.blob();
        return await blobToDataUrl(blob);
      }
    } catch (e) {
      console.warn('Failed to generate OpenAI TTS, trying StreamElements:', e);
    }
  }

  // No neural voice available (dev-server proxy unreachable AND no OpenAI key). Return null so the
  // scene is built WITHOUT narration audio — the app NEVER falls back to the browser's robotic
  // ("Google") voice. Timing still comes from a text-based estimate downstream. The real neural
  // voice returns automatically as soon as /api/tts (dev server) or an OpenAI key is available.
  // (StreamElements/Polly was removed — it now returns 401, i.e. it's dead.)
  return null;
}

// translateArabicIcon + its Arabic→English icon dictionary live in src/data/arDict.js now,
// shared with the manual library search (imported at the top of this file).

// Clean and normalize multi-word queries to their canonical single-word keywords.
// This prevents bad icons when the LLM outputs descriptive phrases (like "growth chart" or "red car")
export function normalizeIconQuery(query) {
  let q = String(query || '').toLowerCase().trim().replace(/[-_]+/g, ' ');
  
  // Map common multi-word phrases to canonical single keywords
  const phraseMap = {
    'growth chart': 'chart',
    'bar chart': 'chart',
    'pie chart': 'chart',
    'bar graph': 'chart',
    'saving money': 'piggy',
    'credit card': 'card',
    'money bag': 'money-bag',
    'light bulb': 'lightbulb',
    'graduation cap': 'graduation-cap',
    'test tube': 'test-tube',
    'speech bubble': 'message',
    'chat bubble': 'message',
    'magnifying glass': 'magnifier',
    'alarm clock': 'clock',
    'world map': 'map',
    'trending up': 'chart',
    'trending down': 'chart-down',
    'artificial intelligence': 'robot',
    'digital technology': 'laptop'
  };

  if (phraseMap[q]) return phraseMap[q];

  // If it still has spaces, extract the last word as the primary noun
  if (q.includes(' ')) {
    const words = q.split(/\s+/);
    return words[words.length - 1];
  }

  return q.replace(/\s+/g, '-');
}

// Score how literally an icon id's NAME matches a search query, so we can pick the most exact
// drawing (e.g. "clock" over "clock-hour-4", "stethoscope" over "heart-rate-monitor") instead
// of blindly trusting the search engine's first hit. Higher = better match; 0 = no name overlap
// (which is fine — a semantic hit like email→envelope scores 0 and is handled by the caller).
function iconNameScore(id, query) {
  const name = String(id).split(':').pop().toLowerCase().trim().replace(/\s+/g, '-');
  const q = String(query).toLowerCase().trim().replace(/\s+/g, '-');
  if (!q || !name) return 0;
  const qWords = q.split(/-+/).filter(Boolean);
  const nWords = name.split(/-+/).filter(Boolean);
  if (name === q) return 100;                                                  // exact
  if (nWords.length === 1 && qWords.length === 1 && nWords[0] === qWords[0]) return 92; // exact base
  if (name.startsWith(q + '-')) return 82;                                     // "clock-…" for "clock"
  const nSet = new Set(nWords);
  if (qWords.every(w => nSet.has(w))) return 74 - Math.min(20, (nWords.length - qWords.length) * 4);
  const overlap = qWords.filter(w => nSet.has(w)).length;
  if (overlap > 0) return 30 + overlap * 8;                                    // partial word overlap
  if (qWords[0].length >= 3 && nSet.has(qWords[0])) return 15;                 // loose fallback
  return 0;
}

// ── Smart icon vocabulary ────────────────────────────────────────────────────────────────────
// Top whiteboard / explainer creators lean on two visual registers: vivid full-COLOUR emoji art
// for concrete, instantly-recognizable OBJECTS (an apple, a rocket, a trophy), and clean monochrome
// LINE icons for abstract concepts (strategy, security, growth). We resolve accordingly so the AI's
// output looks like a polished modern explainer rather than a flat sheet of grey line icons.

// Concrete nouns that read best in colour. key = normalized keyword → Iconify emoji SEARCH term,
// each verified against the live API to resolve to a crisp `fluent-emoji-flat` glyph. Some need a
// specific term (car→"automobile" because bare "car" resolves to a tram; moon→"crescent moon"
// because bare "moon" resolves to the invisible new-moon; diamond→"gem stone" not the ♦ card suit).
const COLOR_OBJECTS = {
  // food & drink
  apple: 'red apple', orange: 'tangerine', banana: 'banana', grapes: 'grapes', strawberry: 'strawberry',
  pizza: 'pizza', burger: 'hamburger', bread: 'bread', cheese: 'cheese', egg: 'egg', cake: 'shortcake',
  coffee: 'hot beverage', tea: 'teacup', milk: 'glass of milk', water: 'droplet',
  // animals & nature
  dog: 'dog face', cat: 'cat face', bird: 'bird', fish: 'fish', lion: 'lion', horse: 'horse face',
  tree: 'deciduous tree', plant: 'seedling', sprout: 'seedling', flower: 'blossom', rose: 'rose',
  leaf: 'leaf fluttering',
  // sky & weather
  sun: 'sun', moon: 'crescent moon', star: 'glowing star', cloud: 'cloud', rain: 'cloud with rain',
  snow: 'snowflake', snowflake: 'snowflake', rainbow: 'rainbow',
  earth: 'globe showing europe-africa', globe: 'globe with meridians', world: 'globe with meridians',
  // transport
  car: 'automobile', bus: 'bus', train: 'train', airplane: 'airplane', plane: 'airplane',
  rocket: 'rocket', ship: 'ship', bike: 'bicycle', bicycle: 'bicycle', truck: 'delivery truck',
  // everyday objects
  book: 'blue book', notebook: 'notebook', pencil: 'pencil', pen: 'pen', paperclip: 'paperclip',
  trophy: 'trophy', medal: 'sports medal', gift: 'wrapped gift', key: 'key', lock: 'locked',
  bell: 'bell', camera: 'camera', phone: 'mobile phone', laptop: 'laptop', lightbulb: 'light bulb',
  bulb: 'light bulb', battery: 'battery', magnet: 'magnet', hammer: 'hammer', wrench: 'wrench',
  gear: 'gear', shield: 'shield', map: 'world map', compass: 'compass', crown: 'crown',
  diamond: 'gem stone', gem: 'gem stone', clock: 'alarm clock', calendar: 'calendar',
  envelope: 'envelope', megaphone: 'megaphone', cart: 'shopping cart', package: 'package',
  puzzle: 'puzzle piece', magnifier: 'magnifying glass tilted left',
  // money
  'money-bag': 'money bag', coin: 'coin', cash: 'dollar banknote', card: 'credit card',
  'money-wings': 'money with wings', piggy: 'pig',
  // science & health
  microscope: 'microscope', telescope: 'telescope', 'test-tube': 'test tube', dna: 'dna', pill: 'pill',
  syringe: 'syringe', stethoscope: 'stethoscope', heart: 'red heart', brain: 'brain', fire: 'fire',
  // learning, symbols & data
  handshake: 'handshake', 'graduation-cap': 'graduation cap', chart: 'chart increasing',
  'chart-down': 'chart decreasing',
  // emotions & moments
  cry: 'crying face', party: 'party popper',
};

// Normalize the many ways the AI (or the Arabic dictionary) can phrase a concept onto ONE canonical
// keyword that actually resolves. Multi-word/descriptive queries mostly return nothing on Iconify
// (verified: "growth chart", "teamwork", "magnifier", "speech bubble" → no results), so we collapse
// them to a single reliable keyword — the target is either a COLOR_OBJECTS key (→ colour) or a clean
// line keyword (→ monochrome). This is the biggest lever on "did the AI pick a good drawing".
const ICON_ALIASES = {
  // ideas / goals / success
  idea: 'lightbulb', innovation: 'lightbulb', creativity: 'lightbulb', inspiration: 'lightbulb',
  solution: 'lightbulb', goal: 'target', objective: 'target', mission: 'target', focus: 'target',
  bullseye: 'target', aim: 'target', strategy: 'target', success: 'trophy', achievement: 'trophy',
  win: 'trophy', winner: 'trophy', award: 'medal', reward: 'gift', bonus: 'gift',
  // money / business
  money: 'money-bag', cash: 'money-bag', finance: 'money-bag', funding: 'money-bag',
  profit: 'money-wings', revenue: 'money-wings', income: 'money-wings', savings: 'piggy',
  budget: 'wallet', deal: 'handshake', agreement: 'handshake', partnership: 'handshake',
  contract: 'handshake', teamwork: 'handshake', collaboration: 'handshake',
  growth: 'chart', 'growth-chart': 'chart', 'bar-chart': 'chart', 'bar-graph': 'chart', graph: 'chart',
  analytics: 'chart', statistics: 'chart', stats: 'chart', report: 'chart', decline: 'chart-down',
  loss: 'chart-down',
  // time / planning
  time: 'clock', deadline: 'clock', schedule: 'calendar', date: 'calendar', appointment: 'calendar',
  plan: 'clipboard', planning: 'clipboard', checklist: 'clipboard', roadmap: 'map', steps: 'footprints',
  process: 'gear', workflow: 'gear', // gear reads as "mechanism/process"
  // communication
  email: 'envelope', mail: 'envelope', message: 'envelope', 'speech-bubble': 'message',
  'chat-bubble': 'message', chat: 'message', conversation: 'message', comment: 'message',
  notification: 'bell', alert: 'bell', announcement: 'megaphone', marketing: 'megaphone',
  advertising: 'megaphone', promotion: 'megaphone',
  // security
  security: 'shield', protection: 'shield', safety: 'shield', trust: 'shield', privacy: 'lock',
  password: 'key', access: 'key',
  // knowledge / education
  education: 'graduation-cap', university: 'graduation-cap', degree: 'graduation-cap',
  learning: 'book', study: 'book', knowledge: 'book', reading: 'book', course: 'book',
  research: 'magnifier', 'magnifying-glass': 'magnifier', loupe: 'magnifier', search: 'magnifier',
  analysis: 'magnifier', science: 'microscope', experiment: 'test-tube', biology: 'dna',
  medicine: 'pill', health: 'heart', doctor: 'stethoscope', // wellbeing
  // technology
  technology: 'laptop', tech: 'laptop', computer: 'laptop', software: 'laptop', coding: 'laptop',
  code: 'laptop', programming: 'laptop', ai: 'robot', 'artificial-intelligence': 'robot',
  robot: 'robot', data: 'database', internet: 'globe', web: 'globe', online: 'globe',
  network: 'globe', connection: 'globe', wifi: 'wifi', app: 'mobile', mobile: 'phone',
  smartphone: 'phone', digital: 'laptop',
  // commerce / logistics
  shopping: 'cart', ecommerce: 'cart', purchase: 'cart', buy: 'cart', store: 'store', shop: 'store',
  product: 'package', delivery: 'truck', shipping: 'truck', logistics: 'truck', order: 'package',
  // travel / place
  travel: 'airplane', trip: 'airplane', vacation: 'airplane', flight: 'airplane',
  transport: 'car', vehicle: 'car', location: 'map', place: 'map', direction: 'compass',
  navigation: 'compass', explore: 'compass',
  // energy / nature
  energy: 'fire', power: 'fire', heat: 'fire', electricity: 'fire', nature: 'tree', environment: 'tree',
  ecology: 'tree', green: 'tree', weather: 'sun', sunny: 'sun', day: 'sun', night: 'moon',
  storm: 'cloud', water: 'water', ocean: 'water', sea: 'water',
  // tools / making
  tool: 'wrench', tools: 'wrench', repair: 'wrench', fix: 'wrench', maintenance: 'wrench',
  build: 'hammer', construction: 'hammer', develop: 'hammer', cog: 'gear', cogs: 'gear',
  settings: 'gear', configuration: 'gear',
  // leadership / value
  leadership: 'crown', leader: 'crown', king: 'crown', vip: 'crown', quality: 'diamond',
  premium: 'diamond', value: 'diamond', luxury: 'diamond',
  // problems / status (these stay as clean line icons — no colour emoji)
  problem: 'alert-triangle', warning: 'alert-triangle', danger: 'alert-triangle', risk: 'alert-triangle',
  error: 'x', question: 'help-circle', answer: 'check', task: 'check', done: 'check', complete: 'check',
  // emotions / people (concrete → colour emoji)
  happy: 'smile', happiness: 'smile', joy: 'smile', smile: 'smile', sad: 'cry', unhappy: 'cry',
  love: 'heart', like: 'heart', favorite: 'star', celebrate: 'party', celebration: 'party',
  customer: 'user', client: 'user', audience: 'users', people: 'users', team: 'users',
  community: 'users', social: 'users', meeting: 'users', presentation: 'chart',
  // finance (extended)
  investment: 'chart', invest: 'chart', bank: 'building', banking: 'building', loan: 'money-bag',
  coin: 'coins', currency: 'coins', tax: 'coins', payment: 'card', card: 'card', discount: 'gift',
  sale: 'money-bag', sales: 'chart', economy: 'chart', trade: 'handshake',
  // health / wellbeing (extended)
  hospital: 'building', clinic: 'stethoscope', vaccine: 'syringe', injection: 'syringe',
  fitness: 'heart', exercise: 'heart', workout: 'heart', wellness: 'heart', nutrition: 'apple',
  virus: 'virus', disease: 'virus', medical: 'stethoscope', pharmacy: 'pill',
  // sustainability / nature (extended)
  recycle: 'recycle', recycling: 'recycle', sustainability: 'leaf', sustainable: 'leaf',
  eco: 'leaf', 'eco-friendly': 'leaf', solar: 'sun', renewable: 'leaf', climate: 'globe',
  earth: 'globe', planet: 'globe', ocean: 'water', forest: 'tree', garden: 'plant',
  // actions / verbs
  grow: 'chart', launch: 'rocket', start: 'rocket', begin: 'rocket', share: 'megaphone',
  connect: 'globe', support: 'handshake', help: 'handshake', protect: 'shield', teach: 'graduation-cap',
  learn: 'book', create: 'lightbulb', design: 'lightbulb', innovate: 'lightbulb', build: 'hammer',
  save: 'piggy', deliver: 'truck', ship: 'truck', measure: 'chart', analyze: 'magnifier',
  discover: 'magnifier', explore: 'compass', navigate: 'compass', improve: 'chart', optimize: 'gear',
  automate: 'robot', scale: 'chart', boost: 'rocket', accelerate: 'rocket', achieve: 'trophy',
};

// Sets kept OUT of AI scenes (browsable in the library, but their names are brand/product names
// that collide with real words — "logos:lighthouse" is the Google audit tool, not a lighthouse).
const AI_COLOR_EXCLUDE = /^(logos|devicon|skill-icons|vscode-icons|material-icon-theme|catppuccin|gcp|cryptocurrency-color|selfhst|token-branded):/;
const AI_LINE_EXCLUDE = /^(arcticons|simple-icons|cbi|token|streamline-logos|fa6-brands|fa7-brands|brandico|entypo-social):/;

// ── AI drawing choice ────────────────────────────────────────────────────────────────────────
// Instead of trusting keyword scoring alone, we show the SAME model that wrote the script the
// REAL candidate drawings available for each icon element (by id — the name after ":" describes
// the artwork) and let it pick the one that best illustrates that element's idea in the
// narration. Keyword scoring remains the ranked fallback whenever the model is unavailable,
// times out, or answers with something not on the candidate list.

// Gather a shortlist of fetchable candidate drawings for one icon element: colour + line results
// for the AI's keyword and for the label, brand sets excluded, already-used drawings excluded,
// ordered by literal name match so the strongest matches lead the list the model reads.
async function gatherIconCandidates(iconQuery, labelQuery, isIconUsed) {
  const norm = (q) => {
    q = String(q || '').toLowerCase().trim();
    return (!q.startsWith('fluent-emoji-flat:') && ICON_ALIASES[q]) || q;
  };
  const queries = [...new Set([norm(iconQuery), norm(labelQuery)].filter(Boolean))];
  const out = new Map();
  const style = (typeof localStorage !== 'undefined' && localStorage.getItem('ai_visual_style')) || 'mixed';
  
  for (const q of queries) {
    if (q.length < 2) continue;
    const emojiQ = COLOR_OBJECTS[q] || q;
    
    const fetchColor = style === 'mixed' || style === 'color';
    const fetchLine = style === 'mixed' || style === 'line';

    const [colorIds, lineIds] = await Promise.all([
      fetchColor ? searchCombined(emojiQ, 'color', 20).catch(() => []) : Promise.resolve([]),
      fetchLine ? searchCombined(q, 'line', 20).catch(() => []) : Promise.resolve([]),
    ]);

    if (fetchColor) {
      for (const id of colorIds) {
        if (!AI_COLOR_EXCLUDE.test(id) && !isIconUsed(id) && !out.has(id)) {
          out.set(id, { id, kind: 'color', score: iconNameScore(id, emojiQ) });
        }
      }
    }
    if (fetchLine) {
      for (const id of lineIds) {
        if (!AI_LINE_EXCLUDE.test(id) && !isIconUsed(id) && !out.has(id)) {
          out.set(id, { id, kind: 'line', score: iconNameScore(id, q) });
        }
      }
    }
  }
  return [...out.values()].sort((a, b) => b.score - a.score).slice(0, 14);
}

// Render one candidate drawing to a small PNG data URL so a vision model can actually SEE the
// artwork it is choosing between (names lie: "clock-hour-4" and "alarm clock" read alike but
// look completely different). White background = how it will sit on the whiteboard. Returns
// null on any failure — the candidate then competes by name only.
async function iconThumb(id, kind) {
  try {
    const svg = await (await fetch(iconUrl(id, kind, kind === 'line' ? '#1f2933' : null))).text();
    const blobUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = blobUrl; });
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 64, 64);
      const s = Math.min(64 / (img.width || 64), 64 / (img.height || 64));
      const w = (img.width || 64) * s, h = (img.height || 64) * s;
      g.drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h);
      return c.toDataURL('image/png');
    } finally { URL.revokeObjectURL(blobUrl); }
  } catch { return null; }
}

// One small LLM call per scene: narration + each element's concept/label/candidates in, a map
// { "<element index>": "<chosen icon id>" } out. On vision-capable providers (Gemini, OpenAI,
// Claude) every candidate is attached as an actual IMAGE, so the model judges the artwork with
// its eyes, not by guessing from the file name. Any failure returns {} — the builder silently
// falls back to keyword scoring, so this can never break a build.
async function aiPickIcons(projectTitle, sceneNarration, iconRequests) {
  if (!iconRequests.length) return {};
  const provider = localStorage.getItem('ai_provider') || 'gemini';
  const apiKey = localStorage.getItem('ai_apikey') || '';
  if (!apiKey && provider !== 'custom') return {};

  // Vision: cap candidates per element and rasterize them in parallel. A candidate whose
  // thumbnail fails to render is still listed by name.
  const vision = VISION_PROVIDERS.has(provider);
  const reqs = vision
    ? iconRequests.map((r) => ({ ...r, candidates: r.candidates.slice(0, 6) }))
    : iconRequests;
  let images = [];
  if (vision) {
    const jobs = reqs.flatMap((r) => r.candidates.map(async (c) => {
      const png = await iconThumb(c.id, c.kind);
      return png ? { label: `Element ${r.eIndex} — candidate "${c.id}":`, dataUrl: png } : null;
    }));
    images = (await Promise.all(jobs)).filter(Boolean);
  }

  const system =
    `You are the visual director of a whiteboard explainer video.
Your task is to select the absolute best drawing (icon) for each visual element in the scene.

Overall video topic/title: "${projectTitle}"
Scene voiceover narration: "${sceneNarration}"

For each element, you receive:
1. The element index
2. Its concept keyword (English)
3. Its on-board label (often in the video's language, e.g. Arabic)
4. A list of available candidate icon IDs (e.g. "fluent-emoji-flat:toothbrush").
${images.length ? 'You are also provided with the actual image of each candidate so you can SEE the artwork.' : 'The part after ":" in the candidate ID names the artwork (e.g. "flat:toothbrush" is a toothbrush).'}

CRITICAL GUIDELINES FOR THE BEST MATCH:
1. CONTEXTUAL ACCURACY: Choose the drawing that fits the specific sentence and meaning spoken in the narration and the element's label under the overall topic "${projectTitle}".
   - Example: If the topic is "dental health" and the concept is "brush", pick a toothbrush, NOT a paintbrush.
   - Example: If the label says "احمِ حسابك" (Protect your account) and the candidate has "shield" or "key", choose those over general objects.
2. VISUAL QUALITY: Choose drawings that are clean, instantly recognizable, and represent the exact concrete thing. Avoid drawings that are visually confusing, messy, or overly detailed.
3. CONCRETE VS ABSTRACT: Prefer vivid full-color emoji art for concrete objects (e.g., rocket, apple, gear) and clean line icons for abstract symbols (e.g., strategy, network).
4. AESTHETIC HARMONY & RELEVANCE: Prefer high-quality curated sets. For line icons, prioritize 'tabler', 'lucide', or 'ph' (Phosphor) sets. For color drawings, prioritize 'fluent-emoji-flat' or 'flat-color-icons'. Avoid selecting ugly or generic glyphs.
5. MEANINGFUL METAPHORS: Choose the candidate that best captures the metaphorical or symbolic essence of the sentence (e.g., "growth" -> chart/sprout, "protection" -> shield, "time management" -> clock/calendar).
6. UNIQUE PICKS: You MUST choose only from the given candidates. Every element in the scene must get a DIFFERENT drawing. If no candidate fits at all, use "none".

Return ONLY JSON format: {"picks": {"<element index>": "<chosen icon id or none>"}}.`;

  const user = JSON.stringify({
    projectTitle,
    sceneNarration,
    elements: reqs.map((r) => ({
      index: r.eIndex,
      concept: r.keyword,
      label: r.label,
      candidates: r.candidates.map((c) => c.id),
    })),
  });
  try {
    const out = await completeJSON({
      provider, apiKey,
      model: localStorage.getItem('ai_model') || undefined,
      customEndpoint: localStorage.getItem('ai_custom_endpoint') || '',
      system, user, images,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined,
    });
    return (out && out.picks) || {};
  } catch (e) {
    console.warn('[ai-icons] drawing choice failed, using keyword scoring:', e?.message || e);
    return {};
  }
}

export async function buildProject(scriptJson, onProgress) {
  const lang = scriptJson.lang || 'en';
  const rtl = lang === 'ar'; // Arabic is right-to-left
  const dir = rtl ? 'rtl' : 'ltr';

  // 1. Initialize project options (Full HD by default)
  const projectData = {
    name: scriptJson.title || t('newAiProject'),
    width: scriptJson.width || 1920,
    height: scriptJson.height || 1080,
    fps: scriptJson.fps || 30,
    autoZoom: true, // Enable camera zoom-on-draw by default for AI projects
    scenes: []
  };

  const scenes = scriptJson.scenes || [];
  const totalSteps = scenes.length * 3; // Estimate progress steps
  let currentStep = 0;

  // Pick the narrator ONCE for the whole video: the user's saved voice if it matches the video's
  // language, otherwise a random male/female voice of that language ('random' is the default) —
  // chosen here (not per scene) so every scene is spoken by the same person.
  const narratorVoice = resolveVoice(lang, localStorage.getItem('tts_voice') || 'random');
  console.log(`[tts] narrator: ${narratorVoice.locale} ${narratorVoice.name}`);

  // Count scenes whose narration produced NO audio (no TTS server + no key) so the caller can warn
  // the user their video is partly silent instead of leaving them to wonder why it's quiet.
  let silentScenes = 0;

  // Track used icons across the ENTIRE video to prevent duplicates. We dedupe by a CANONICAL
  // key (not the raw id), so two look-alike icons from different sets — e.g. "tabler:sparkles"
  // and "lucide:sparkles" — count as the SAME drawing and are never used twice in the video.
  const usedIcons = new Set();
  const usedCanon = new Set();
  const canonKeyOf = (nameOrId) => {
    let raw = String(nameOrId || '').split(':').pop().toLowerCase().trim();
    raw = canonName(raw);
    raw = raw.replace(/-(outline|filled|fill|line|solid|bold|duotone|twotone|alt|o|\d+)$/g, '');
    if (raw.length > 4) raw = raw.replace(/s$/, ''); // crude singularize: sparkles ≈ sparkle
    return raw;
  };
  const isIconUsed = (nameOrId) => {
    if (usedIcons.has(nameOrId)) return true;
    const canon = canonKeyOf(nameOrId);
    if (usedCanon.has(canon)) return true;

    // Check if the canonical name shares any meaningful word (length >= 3)
    // with any already used canonical name. This prevents using e.g., "red-apple"
    // and "apple", or "alarm-clock" and "clock", while allowing "car" and "card".
    const getWords = (k) => k.split(/[-_]+/).filter(w => w.length >= 3);
    const newWords = getWords(canon);
    
    for (const u of usedCanon) {
      const uWords = getWords(u);
      for (const nw of newWords) {
        if (uWords.includes(nw)) return true;
      }
    }
    return false;
  };
  const markIconUsed = (nameOrId) => { usedIcons.add(nameOrId); usedCanon.add(canonKeyOf(nameOrId)); };
  // Fallback alternatives when an icon is repeated
  // Descriptive fallback keywords for each concept — the words that DESCRIBE the same drawing. When
  // the AI's first keyword can't be resolved to a clean icon, these are tried in order (accuracy
  // first), so a concept almost always lands on a fitting drawing. This is pure vocabulary data: it
  // only widens what each keyword can MATCH — the fetch/scoring rules downstream are unchanged.
  const iconAlternatives = {
    // ── abstract concepts ──
    'lightbulb': ['lamp', 'idea', 'sparkle', 'sun', 'flash', 'candle'],
    'gear': ['cog', 'settings', 'wrench', 'tool', 'hammer', 'mechanism'],
    'book': ['notebook', 'library', 'bookmark', 'file-text', 'scroll', 'reading'],
    'star': ['sparkle', 'award', 'medal', 'diamond', 'crown', 'favorite'],
    'chart': ['bar-chart', 'pie-chart', 'trending-up', 'graph', 'analytics', 'statistics'],
    'target': ['crosshair', 'bullseye', 'focus', 'scope', 'aim', 'dartboard'],
    'rocket': ['plane', 'jet', 'shuttle', 'satellite', 'launch', 'startup'],
    'brain': ['mind', 'head', 'neuron', 'think', 'puzzle', 'psychology'],
    'heart': ['love', 'pulse', 'heartbeat', 'care', 'health', 'like'],
    'globe': ['world', 'earth', 'map', 'compass', 'atlas', 'planet'],
    'shield': ['lock', 'key', 'security', 'guard', 'armor', 'protection'],
    'clock': ['timer', 'hourglass', 'watch', 'alarm', 'calendar', 'stopwatch'],
    'cloud': ['weather', 'sky', 'fog', 'mist', 'atmosphere', 'storage'],
    'fire': ['flame', 'hot', 'blaze', 'ember', 'torch', 'energy'],
    'tree': ['plant', 'leaf', 'flower', 'sprout', 'forest', 'nature'],
    'user': ['person', 'people', 'group', 'team', 'community', 'profile'],
    'check': ['checkmark', 'tick', 'verified', 'approved', 'done', 'success'],
    'arrow': ['chevron', 'pointer', 'direction', 'cursor', 'navigate', 'right'],
    'circle': ['ring', 'dot', 'sphere', 'oval', 'round', 'disc'],
    'rect': ['square', 'box', 'frame', 'card', 'panel', 'rectangle'],
    // ── business / money ──
    'money-bag': ['money', 'cash', 'coins', 'dollar', 'wallet', 'savings'],
    'money-wings': ['profit', 'revenue', 'income', 'money-bag', 'coins', 'growth'],
    'wallet': ['budget', 'money', 'purse', 'cash', 'card', 'coins'],
    'coins': ['money', 'cash', 'currency', 'dollar', 'change', 'savings'],
    'handshake': ['deal', 'agreement', 'partnership', 'teamwork', 'collaboration', 'trust'],
    'chart-down': ['decline', 'loss', 'trending-down', 'drop', 'crash', 'chart'],
    'briefcase': ['work', 'business', 'job', 'office', 'career', 'portfolio'],
    'building': ['office', 'company', 'tower', 'city', 'bank', 'factory'],
    'trophy': ['award', 'winner', 'cup', 'prize', 'champion', 'medal'],
    'medal': ['award', 'badge', 'prize', 'honor', 'winner', 'star'],
    'gift': ['present', 'reward', 'box', 'surprise', 'bonus', 'giftbox'],
    'crown': ['king', 'leader', 'royal', 'vip', 'premium', 'winner'],
    'diamond': ['gem', 'jewel', 'quality', 'premium', 'luxury', 'value'],
    // ── time / planning ──
    'calendar': ['schedule', 'date', 'appointment', 'event', 'planner', 'agenda'],
    'clipboard': ['plan', 'checklist', 'list', 'tasks', 'notes', 'survey'],
    'map': ['location', 'route', 'roadmap', 'navigation', 'atlas', 'journey'],
    'footprints': ['steps', 'path', 'walk', 'journey', 'progress', 'trail'],
    'compass': ['direction', 'navigation', 'explore', 'guide', 'orientation', 'north'],
    // ── communication ──
    'envelope': ['email', 'mail', 'message', 'letter', 'inbox', 'contact'],
    'message': ['chat', 'comment', 'speech-bubble', 'conversation', 'talk', 'reply'],
    'bell': ['notification', 'alert', 'reminder', 'ring', 'alarm', 'notice'],
    'megaphone': ['announcement', 'marketing', 'promotion', 'advertising', 'broadcast', 'shout'],
    'phone': ['mobile', 'smartphone', 'call', 'contact', 'telephone', 'device'],
    // ── knowledge / science ──
    'graduation-cap': ['education', 'university', 'degree', 'school', 'learning', 'academic'],
    'magnifier': ['search', 'research', 'analysis', 'find', 'zoom', 'inspect'],
    'microscope': ['science', 'lab', 'research', 'biology', 'experiment', 'analysis'],
    'test-tube': ['experiment', 'lab', 'chemistry', 'science', 'sample', 'research'],
    'dna': ['biology', 'genetics', 'gene', 'science', 'helix', 'life'],
    'pill': ['medicine', 'drug', 'medication', 'health', 'pharmacy', 'capsule'],
    'stethoscope': ['doctor', 'medical', 'health', 'checkup', 'clinic', 'nurse'],
    // ── technology ──
    'laptop': ['computer', 'technology', 'tech', 'software', 'coding', 'device'],
    'robot': ['ai', 'artificial-intelligence', 'automation', 'bot', 'android', 'machine'],
    'database': ['data', 'server', 'storage', 'records', 'archive', 'backup'],
    'wifi': ['internet', 'network', 'connection', 'signal', 'wireless', 'online'],
    'code': ['coding', 'programming', 'developer', 'software', 'script', 'terminal'],
    // ── commerce / logistics ──
    'cart': ['shopping', 'ecommerce', 'buy', 'purchase', 'basket', 'checkout'],
    'package': ['product', 'box', 'parcel', 'order', 'delivery', 'shipment'],
    'truck': ['delivery', 'shipping', 'logistics', 'transport', 'freight', 'cargo'],
    'store': ['shop', 'market', 'retail', 'shopping', 'business', 'boutique'],
    // ── travel / nature ──
    'airplane': ['travel', 'flight', 'trip', 'plane', 'journey', 'vacation'],
    'car': ['vehicle', 'transport', 'automobile', 'drive', 'traffic', 'road'],
    'sun': ['sunny', 'day', 'weather', 'light', 'summer', 'bright'],
    'moon': ['night', 'sleep', 'dark', 'evening', 'lunar', 'crescent'],
    'water': ['ocean', 'sea', 'drop', 'liquid', 'wave', 'rain'],
    'leaf': ['nature', 'plant', 'eco', 'green', 'environment', 'growth'],
    // ── tools / making ──
    'wrench': ['tool', 'repair', 'fix', 'maintenance', 'settings', 'mechanic'],
    'hammer': ['build', 'construction', 'develop', 'tool', 'craft', 'nail'],
    'key': ['password', 'access', 'unlock', 'security', 'login', 'secret'],
    'lock': ['security', 'privacy', 'protect', 'safe', 'locked', 'password'],
    // ── status / feedback ──
    'alert-triangle': ['warning', 'danger', 'risk', 'caution', 'problem', 'hazard'],
    'help-circle': ['question', 'help', 'faq', 'support', 'ask', 'info'],
    'x': ['error', 'wrong', 'fail', 'cancel', 'close', 'no'],
  };

  const updateProgress = (msg) => {
    currentStep++;
    if (onProgress) {
      onProgress(Math.min(100, Math.round((currentStep / totalSteps) * 100)), msg);
    }
  };

  // 2. Process each scene
  for (let sIndex = 0; sIndex < scenes.length; sIndex++) {
    const sc = scenes[sIndex];
    updateProgress(t('processingScene', { n: sIndex + 1 }));

    const sceneData = {
      name: sc.name || t('sceneLabel', { n: sIndex + 1 }),
      background: sc.background || '#ffffff',
      layout: sc.layout || 'split',
      narration: sc.narration || '',
      elements: [],
      index: sIndex
    };

    // A. Generate voiceover and get duration
    let voiceDuration = 5.0; // Default fallback
    if (sc.narration) {
      updateProgress(t('generatingVoiceover', { n: sIndex + 1 }) + (rtl ? ' (جاري الاتصال بخادم الصوت...)' : ' (connecting to TTS server...)'));
      const ttsUrl = await generateVoiceoverAudio(sc.narration, lang, narratorVoice);
      if (ttsUrl) {
        updateProgress(t('generatingVoiceover', { n: sIndex + 1 }) + (rtl ? ' (جاري قياس طول المقطع الصوتي...)' : ' (measuring voiceover length...)'));
        voiceDuration = await getAudioDuration(ttsUrl, sc.narration, lang);
        sceneData.audio = {
          name: t('narrationAudioName', { n: sIndex + 1 }),
          src: ttsUrl,
          volume: 1.0,
          duration: voiceDuration, // measured length — used for subtitle (SRT) timing
        };
      } else {
        // No neural voice this run → silent scene (never robotic). Keep timing from the text.
        voiceDuration = estimateSpeechDuration(sc.narration, lang);
        silentScenes++;
      }
    }

    // B0. AI drawing choice: collect the real candidate drawings for every icon element in this
    // scene, then ask the configured model (reading the narration) to pick the best one for each.
    // The picks are validated against the candidate lists; anything missing falls back to the
    // keyword-scoring resolution below, so builds never depend on this call succeeding.
    const elementsData = sc.elements || [];
    updateProgress(t('processingScene', { n: sIndex + 1 }) + (rtl ? ' (جاري البحث عن الرسوم والمشاهد...)' : ' (matching elements and visual assets...)'));
    const iconRequests = [];
    // Without a usable model there is no one to ask — skip the candidate gathering entirely.
    const canAskAI = !!localStorage.getItem('ai_apikey') || (localStorage.getItem('ai_provider') || 'gemini') === 'custom';
    // Gather candidate drawings for EVERY icon element in this scene in parallel — the searches are
    // independent (no icon is marked used until the sequential resolution below), so parallelizing
    // just overlaps the network round-trips. Order is preserved so iconRequests stays deterministic.
    const iconEls = canAskAI
      ? elementsData.map((item, eIndex) => ({ item, eIndex }))
          .filter(({ item }) => item.kind === 'icon' && !String(item.icon || '').startsWith('fluent-emoji-flat:'))
      : [];
    const gathered = await Promise.all(iconEls.map(({ item }) =>
      gatherIconCandidates(normalizeIconQuery(translateArabicIcon(item.icon || '')), normalizeIconQuery(translateArabicIcon(item.label || '')), isIconUsed)));
    iconEls.forEach(({ item, eIndex }, i) => {
      const candidates = gathered[i] || [];
      if (candidates.length > 1) {
        iconRequests.push({ eIndex, keyword: item.icon || '', label: item.label || '', candidates });
      }
    });
    const aiPicks = await aiPickIcons(scriptJson.title || '', sc.narration || '', iconRequests);
    const candidateKind = new Map();
    for (const r of iconRequests) for (const c of r.candidates) candidateKind.set(c.id, c.kind);

    const style = (typeof localStorage !== 'undefined' && localStorage.getItem('ai_visual_style')) || 'mixed';

    // B. Resolve elements (shapes, texts, icons)
    for (let eIndex = 0; eIndex < elementsData.length; eIndex++) {
      const item = elementsData[eIndex];
      let el = null;

      if (item.kind === 'title' || item.kind === 'bullet' || item.kind === 'text') {
        // No leading bullet/dot — the text is written as-is.
        const textVal = item.text;
        // Bigger, bolder text for AI videos so the writing reads clearly and sits closer in
        // scale to the drawings. The layout may shrink these to keep everything collision-free.
        const fontSize = item.kind === 'title' ? 96 : item.kind === 'bullet' ? 68 : 64;
        const fontWeight = item.kind === 'title' ? 900 : item.kind === 'bullet' ? 800 : 700;

        el = elementText(textVal, {
          fontSize,
          fontWeight,
          fontFamily: rtl ? 'Cairo' : 'Georgia',
          zoomOnDraw: item.kind === 'title' ? 'always' : 'default',
          kind: item.kind
        });

      } else if (item.kind === 'icon') {
        const iconQuery = normalizeIconQuery(translateArabicIcon(item.icon || ''));
        const labelText = item.label || '';
        const labelQuery = normalizeIconQuery(translateArabicIcon(labelText));
        let asset = null;
        let finalIconName = '';

        // 0. The AI's pick wins when it resolves: accepted only if it is one of the candidates
        // we actually offered (never a hallucinated id) and still unused in this video.
        const aiPick = aiPicks[String(eIndex)];
        if (aiPick && candidateKind.has(aiPick) && !isIconUsed(aiPick)) {
          try {
            asset = await fetchIcon(aiPick, candidateKind.get(aiPick));
            if (asset) finalIconName = aiPick;
          } catch (e) { asset = null; }
        }

        // Compile candidate queries in order of ACCURACY: the AI's icon keyword, then its
        // close synonyms, then the element's LABEL (which describes the concept in words — far
        // more relevant than a generic icon when the keyword can't be resolved), and only as an
        // absolute last resort a few common fallbacks so a scene is never left with a blank slot.
        const normIQ = iconQuery.toLowerCase().trim();
        const canonIQ = (!normIQ.startsWith('fluent-emoji-flat:') && ICON_ALIASES[normIQ]) || normIQ;
        const candidateQueries = [iconQuery];
        
        const alts = iconAlternatives[canonIQ] || [];
        candidateQueries.push(...alts);
        
        if (labelQuery) {
          const normLQ = labelQuery.toLowerCase().trim();
          if (normLQ !== normIQ) {
            const canonLQ = (!normLQ.startsWith('fluent-emoji-flat:') && ICON_ALIASES[normLQ]) || normLQ;
            candidateQueries.push(labelQuery);
            candidateQueries.push(...(iconAlternatives[canonLQ] || []));
          }
        }
        candidateQueries.push('sparkle', 'lightbulb', 'target', 'book', 'gear', 'rocket', 'shield', 'clock', 'cloud', 'globe');

        const uniqueQueries = [...new Set(candidateQueries.filter(Boolean))];

        if (!asset) for (const query of uniqueQueries) {
          let cleanQuery = query.toLowerCase().trim();
          if (!cleanQuery) continue;
          // Normalize concept variants → one reliable keyword (e.g. "teamwork"→handshake,
          // "growth chart"→chart). Skip explicit emoji ids so they pass through untouched.
          if (!cleanQuery.startsWith('fluent-emoji-flat:') && ICON_ALIASES[cleanQuery]) {
            cleanQuery = ICON_ALIASES[cleanQuery];
          }

          // 1. Check if it is a basic shape
          if (['rect', 'circle', 'triangle', 'star', 'line', 'arrow', 'heart'].includes(cleanQuery)) {
            if (!isIconUsed(cleanQuery)) {
              el = elementShape(cleanQuery, { name: labelText || query, kind: 'icon' });
              markIconUsed(cleanQuery);
              break;
            }
            continue;
          }

          // 2. Direct fluent emoji
          if (cleanQuery.startsWith('fluent-emoji-flat:')) {
            if (style !== 'line' && !isIconUsed(cleanQuery)) {
              try {
                asset = await fetchIcon(cleanQuery, 'color');
                if (asset) {
                  finalIconName = cleanQuery;
                  break;
                }
              } catch (e) {}
            }
            continue;
          }

          // 2.5 Try vivid COLOUR emoji FIRST for any concrete noun
          if (style !== 'line') {
            const override = COLOR_OBJECTS[cleanQuery];
            const emojiQ = override || cleanQuery;
            if (emojiQ.length >= 3) {
              try {
                const ids = (await searchCombined(emojiQ, 'color', 24))
                  .filter(id => !AI_COLOR_EXCLUDE.test(id) && !isIconUsed(id));
                const scored = ids
                  .map(id => ({ id, score: iconNameScore(id, emojiQ) }))
                  .sort((a, b) => b.score - a.score);
                const pick = override ? (scored[0] && scored[0].id) : (scored[0] && scored[0].score >= 60 ? scored[0].id : null);
                if (pick) {
                  asset = await fetchIcon(pick, 'color');
                  if (asset) { finalIconName = pick; break; }
                }
              } catch (e) {}
            }
          }

          // 3. Search local library first
          if (style !== 'color') {
            const localMatch = LIBRARY
              .map(a => ({ a, score: Math.max(iconNameScore(a.id, cleanQuery), iconNameScore(a.name, cleanQuery)) }))
              .filter(x => x.score >= 74 && !isIconUsed(x.a.id))
              .sort((x, y) => y.score - x.score)[0];
            if (localMatch) {
              asset = localMatch.a;
              finalIconName = localMatch.a.id;
              break;
            }
          }

          // 4. Fetch online Iconify search results
          if (style !== 'color') {
            try {
              const ids = (await searchCombined(cleanQuery, 'line', 32)).filter(id => !AI_LINE_EXCLUDE.test(id));
              const unused = ids.filter(id => !isIconUsed(id));
              const strong = unused
                .map(id => ({ id, score: iconNameScore(id, cleanQuery) }))
                .filter(x => x.score >= 70)
                .sort((x, y) => y.score - x.score)
                .map(x => x.id);
              const ordered = strong.length ? strong : unused;
              let foundUnused = false;
              for (const id of ordered) {
                asset = await fetchIcon(id, 'line');
                if (asset) {
                  finalIconName = id;
                  foundUnused = true;
                  break;
                }
              }
              if (foundUnused) break;
            } catch (e) {}
          }
        }

        // If we successfully resolved an SVG asset
        if (asset) {
          el = new Element({
            type: 'shape',
            name: labelText || asset.name,
            paths: JSON.parse(JSON.stringify(asset.paths)),
            vb: asset.vb,
            zoomOnDraw: 'always',
            kind: 'icon'
          });
          markIconUsed(finalIconName);
        }

        // Final fallback if absolutely nothing resolved, or all candidates were already used
        if (!el) {
          const basicShapes = ['circle', 'rect', 'triangle', 'star', 'line', 'arrow', 'heart'];
          let chosenShape = 'star';
          for (const shape of basicShapes) {
            if (!isIconUsed(shape)) {
              chosenShape = shape;
              break;
            }
          }
          el = elementShape(chosenShape, { name: labelText || iconQuery, zoomOnDraw: 'always', kind: 'icon' });
          markIconUsed(chosenShape);
          console.log(`All resolutions failed for "${iconQuery}", fell back to unused shape: "${chosenShape}"`);
        }
      }

      if (el) {
        if (item.drawTime !== undefined) el.drawTime = Number(item.drawTime);
        if (item.pause !== undefined) el.pause = Number(item.pause);
        if (item.delay !== undefined) el.delay = Number(item.delay);
        sceneData.elements.push(el);
      }
    }

    // C. Apply visual template layout
    applySceneLayout(sceneData, dir, projectData.width, projectData.height);

    // D. Sync every drawing to the narration SENTENCE it illustrates by ANCHORING it to the
    // audio timeline. Each element gets an absolute window (see narrationWindows); the sequential
    // delay/draw/pause chain is then fitted to those windows, with each element's delay absorbing
    // whatever local error the minimum clamps introduced. This is what keeps sync from DRIFTING:
    // previously errors accumulated across the scene (early elements raced, so all the remaining
    // time piled up on the last one, which then crawled). Inside its window the pen draws at a
    // natural hand speed (capped by the element's actual ink / character count), then LIFTS for a
    // read beat: the hand is only rendered while drawing, so the finished drawing/writing sits
    // alone on the board — in step with its own sentence — until the next sentence's element.
    const zoomOverhead = 0.2; // schedule() inserts a 0.2s camera transition before the FIRST draw
    const elCount = sceneData.elements.length;

    if (elCount > 0) {
      const usableEnd = Math.max(zoomOverhead + 1.2, voiceDuration - 0.15);
      const windows = narrationWindows(sceneData.elements, sc.narration || '', zoomOverhead, usableEnd);

      let cursor = 0; // mirrors scene.schedule(): the next element starts at cursor + its delay
      sceneData.elements.forEach((el, idx) => {
        const [wStart, wEnd] = windows[idx];
        // schedule() adds the 0.2s zoom transition AFTER the first element's delay, so its pen
        // actually starts at delay + 0.2 — account for it so the anchor lands on the window.
        const lead = idx === 0 ? zoomOverhead : 0;
        const delay = el.delay !== undefined ? el.delay : Math.max(idx === 0 ? 0 : 0.05, wStart - cursor - lead);
        const drawStart = cursor + delay + lead;
        const slot = Math.max(0.6, wEnd - drawStart);

        const isLast = idx === elCount - 1;
        const natural = naturalDrawTime(el);
        
        // Define a clean pause (hold) at the end of the slot
        const hold = isLast ? (el.type === 'text' ? 1.5 : 1.2)
                            : (el.type === 'text' ? 1.0 : 0.8);
                            
        // Target draw time is slot minus the hold pause, so drawing spans the spoken sentence
        const targetDraw = slot - hold;
        
        // Allow stretching up to 2.5 times the natural duration so it matches the voice pace
        const maxDraw = Math.max(natural * 2.5, 5.0);
        const minDraw = 0.4;
        
        const draw = el.drawTime !== undefined ? el.drawTime : Math.min(maxDraw, Math.max(minDraw, targetDraw));
        const finalHold = el.pause !== undefined ? el.pause : Math.max(0.1, slot - draw);

        el.drawTime = +draw.toFixed(2);
        el.pause = +finalHold.toFixed(2);
        el.delay = +delay.toFixed(2);
        cursor = drawStart + el.drawTime + el.pause; // == schedule()'s holdEnd for this element
      });
    }

    projectData.scenes.push(sceneData);
    updateProgress(t('sceneBuilt', { n: sIndex + 1 }));
  }

  // 3. Construct and return final Project instance. `_silentScenes` is a transient build hint for
  // the UI (Project.toJSON omits it, so it is never persisted).
  const project = new Project(projectData);
  project._silentScenes = silentScenes;
  return project;
}

// Estimate how long the BROWSER's speech synthesis will actually take to read a text. Measured
// on real Arabic TTS, seconds-per-CHARACTER is far more stable than per-word (word length varies
// wildly), so we model it as: (non-space chars × pace) + (sentence-ending pauses) + a small lead.
// This matters because when the online TTS APIs are unavailable the app falls back to browser
// speech, and the whole drawing timeline is built from THIS estimate — a wrong estimate makes the
// visuals race ahead of (or lag behind) the voice. Calibrated so a full multi-sentence narration
// lands within a few tenths of the browser's real spoken duration.
export function estimateSpeechDuration(textVal, lang) {
  const chars = String(textVal || '').replace(/\s+/g, '').length || 1;
  // Measured browser-TTS pace (seconds per non-space character). The rate already absorbs the
  // brief pauses at sentence boundaries, so no separate per-sentence term is needed.
  const secPerChar = lang === 'ar' ? 0.150 : lang === 'tr' ? 0.125 : 0.110;
  return Math.max(3.0, chars * secPerChar + 0.2);
}

// Loads audio into a temporary element to measure duration (with a speech-estimate fallback)
function getAudioDuration(url, text = '', lang = 'en') {
  if (url && url.startsWith('speech:')) {
    const parts = url.split(':');
    const textVal = parts.slice(2).join(':') || text;
    return Promise.resolve(estimateSpeechDuration(textVal, lang));
  }

  const getFallback = () => estimateSpeechDuration(text, lang);

  return new Promise((resolve) => {
    const a = new Audio(url);
    a.preload = 'metadata';
    
    let resolved = false;

    const onLoaded = () => {
      if (resolved) return;
      resolved = true;
      cleanup();
      const dur = a.duration;
      const valid = isFinite(dur) && dur > 0 && dur < 3600;
      resolve((valid ? dur : getFallback()) + 0.15);
    };
    
    const onError = () => {
      if (resolved) return;
      resolved = true;
      cleanup();
      resolve(getFallback());
    };

    const cleanup = () => {
      a.removeEventListener('loadedmetadata', onLoaded);
      a.removeEventListener('error', onError);
    };

    a.addEventListener('loadedmetadata', onLoaded);
    a.addEventListener('error', onError);
    
    // Safety timeout: 10 seconds to allow StreamElements/network to load/decode
    setTimeout(() => {
      if (resolved) return;
      resolved = true;
      cleanup();
      console.warn('Audio metadata load timed out, using fallback estimation from word count.');
      resolve(getFallback());
    }, 10000);
  });
}
