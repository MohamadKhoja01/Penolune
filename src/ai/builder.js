// Builder engine to compile script.json into a complete Penolune project.
import { Project } from '../engine/project.js';
import { Scene } from '../engine/scene.js';
import { Element, elementShape, elementText } from '../engine/element.js';
import { fetchIcon, searchCombined, canonName } from '../data/online.js';
import { LIBRARY } from '../data/library.js';
import { applySceneLayout } from './layout.js';
import { edgeTTS } from './edgeTTS.js';
import { t } from '../ui/i18n.js';
import { translateArabicIcon } from '../data/arDict.js';

// Convert a Blob to a base64 Data URL
function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// Generate high quality TTS Audio (returns Data URL or falls back to speech:)
async function generateVoiceoverAudio(text, lang) {
  const provider = localStorage.getItem('ai_provider') || 'gemini';
  const apiKey = localStorage.getItem('ai_apikey') || '';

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
        body: JSON.stringify({ text, lang }),
      });
      if (resp.ok) {
        const blob = await resp.blob();
        if (blob && blob.size > 0) return await blobToDataUrl(blob);
      }
    } catch (e) { /* no dev server (static build) → try the browser path below */ }

    // 0b) Fallback: try Edge directly from the browser (works only where the WS isn't blocked).
    try {
      const url = await edgeTTS(text, lang);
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

// Split the narration into sentences and assign each ELEMENT the sentence(s) it illustrates,
// returning { sentOf, weights }. The AI writes the CONTENT elements (icons / bullets / text) in
// the same order as the narration — one drawing per spoken sentence — so content element j is
// mapped to sentence j in reading order (when there are more content elements than sentences
// several share a sentence and split its time; when fewer, some sentences fold together). The
// TITLE is not a narration sentence, so it simply rides the start of the first sentence. Each
// element's weight = the spoken length (character count) of its sentence ÷ how many elements
// share that sentence, so a longer sentence earns a proportionally longer on-screen slot.
function narrationPlan(elements, narration) {
  const elCount = elements.length;
  if (elCount <= 0) return { sentOf: [], weights: [] };
  const sentences = String(narration || '')
    .split(/(?<=[.!?؟।])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
  if (sentences.length === 0) {
    return { sentOf: elements.map(() => 0), weights: elements.map(() => 1) }; // no text → even
  }
  const lens = sentences.map(s => Math.max(1, s.replace(/\s+/g, '').length));
  const isTitle = elements.map(el => el.kind === 'title');
  const contentIdx = elements.map((el, i) => i).filter(i => !isTitle[i]);
  const nContent = contentIdx.length || 1;

  const sentOf = new Array(elCount).fill(0);
  const shareCount = new Array(sentences.length).fill(0);
  // Content elements map 1:1 to sentences, in order.
  contentIdx.forEach((elemIdx, j) => {
    const si = Math.min(sentences.length - 1, Math.floor(j * sentences.length / nContent));
    sentOf[elemIdx] = si;
    shareCount[si]++;
  });
  // Titles ride the first sentence (drawn quickly at the very start).
  elements.forEach((el, i) => { if (isTitle[i]) { sentOf[i] = 0; shareCount[0]++; } });

  const weights = elements.map((el, i) => lens[sentOf[i]] / (shareCount[sentOf[i]] || 1));
  return { sentOf, weights };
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
  const isIconUsed = (nameOrId) => usedIcons.has(nameOrId) || usedCanon.has(canonKeyOf(nameOrId));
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
      updateProgress(t('generatingVoiceover', { n: sIndex + 1 }));
      const ttsUrl = await generateVoiceoverAudio(sc.narration, lang);
      if (ttsUrl) {
        voiceDuration = await getAudioDuration(ttsUrl, sc.narration, lang);
        sceneData.audio = {
          name: t('narrationAudioName', { n: sIndex + 1 }),
          src: ttsUrl,
          volume: 1.0
        };
      } else {
        // No neural voice this run → silent scene (never robotic). Keep timing from the text.
        voiceDuration = estimateSpeechDuration(sc.narration, lang);
      }
    }

    // B. Resolve elements (shapes, texts, icons)
    const elementsData = sc.elements || [];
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
        const iconQuery = translateArabicIcon(item.icon || '');
        const labelText = item.label || '';
        const labelQuery = translateArabicIcon(labelText);
        let asset = null;
        let finalIconName = '';

        // Compile candidate queries in order of ACCURACY: the AI's icon keyword, then its
        // close synonyms, then the element's LABEL (which describes the concept in words — far
        // more relevant than a generic icon when the keyword can't be resolved), and only as an
        // absolute last resort a few common fallbacks so a scene is never left with a blank slot.
        const candidateQueries = [iconQuery];
        const alts = iconAlternatives[iconQuery.toLowerCase().trim()] || [];
        candidateQueries.push(...alts);
        if (labelQuery && labelQuery.toLowerCase().trim() !== iconQuery.toLowerCase().trim()) {
          candidateQueries.push(labelQuery);
          candidateQueries.push(...(iconAlternatives[labelQuery.toLowerCase().trim()] || []));
        }
        candidateQueries.push('sparkle', 'lightbulb', 'target', 'book', 'gear', 'rocket', 'shield', 'clock', 'cloud', 'globe');

        for (const query of candidateQueries) {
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
            if (!isIconUsed(cleanQuery)) {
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

          // 2.5 Try vivid COLOUR emoji FIRST for any concrete noun — the modern explainer look, and
          // it opens the AI up to thousands of full-colour objects, not a hand-list. The emoji sets
          // have NO glyphs for abstract words (verified: "strategy", "teamwork" → nothing), so we
          // require a STRONG literal name match before accepting one; abstract concepts score low
          // and fall through to the clean monochrome line search below. COLOR_OBJECTS is now just an
          // override map that fixes the handful of nouns whose bare word resolves badly (car→tram,
          // moon→invisible new-moon, diamond→♦ card suit), so we trust its top hit directly.
          const override = COLOR_OBJECTS[cleanQuery];
          const emojiQ = override || cleanQuery;
          if (emojiQ.length >= 3) {
            try {
              // Combined = remote search + every LOCAL name match across the complete emoji sets,
              // so the AI picks from the full universe of coloured drawings, not a shortlist.
              // Brand/file-icon sets are excluded HERE (they stay browsable in the library): their
              // names collide with real objects — "logos:lighthouse" is the Google audit tool, not
              // a lighthouse — and a stray brand logo inside an explainer scene reads as a mistake.
              const AI_COLOR_EXCLUDE = /^(logos|devicon|skill-icons|vscode-icons|material-icon-theme|catppuccin|gcp|cryptocurrency-color|selfhst|token-branded):/;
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

          // 3. Search local library first — prefer the STRONGEST literal match (all query words
          // present), never a loose substring, so "cat" can't resolve to "category".
          const localMatch = LIBRARY
            .map(a => ({ a, score: Math.max(iconNameScore(a.id, cleanQuery), iconNameScore(a.name, cleanQuery)) }))
            .filter(x => x.score >= 74 && !isIconUsed(x.a.id))
            .sort((x, y) => y.score - x.score)[0];
          if (localMatch) {
            asset = localMatch.a;
            finalIconName = localMatch.a.id;
            break;
          }

          // 4. Fetch online Iconify search results and take the BEST-matching unused icon, not
          // merely the first. If the search surfaced a strong literal name match (e.g. an exact
          // or prefix hit) we use it; otherwise we keep the engine's own relevance order so
          // semantic matches (email → envelope, saving money → piggy-bank) still work.
          try {
            // Brand-logo line sets (app/company glyphs) are likewise kept out of AI scenes —
            // their names are product names that collide with real words.
            const AI_LINE_EXCLUDE = /^(arcticons|simple-icons|cbi|token|streamline-logos|fa6-brands|fa7-brands|brandico|entypo-social):/;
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
        sceneData.elements.push(el);
      }
    }

    // C. Apply visual template layout
    applySceneLayout(sceneData, dir, projectData.width, projectData.height);

    // D. Sync each drawing to the narration SENTENCE it illustrates, THEN leave a clear reading
    // beat. The AI writes the elements in narration order — one drawing per spoken sentence (see
    // prompt.js) — so every element gets a time slot as long as its sentence. Inside that slot the
    // pen DRAWS for most of it (in step with the words), then LIFTS for a short pause: the hand is
    // only rendered while drawing, so this pause is a moment where the finished drawing/writing
    // sits alone on the board and the viewer can actually see and read it before the next one
    // starts. Without it the pen would jump straight onto the next element and nothing is readable.
    const zoomOverhead = 0.2;
    const perElementDelay = 0.2;   // small gap between one element finishing and the next starting
    const elCount = sceneData.elements.length;

    if (elCount > 0) {
      // Per-element weight = spoken length of its narration sentence, so a long sentence earns a
      // long slot and a short one a short slot — the visual rhythm follows the voice's rhythm.
      const { weights } = narrationPlan(sceneData.elements, sc.narration || '');
      const weightTotal = weights.reduce((a, b) => a + b, 0) || elCount;
      const overhead = zoomOverhead + Math.max(0, elCount - 1) * perElementDelay;
      const available = Math.max(1.5, voiceDuration - overhead);

      const drawFrac = 0.7; // the pen draws ~70% of the slot; the remaining ~30% is the read beat
      sceneData.elements.forEach((el, idx) => {
        const slot = available * (weights[idx] / weightTotal);
        // Text needs longer than an icon to actually be read, so guarantee a bigger minimum hold
        // for written elements. The hold is borrowed from the draw time (never overflows the slot,
        // so audio & visuals stay in sync); tiny slots keep at least a 0.5s draw.
        const minHold = el.type === 'text' ? 0.9 : 0.6;
        let draw = Math.min(9, Math.max(0.5, slot * drawFrac));
        let hold = slot - draw;
        if (hold < minHold) { hold = Math.min(minHold, Math.max(0.1, slot - 0.5)); draw = slot - hold; }
        el.drawTime = +Math.max(0.4, draw).toFixed(2);
        el.pause = +Math.max(0.1, hold).toFixed(2);
        el.delay = idx === 0 ? 0 : perElementDelay;
      });
    }

    // Keep the LAST drawing in step with the final words. Any leftover scene time — the audio's
    // trailing silence, a capped draw, the narration tail — must NOT be dumped into the last
    // element's pause (that's what made the last shape finish early and sit there fully drawn &
    // colored while the narrator kept talking, then snap to a zoom-out). Instead we hand the
    // whole remainder to the last element as DRAW time, so the pen is still moving through the
    // closing narration, leaving just a short hold for the closing zoom-out. Only if that would
    // stretch a single small drawing unnaturally slowly do we cap the draw and let the surplus
    // fall back into the hold.
    const targetVisual = Math.max(1.5, voiceDuration - 0.15);
    const lastEl = sceneData.elements[sceneData.elements.length - 1];
    if (lastEl) {
      // A reading beat on the last element too (longer for text), then the closing zoom-out
      // reveals the whole board — so the final drawing is also seen finished, not raced past.
      const closingHold = lastEl.type === 'text' ? 1.0 : 0.7;
      const before = sceneData.elements.slice(0, -1).reduce((acc, el) => {
        return acc + (el.delay || 0) + el.drawTime + el.pause;
      }, zoomOverhead);
      const remaining = targetVisual - before - (lastEl.delay || 0);
      const maxLastDraw = Math.max(lastEl.drawTime, 6); // never crawl a small icon forever
      let lastDraw = Math.max(0.5, remaining - closingHold);
      let lastPause = closingHold;
      if (lastDraw > maxLastDraw) {                // surplus (long audio tail) → hold, not draw
        lastPause = Math.max(closingHold, remaining - maxLastDraw);
        lastDraw = maxLastDraw;
      }
      lastEl.drawTime = +lastDraw.toFixed(2);
      lastEl.pause = +lastPause.toFixed(2);
    }

    projectData.scenes.push(sceneData);
    updateProgress(t('sceneBuilt', { n: sIndex + 1 }));
  }

  // 3. Construct and return final Project instance
  return new Project(projectData);
}

// Estimate how long the BROWSER's speech synthesis will actually take to read a text. Measured
// on real Arabic TTS, seconds-per-CHARACTER is far more stable than per-word (word length varies
// wildly), so we model it as: (non-space chars × pace) + (sentence-ending pauses) + a small lead.
// This matters because when the online TTS APIs are unavailable the app falls back to browser
// speech, and the whole drawing timeline is built from THIS estimate — a wrong estimate makes the
// visuals race ahead of (or lag behind) the voice. Calibrated so a full multi-sentence narration
// lands within a few tenths of the browser's real spoken duration.
function estimateSpeechDuration(textVal, lang) {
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
      resolve((a.duration || getFallback()) + 0.15);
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
