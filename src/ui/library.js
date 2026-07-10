import { LIBRARY, CATEGORIES, CHARACTERS } from '../data/library.js';
import { fetchIcon, iconUrl, BROWSE, browseIcons, searchCombined } from '../data/online.js';
import { elementFromAsset, elementText, elementImage } from '../engine/element.js';
import { parseSVG } from '../engine/svgImport.js';
import { translateName } from '../data/names.js';
import { h, icon, assetSvg, modal, toast } from './components.js';
import { t, tcat, assetLabel, getLang } from './i18n.js';

// Session cache of the REAL, de-duplicated result count per online category (kind → label → n).
// Populated the first time a category is actually loaded, so the dropdown only ever shows a
// number we have verified — never a fabricated guess. Persists across panel rebuilds (lang switch).
const realCounts = { color: {}, line: {} };

// ── Favorites & recents ─────────────────────────────────────────────────────────────────────────
// With ~188k icons, re-finding one is hard, so we pin two personal lists in localStorage. Entries
// are "kind|id" so the same list works for both the colored and line tabs. Favorites are starred by
// the user; recents are the last icons added to the board (newest first, capped at 30).
const FAV_KEY = 'penolune.favorites';
const RECENT_KEY = 'penolune.recent';
function _favLoad(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }
function _favSave(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch {} }
function isFav(kind, id) { return _favLoad(FAV_KEY).includes(`${kind}|${id}`); }
function toggleFav(kind, id) {
  const list = _favLoad(FAV_KEY); const key = `${kind}|${id}`; const i = list.indexOf(key);
  if (i >= 0) list.splice(i, 1); else list.unshift(key);
  _favSave(FAV_KEY, list.slice(0, 200));
  return i < 0; // true = now favorited
}
function pushRecent(kind, id) {
  const list = _favLoad(RECENT_KEY); const key = `${kind}|${id}`; const i = list.indexOf(key);
  if (i >= 0) list.splice(i, 1);
  list.unshift(key);
  _favSave(RECENT_KEY, list.slice(0, 30));
}
function listFor(key, kind) {
  return _favLoad(key).filter((s) => s.startsWith(`${kind}|`)).map((s) => s.slice(kind.length + 1));
}

// Icon label for the active language: Arabic uses the curated dictionary; others show a
// tidied version of the English icon id.
function iconLabel(raw) {
  return getLang() === 'ar' ? translateName(raw) : String(raw || '').replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function buildLibrary(app) {
  const panel = document.getElementById('library-panel');
  let source = 'color';      // color | line | local — Colored is the primary library, shown first
  let activeCat = 'الكل';
  let query = '';
  // persisted search state for the online tabs.
  // typed = what the user typed (shown in the box); q = active query (category or typed);
  // cat = active category label (for highlighting). Categories never write into the box.
  const online = {
    color: { typed: '', q: '*', cat: 'الكل', ids: null },
    line: { typed: '', q: '*', cat: 'الكل', ids: null },
  };

  function render() {
    panel.innerHTML = '';

    // --- Add content ---
    panel.appendChild(h('div', { class: 'panel-section' },
      h('h3', {}, t('add')),
      h('div', { class: 'add-row' },
        h('button', { class: 'btn', onClick: () => addTextDialog(app) }, icon('type'), t('textBtn')),
        h('button', { class: 'btn', onClick: () => uploadFile(app) }, icon('image'), t('uploadImageSvg')),
      ),
    ));

    // --- Library source tabs ---
    const libSec = h('div', { class: 'panel-section' });
    // One-line plain-word hint so a first-time user knows what the grid below does.
    libSec.appendChild(h('div', { style: { fontSize: '11px', color: 'var(--text-dim)', margin: '0 0 8px', lineHeight: '1.5' } }, t('libraryHint')));
    libSec.appendChild(h('div', { class: 'seg-control', style: { marginBottom: '10px' } },
      h('button', { class: source === 'color' ? 'active' : '', onClick: () => { source = 'color'; render(); } }, t('srcColored')),
      h('button', { class: source === 'line' ? 'active' : '', onClick: () => { source = 'line'; render(); } }, t('srcLine')),
      h('button', { class: source === 'local' ? 'active' : '', onClick: () => { source = 'local'; activeCat = 'الكل'; render(); } }, t('srcBuiltin')),
    ));

    if (source === 'local') renderLocal(libSec);
    else renderOnline(libSec, source);

    panel.appendChild(libSec);
  }

  function renderLocal(sec) {
    sec.appendChild(h('input', { class: 'lib-search', placeholder: t('searchPlaceholder'), value: query,
      onInput: (e) => { query = e.target.value.trim(); render(); } }));

    const getCount = (c) => {
      if (c === 'الكل') return LIBRARY.length + CHARACTERS.length;
      if (c === 'شخصيات') return CHARACTERS.length;
      return LIBRARY.filter((a) => a.cat === c).length;
    };

    sec.appendChild(h('select', { class: 'lib-select', onChange: (e) => { activeCat = e.target.value; render(); } },
      ...CATEGORIES.map((c) => h('option', { value: c, selected: c === activeCat }, `${tcat(c)} (${getCount(c)})`))));

    // شخصيات: realistic full-color people fetched on demand (not inline line-art).
    if (activeCat === 'شخصيات') { renderCharacters(sec); return; }

    const grid = h('div', { class: 'lib-grid' });
    const q = query.toLowerCase();
    const items = LIBRARY.filter((a) => (activeCat === 'الكل' || a.cat === activeCat)
      && (!query || a.name.includes(query) || assetLabel(a).toLowerCase().includes(q)));
    // In "All" the characters are part of the library too, so include them here — otherwise the
    // grid shows only the 112 line-art items while the count promises 227 (a real mismatch users
    // noticed). Characters are colour emoji fetched on demand, rendered as thumbnails like شخصيات.
    const chars = activeCat === 'الكل'
      ? CHARACTERS.filter((c) => (!query || c.name.includes(query) || assetLabel(c).toLowerCase().includes(q)))
      : [];

    sec.appendChild(h('div', { style: { fontSize: '11px', color: 'var(--text-dim)', margin: '8px 0' } }, t('resultsCount', { n: items.length + chars.length })));

    if (!items.length && !chars.length) grid.appendChild(h('div', { class: 'empty-hint' }, t('noResults')));
    for (const a of items) {
      const item = h('div', { class: 'lib-item', title: assetLabel(a), onClick: () => app.addElement(elementFromAsset(a, { name: assetLabel(a) })) });
      item.appendChild(assetSvg(a.vb, a.paths, 'original', '#1f2933'));
      grid.appendChild(item);
    }
    for (const c of chars) {
      const item = h('div', { class: 'lib-item', title: assetLabel(c), onClick: () => addCharacter(c) });
      item.appendChild(h('img', { src: iconUrl(c.id, 'color'), loading: 'lazy', style: { width: '100%', height: '100%', objectFit: 'contain' } }));
      grid.appendChild(item);
    }
    sec.appendChild(grid);
  }

  // Curated grid of realistic characters; clicking fetches the icon and adds it (colored).
  function renderCharacters(sec) {
    sec.appendChild(h('div', { class: 'empty-hint', style: { margin: '0 0 8px' } },
      t('charactersHint')));
    const q = query.toLowerCase();
    const list = CHARACTERS.filter((c) => !query || c.name.includes(query) || assetLabel(c).toLowerCase().includes(q));

    sec.appendChild(h('div', { style: { fontSize: '11px', color: 'var(--text-dim)', margin: '8px 0' } }, t('resultsCount', { n: list.length })));

    const grid = h('div', { class: 'lib-grid' });
    if (!list.length) grid.appendChild(h('div', { class: 'empty-hint' }, t('noResults')));
    for (const c of list) {
      const item = h('div', { class: 'lib-item', title: assetLabel(c), onClick: () => addCharacter(c) });
      item.appendChild(h('img', { src: iconUrl(c.id, 'color'), loading: 'lazy', style: { width: '100%', height: '100%', objectFit: 'contain' } }));
      grid.appendChild(item);
    }
    sec.appendChild(grid);
  }

  async function addCharacter(c) {
    toast(t('loading'));
    try {
      const asset = await fetchIcon(c.id, 'color', null);
      app.addElement(elementFromAsset({ ...asset, name: assetLabel(c) }), { forceColorMode: true });
    } catch (e) { toast(t('loadFailed', { msg: e.message }), 'danger'); }
  }

  function renderOnline(sec, kind) {
    const st = online[kind];

    const searchBox = h('input', { class: 'lib-search',
      placeholder: kind === 'color' ? t('colorSearchPh') : t('lineSearchPh'),
      value: st.typed || '' });

    // Category dropdown. A leading "Search results" option shows up only while the user is
    // typing a free search (st.cat === null), so the box reflects the active state.
    const cats = h('select', { class: 'lib-select',
      onChange: (e) => { const label = e.target.value; if (BROWSE[kind][label] != null) selectCat(label); } });
    const searchOpt = h('option', { value: '__search', disabled: true }, t('searchResults'));
    cats.appendChild(searchOpt);
    // Show a count ONLY for categories we've already loaded (real, verified). Others show just the
    // name until visited — then the label updates in place with the true count.
    const optNodes = {};
    const optLabel = (label) => { const n = realCounts[kind][label]; return n != null ? `${tcat(label)} (${n})` : tcat(label); };
    for (const label of Object.keys(BROWSE[kind])) {
      const opt = h('option', { value: label }, optLabel(label));
      optNodes[label] = opt;
      cats.appendChild(opt);
    }

    const info = h('div', { style: { fontSize: '11px', color: 'var(--text-dim)', margin: '8px 0' } },
      kind === 'color' ? t('coloredHint') : t('lineHint'));
    const grid = h('div', { class: 'lib-grid' });

    // Quick-access chips: show the user's starred icons and their most recently added ones.
    const chip = (label, key) => h('button', { class: 'btn small', style: { fontSize: '12px' },
      onClick: () => {
        st.typed = ''; searchBox.value = ''; st.cat = null; highlight();
        const ids = listFor(key, kind);
        run(Promise.resolve(ids), null);
        info.textContent = ids.length ? t('resultsCount', { n: ids.length }) : t('noFavYet');
      } }, label);
    const chips = h('div', { style: { display: 'flex', gap: '6px', margin: '6px 0' } },
      chip([icon('star', 13), ` ${t('favorites')}`], FAV_KEY), chip([icon('clock', 13), ` ${t('recent')}`], RECENT_KEY));

    function highlight() {
      searchOpt.hidden = st.cat != null;
      cats.value = st.cat != null ? st.cat : '__search';
    }
    function selectCat(label) {
      st.typed = ''; searchBox.value = ''; st.cat = label; highlight();
      run(browseIcons(kind, label), label);
    }

    let timer;
    searchBox.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const v = searchBox.value.trim();
        st.typed = v; st.cat = v ? null : 'الكل'; highlight();
        run(v ? searchCombined(v, kind, 400) : browseIcons(kind, 'الكل'), v ? null : 'الكل');
      }, 350);
    });

    // Load a result set (a full local category or a combined search) into the grid, remembering
    // the REAL count so the dropdown always shows the number the grid will actually render.
    let runId = 0;
    async function run(promise, label) {
      const id = ++runId;
      info.textContent = t('searching');
      grid.innerHTML = '';
      try {
        const ids = await promise;
        if (id !== runId) return; // superseded by a newer selection
        st.ids = ids;
        fillGrid(ids);
        info.textContent = ids.length ? t('resultsCount', { n: ids.length }) : t('noResultsTry');
        if (label != null) {
          realCounts[kind][label] = ids.length;
          if (optNodes[label]) optNodes[label].textContent = optLabel(label);
        }
      } catch (e) { if (id === runId) info.textContent = t('searchFailed'); }
    }

    // Chunked rendering: result sets can now be tens of thousands of icons ("الكل" alone is
    // 30k+), so we append the grid in slices of 150 and let an IntersectionObserver sentinel
    // pull in the next slice as the user scrolls — smooth no matter the total.
    function fillGrid(ids) {
      grid.innerHTML = '';
      let rendered = 0;
      const CHUNK = 150;
      const sentinel = h('div', { style: { gridColumn: '1 / -1', height: '8px' } });
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) more();
      }, { rootMargin: '600px' });
      const more = () => {
        const end = Math.min(ids.length, rendered + CHUNK);
        const frag = document.createDocumentFragment();
        for (; rendered < end; rendered++) {
          const id = ids[rendered];
          const item = h('div', { class: 'lib-item', title: iconLabel(id.split(':')[1] || id), onClick: () => addIcon(id), style: { position: 'relative' } });
          const imgStyle = { width: '100%', height: '100%', objectFit: 'contain' };
          // The section decides the look: line = always grayscale, color = always colored.
          if (kind === 'line') imgStyle.filter = 'grayscale(1) brightness(0.35)';
          item.appendChild(h('img', { src: iconUrl(id, kind, kind === 'line' ? '#1f2933' : null), loading: 'lazy', style: imgStyle }));
          // Star toggle (top corner): click stars/unstars without adding the icon to the board.
          const fav = isFav(kind, id);
          const star = h('button', {
            class: 'lib-star', title: fav ? t('unfavorite') : t('favorite'),
            style: { position: 'absolute', top: '2px', insetInlineEnd: '2px', border: 'none', background: 'transparent',
              cursor: 'pointer', lineHeight: '1', padding: '1px', color: '#e2a400', opacity: fav ? '1' : '0.3' },
            onClick: (e) => {
              e.stopPropagation();
              const on = toggleFav(kind, id);
              star.innerHTML = ''; star.appendChild(icon(on ? 'star-filled' : 'star', 13));
              star.style.opacity = on ? '1' : '0.3';
              star.title = on ? t('unfavorite') : t('favorite');
            },
          }, icon(fav ? 'star-filled' : 'star', 13));
          item.appendChild(star);
          frag.appendChild(item);
        }
        grid.insertBefore(frag, sentinel);
        if (rendered >= ids.length) { io.disconnect(); sentinel.remove(); }
      };
      grid.appendChild(sentinel);
      io.observe(sentinel);
      more();
    }

    async function addIcon(id) {
      toast(t('loading'));
      pushRecent(kind, id); // remember for the "recent" chip
      try {
        const asset = await fetchIcon(id, kind, kind === 'line' ? '#1f2933' : null);
        const el = elementFromAsset({ ...asset, name: iconLabel(asset.name) });
        // the section decides the color mode: colored stays colored, line stays mono
        el.colorMode = kind === 'line' ? 'mono' : 'original';
        if (kind === 'line') el.color = '#1f2933';
        app.addElement(el, { forceColorMode: true });
      } catch (e) { toast(t('loadFailed', { msg: e.message }), 'danger'); }
    }

    // Fill in the REAL count for EVERY category up front, so numbers are visible immediately —
    // not only after a category is opened. Once the full collections are downloaded (a single
    // fetch per set, cached for the session), every count is computed LOCALLY in one pass — no
    // per-category network requests at all — and always equals what the grid will render.
    async function prefetchCounts() {
      for (const label of Object.keys(BROWSE[kind])) {
        if (realCounts[kind][label] != null) { if (optNodes[label]) optNodes[label].textContent = optLabel(label); continue; }
        try { realCounts[kind][label] = (await browseIcons(kind, label)).length; }
        catch { continue; } // network hiccup — leave count blank rather than fake
        if (optNodes[label]) optNodes[label].textContent = optLabel(label);
      }
    }

    sec.append(searchBox, cats, chips, info, grid);
    highlight();

    if (st.ids) {
      fillGrid(st.ids);
      info.textContent = t('resultsCount', { n: st.ids.length });
    } else if (st.cat != null) {
      run(browseIcons(kind, st.cat), st.cat);
    } else {
      run(searchCombined(st.typed, kind, 400), null);
    }
    prefetchCounts(); // background — populate every category's real count
  }

  app._library = render;
  render();
}

// Exported so the empty-board guide on the stage can offer "Add text" directly.
export function addTextDialog(app) {
  const ta = h('textarea', { placeholder: t('writeHere'), style: { width: '100%', minHeight: '70px', padding: '8px', borderRadius: '8px', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', fontFamily: 'inherit', fontSize: '15px' } });
  const body = h('div', {}, h('div', { class: 'field' }, h('label', {}, t('textLabel')), ta));
  setTimeout(() => ta.focus(), 50);
  modal({ title: t('addTextTitle'), body, okText: t('addAction'), onOk: () => { const v = ta.value.trim(); if (v) app.addElement(elementText(v)); } });
}

function showUploadOptionsModal(app, options, onSelect) {
  const selectNode = h('select', { style: { width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)' } },
    ...options.map(([val, label]) => h('option', { value: val }, label))
  );

  const body = h('div', { class: 'field' },
    h('label', { style: { display: 'block', marginBottom: '8px', color: 'var(--text-dim)', fontSize: '14px' } }, t('uploadDrawMethodLabel')),
    selectNode,
    h('div', { style: { marginTop: '12px', fontSize: '12px', color: 'var(--text-dim)', fontStyle: 'italic', lineHeight: '1.4' } }, t('uploadDrawMethodHint'))
  );

  modal({
    title: t('uploadDrawMethodTitle'),
    body,
    okText: t('addAction'),
    onOk: () => {
      onSelect(selectNode.value);
    }
  });
}

function uploadFile(app) {
  const input = h('input', { type: 'file', accept: 'image/*,.svg', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    const isSvg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
    const reader = new FileReader();
    if (isSvg) {
      reader.onload = () => {
        try {
          const parsed = parseSVG(reader.result);
          const animOpts = [
            ['draw', t('animDraw')],
            ['draw-stroke-only', t('animDrawStrokeOnly')],
            ['draw-fill-only', t('animDrawFillOnly')],
            ['wipe', t('animReveal')],
            ['fade', t('animFade')],
            ['pop', t('animPop')]
          ];
          showUploadOptionsModal(app, animOpts, (chosenAnim) => {
            app.addElement(elementFromAsset({
              name: file.name.replace(/\.svg$/i, ''),
              vb: parsed.vb,
              paths: parsed.paths
            }, { anim: chosenAnim }));
          });
        } catch (e) { toast(t('invalidSvg', { msg: e.message }), 'danger'); }
      };
      reader.readAsText(file);
    } else {
      reader.onload = () => {
        const src = reader.result;
        const probe = new Image();
        probe.onload = () => {
          const animOpts = [
            ['wipe', t('animReveal')],
            ['fade', t('animFade')],
            ['pop', t('animPop')]
          ];
          showUploadOptionsModal(app, animOpts, (chosenAnim) => {
            app.addElement(elementImage(src, probe.naturalWidth || 300, probe.naturalHeight || 300, file.name.replace(/\.[^.]+$/, ''), { anim: chosenAnim }));
          });
        };
        probe.onerror = () => toast(t('imageLoadFailed'), 'danger');
        probe.src = src;
      };
      reader.readAsDataURL(file);
    }
  });
  input.click();
}
