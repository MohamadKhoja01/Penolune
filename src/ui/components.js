// Tiny DOM helpers + toast/modal.
import { normalizeD } from '../engine/paths.js';
import { t } from './i18n.js';

// ---- Inline SVG icons ----
// A small, consistent line-icon set (feather-style, 24-grid, currentColor stroke) used
// across the UI instead of emoji, so buttons read cleanly and match the theme.
const ICONS = {
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  'file-plus': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  video: '<polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>',
  type: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  // mirror flips (a dashed mirror line with arrows pointing outward to each side)
  'flip-h': '<line x1="12" y1="3" x2="12" y2="21" stroke-dasharray="2 3"/><polyline points="7 8 3 12 7 16"/><polyline points="17 8 21 12 17 16"/>',
  'flip-v': '<line x1="3" y1="12" x2="21" y2="12" stroke-dasharray="2 3"/><polyline points="8 7 12 3 16 7"/><polyline points="8 17 12 21 16 17"/>',
  // animated flip / rotate (single circular arrow)
  rotate: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  // undo / redo (curved arrow back / forward)
  undo: '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
  redo: '<polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/>',
  // motion path (four-way move arrows)
  move: '<polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/>',
  // clock (used for "start from playhead")
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  // search magnifier
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  // magic wand
  wand: '<path d="m19 2-1.5 3-3 1.5 3 1.5 1.5 3 1.5-3 3-1.5-3-1.5L19 2z"/><path d="m5 2-1 2-2 1 2 1 1 2 1-2 2-1-2-1-1-2z"/><path d="M19 13.5 16.5 16 19 18.5 21.5 16 19 13.5z"/><path d="M2 19.5 4.5 17 2 14.5.5 17 2 19.5z"/><path d="M3 13.5 14 2.5l7.5 7.5L10.5 21 3 13.5z"/>',
  // globe (language switcher)
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  // plus / check (referenced by the keyframe + spin controls)
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  // small close / delete cross (scene tab, AI modal)
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  // transport: play / pause / skip-to-start
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  pause: '<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>',
  'skip-back': '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>',
  // timeline: drag grip + up/down chevrons + collapse chevron
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  'chevron-up': '<polyline points="18 15 12 9 6 15"/>',
  'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
  // favorites: outline + filled star
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  'star-filled': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/>',
  // help (question mark in a circle)
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
};

export function icon(name, size = 16) {
  const wrap = document.createElement('span');
  wrap.className = 'ico';
  wrap.style.cssText = `display:inline-flex;flex:none;width:${size}px;height:${size}px`;
  wrap.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ''}</svg>`;
  return wrap;
}

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

// ---- Collapsible section (accordion) ----
// Wraps content under a clickable header so panels don't show every section at once.
// Open/closed state is keyed and kept module-wide, so it survives panel re-renders.
const _sectionOpen = new Map();
export function section(title, children, { key = title, defaultOpen = true } = {}) {
  if (!_sectionOpen.has(key)) _sectionOpen.set(key, defaultOpen);
  const open = _sectionOpen.get(key);
  const body = h('div', { class: 'acc-body' }, ...[].concat(children).filter(Boolean));
  const head = h('button', { class: 'acc-head', type: 'button' },
    h('span', { class: 'acc-title' }, title),
    h('span', { class: 'acc-chevron' }, '▾'),
  );
  const root = h('div', { class: 'acc' + (open ? '' : ' collapsed') }, head, body);
  head.addEventListener('click', () => {
    const now = !root.classList.contains('collapsed');
    root.classList.toggle('collapsed', now);
    _sectionOpen.set(key, !now);
  });
  return root;
}

// ---- Dropdown menu ----
// A trigger button that toggles a popover of action items. items: { label, onClick, danger }
// or the string '-' for a separator. Closes on outside click or after an item runs.
export function menu(triggerLabel, items, { triggerClass = 'btn' } = {}) {
  const list = h('div', { class: 'menu-list' });
  const pop = h('div', { class: 'menu-pop hidden' }, list);
  const trigger = h('button', { class: triggerClass, type: 'button' }, triggerLabel);
  const wrap = h('div', { class: 'menu-wrap' }, trigger, pop);
  const close = () => { pop.classList.add('hidden'); document.removeEventListener('click', onDoc); };
  const onDoc = (e) => { if (!wrap.contains(e.target)) close(); };
  for (const it of items) {
    if (it === '-') { list.appendChild(h('div', { class: 'menu-sep' })); continue; }
    list.appendChild(h('button', { class: 'menu-item' + (it.danger ? ' danger' : ''), type: 'button',
      onClick: () => { close(); it.onClick && it.onClick(); } }, it.icon ? icon(it.icon) : null, it.label));
  }
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (pop.classList.contains('hidden')) { pop.classList.remove('hidden'); document.addEventListener('click', onDoc); }
    else close();
  });
  return wrap;
}

let _toastTimer = null;
export function toast(msg, kind = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = `toast show ${kind}`;
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => (el.className = 'toast'), 2600);
}

export function modal({ title, body, okText = t('ok'), cancelText = t('cancel'), onOk }) {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();
  const okBtn = h('button', { class: 'btn primary', onClick: () => { onOk && onOk(); close(); } }, okText);
  const box = h('div', { class: 'modal' },
    h('h2', {}, title),
    body,
    h('div', { class: 'actions' },
      h('button', { class: 'btn ghost', onClick: close }, cancelText),
      okBtn,
    ),
  );
  backdrop.appendChild(box);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
  return { close, box };
}

export function confirmDialog(message, onYes) {
  modal({ title: t('confirmTitle'), body: h('p', { style: { color: 'var(--text-dim)', fontSize: '14px' } }, message), okText: t('yes'), onOk: onYes });
}

// Studio picker shown when a project is created. The choice (whiteboard vs animation) is made
// ONCE, up front — it can't be switched mid-project — so this is a deliberate fork, not a toggle.
// onPick(kind) receives 'whiteboard' | 'animation'. When canCancel is false the dialog can only
// be dismissed by choosing (used on first launch / new project).
export function studioChooser(onPick, { canCancel = false } = {}) {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();
  // Each studio is colour-coded to the same tint the UI adopts once you're inside it — teal for
  // the whiteboard, purple for motion graphics — so the choice previews where you'll land.
  const card = (kind, iconName, title, desc, tint) => h('button', {
    style: {
      flex: '1', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px',
      padding: '24px 18px', border: `1px solid rgba(${tint},0.5)`, borderRadius: '12px',
      background: `rgba(${tint},0.08)`, color: 'inherit', cursor: 'pointer', minWidth: '150px', transition: '.15s',
    },
    onMouseenter: (e) => { e.currentTarget.style.borderColor = `rgb(${tint})`; e.currentTarget.style.background = `rgba(${tint},0.18)`; },
    onMouseleave: (e) => { e.currentTarget.style.borderColor = `rgba(${tint},0.5)`; e.currentTarget.style.background = `rgba(${tint},0.08)`; },
    onClick: () => { onPick(kind); close(); },
  },
    h('span', { style: { color: `rgb(${tint})`, display: 'inline-flex' } }, icon(iconName, 36)),
    h('div', { style: { fontWeight: '700', fontSize: '16px' } }, title),
    h('div', { style: { fontSize: '12px', color: 'var(--text-dim)', textAlign: 'center', lineHeight: '1.5' } }, desc),
  );
  const box = h('div', { class: 'modal', style: { maxWidth: '540px' } },
    h('h2', {}, t('chooseStudioTitle')),
    h('p', { style: { color: 'var(--text-dim)', fontSize: '13px', marginTop: '-6px' } }, t('chooseStudioSubtitle')),
    h('div', { style: { display: 'flex', gap: '14px', marginTop: '10px' } },
      card('whiteboard', 'type', t('modeWhiteboard'), t('studioWhiteboardDesc'), '56,211,159'),
      card('animation', 'video', t('modeMotion'), t('studioAnimationDesc'), '124,92,255'),
    ),
    h('p', { style: { color: 'var(--text-dim)', fontSize: '11px', marginTop: '14px' } }, t('cantSwitchLater')),
    canCancel ? h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onClick: close }, t('cancel'))) : null,
  );
  backdrop.appendChild(box);
  if (canCancel) backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
  return { close };
}

// Build an inline SVG node for a library asset / element.
// paths: array of "d" strings or { d, stroke, fill, w }.
// mode: 'original' uses per-path colors; 'mono' renders a grayscale ("بلا ألوان") version.
function gray(hex) {
  if (!hex || hex === 'none') return hex;
  let c = String(hex).replace('#', ''); if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  if (c.length < 6) return hex;
  const r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
  const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b).toString(16).padStart(2, '0');
  return '#' + l + l + l;
}
export function assetSvg(vb, paths, mode = 'original', monoColor = '#1f2933') {
  const body = paths.map((p) => {
    const d = normalizeD(typeof p === 'string' ? p : p.d);
    const origStroke = typeof p === 'object' ? (p.stroke || p.fill || '#1f2933') : '#1f2933';
    const origFill = typeof p === 'object' && p.fill ? p.fill : 'none';
    const stroke = mode === 'mono' ? gray(origStroke) : origStroke;
    const fill = mode === 'mono' ? gray(origFill) : origFill;
    const w = typeof p === 'object' && p.w ? p.w : 3;
    return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const wrap = document.createElement('div');
  wrap.style.cssText = 'width:100%;height:100%';
  wrap.innerHTML = `<svg viewBox="0 0 ${vb[0]} ${vb[1]}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%">${body}</svg>`;
  return wrap.firstElementChild;
}
