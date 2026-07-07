// Hand system: realistic "writing hand" graphics from online icon sets (a hand holding a
// pen in a writing pose), plus user-uploaded photos with a calibratable pen-tip.
// The old built-in vector/drawn hand was removed — a real gallery hand is always used.

export function handIconUrl(id) { return `https://api.iconify.design/${id}.svg`; }

// Each hand: pen-tip as fractions of the image + a default rotation (`rot`, degrees) that
// orients it "writing vertically" on the board. The renderer rotates around the tip so the
// nib stays aligned. tip/rot can be fine-tuned per project; users can calibrate any hand.
export const ONLINE_HANDS = [
  // fluent flat (skin tones) — clean realistic, pen tip bottom-left
  { id: 'fluent-emoji-flat:writing-hand-medium-light', name: 'فاتحة', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  { id: 'fluent-emoji-flat:writing-hand-light', name: 'فاتحة جداً', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  { id: 'fluent-emoji-flat:writing-hand-medium', name: 'حنطية', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  { id: 'fluent-emoji-flat:writing-hand-medium-dark', name: 'سمراء فاتحة', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  { id: 'fluent-emoji-flat:writing-hand-dark', name: 'سمراء', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  { id: 'fluent-emoji:writing-hand', name: 'ثلاثية الأبعاد', tipFx: 0.18, tipFy: 0.88, rot: 90 },
  // emojione realistic skin tones
  { id: 'emojione:writing-hand-medium-skin-tone', name: 'واقعية حنطية', tipFx: 0.14, tipFy: 0.82, rot: 95 },
  { id: 'emojione:writing-hand-dark-skin-tone', name: 'واقعية سمراء', tipFx: 0.14, tipFy: 0.82, rot: 95 },
  { id: 'emojione:writing-hand', name: 'قلم رصاص', tipFx: 0.14, tipFy: 0.82, rot: 95 },
  // twemoji / noto / openmoji
  { id: 'twemoji:writing-hand', name: 'مسطّحة', tipFx: 0.15, tipFy: 0.8, rot: 95 },
  { id: 'twemoji:writing-hand-dark-skin-tone', name: 'مسطّحة سمراء', tipFx: 0.15, tipFy: 0.8, rot: 95 },
  { id: 'noto:writing-hand', name: 'ناعمة', tipFx: 0.15, tipFy: 0.8, rot: 95 },
  { id: 'noto:writing-hand-dark-skin-tone', name: 'ناعمة سمراء', tipFx: 0.15, tipFy: 0.8, rot: 95 },
  { id: 'noto-v1:writing-hand', name: 'كلاسيكية', tipFx: 0.15, tipFy: 0.8, rot: 95 },
  { id: 'openmoji:writing-hand', name: 'مخطّطة', tipFx: 0.1, tipFy: 0.72, rot: 95 },
  // streamline / high contrast
  { id: 'streamline-emojis:writing-hand-2', name: 'أنيقة', tipFx: 0.16, tipFy: 0.84, rot: 90 },
  { id: 'streamline-emojis:writing-hand-1', name: 'بسيطة', tipFx: 0.16, tipFy: 0.84, rot: 90 },
  { id: 'fluent-emoji-high-contrast:writing-hand', name: 'أبيض/أسود', tipFx: 0.18, tipFy: 0.82, rot: 90 },
];

// The default hand every new project uses (and the fallback for any invalid/legacy hand).
// Always a real gallery hand — never the removed vector hand.
const _def = ONLINE_HANDS.find((h) => h.id === 'fluent-emoji-flat:writing-hand-medium') || ONLINE_HANDS[0];
export const DEFAULT_HAND = {
  type: 'custom', src: handIconUrl(_def.id),
  tipFx: _def.tipFx, tipFy: _def.tipFy, aspect: 1, rot: _def.rot,
};

// True only for a real, usable hand (a gallery icon or a user-uploaded image).
export function isValidHand(hand) {
  return !!(hand && hand.type === 'custom' && typeof hand.src === 'string' && hand.src);
}

// Legacy hands to scrub: the removed vector hand (invalid below) and the old imprecise
// default emoji whose pen tip never sat on the line.
const LEGACY_BAD = ['emojione-v1:left-writing-hand'];

// Normalize any stored hand: legacy vector-preset hands, the old bad emoji, and any
// invalid value all become the default gallery hand, so the old hand can never reappear.
export function normalizeHand(hand) {
  if (!isValidHand(hand)) return { ...DEFAULT_HAND };
  if (LEGACY_BAD.some((id) => hand.src.includes(id))) return { ...DEFAULT_HAND };
  return hand;
}

const _imgCache = new Map();

// Returns { img, tipFx, tipFy, aspect, rot } for a hand descriptor (always a real hand).
export function resolveHand(hand) {
  const h = isValidHand(hand) ? hand : DEFAULT_HAND;
  let img = _imgCache.get(h.src);
  if (!img) { img = new Image(); img.crossOrigin = 'anonymous'; img.src = h.src; _imgCache.set(h.src, img); }
  return { img, tipFx: h.tipFx ?? 0.18, tipFy: h.tipFy ?? 0.88, aspect: h.aspect ?? 1, rot: h.rot ?? 90 };
}
