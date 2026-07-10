import { Project } from '../engine/project.js';
import { Scene } from '../engine/scene.js';
import { Element } from '../engine/element.js';
import { Player } from '../engine/player.js';
import { AudioManager } from '../engine/audio.js';
import { saveProject, loadProject, setCurrentId, pushBackup } from '../data/projectStore.js';
import { h, toast, studioChooser, confirmDialog } from './components.js';
import { buildLibrary } from './library.js';
import { buildTimeline } from './timeline.js';
import { buildProperties } from './properties.js';
import { buildTransport } from './transport.js';
import { buildTopbar } from './topbar.js';
import { mountCanvasInteractions } from './canvasView.js';
import { t, applyDocLang, setLang } from './i18n.js';
import { ensureTextEngine } from '../engine/textPaths.js';

const LS_KEY = 'scribestudio.project.v1';

export class App {
  constructor(projectData = null) {
    if (projectData) {
      this.project = Project.fromJSON(projectData);
      this._freshStart = false;
    } else {
      const loaded = this._load();
      this.project = loaded || new Project();
      this._freshStart = !loaded; // brand-new session with no saved work → ask which studio
    }
    this.canvas = document.getElementById('canvas');
    this.audio = new AudioManager();
    if (this.project.audio?.src) this.audio.load(this.project.audio.src, this.project.audio.volume ?? 1);
    this.player = new Player(this.canvas, this.project);
    this.player.audio = this.audio;
    this.player.renderer.setHandConfig(this.project.hand);
    this.player.renderer.handScale = this.project.handScale ?? 0.62;
    this._watchHand?.();
    this.selectedIds = [];
    this.defaultColorMode = 'original'; // global: 'original' (colored) | 'mono'
    this._autosaveTimer = null;
  }

  get scene() { return this.player.scene; }
  // Selection is a multi-element set. `selectedId` (the PRIMARY = most recently added) is kept as a
  // getter/setter so the entire single-select codebase (properties panel, keyboard, history) works
  // unchanged: reads return the primary, and assigning collapses the selection to that one element.
  get selectedId() { return this.selectedIds.length ? this.selectedIds[this.selectedIds.length - 1] : null; }
  set selectedId(id) { this.selectedIds = id == null ? [] : [id]; }
  get selected() { return this.scene?.elements.find((e) => e.id === this.selectedId) || null; }
  // Every currently-selected element, in selection order (last = primary).
  selectedElements() {
    const s = this.scene;
    if (!s) return [];
    return this.selectedIds.map((id) => s.elements.find((e) => e.id === id)).filter(Boolean);
  }

  mount() {
    applyDocLang(); // set <html lang/dir> for the saved/default language before first paint
    this.canvas.width = this.project.width;
    this.canvas.height = this.project.height;
    this._fitStage();
    window.addEventListener('resize', () => { this._fitStage(); this.refreshOverlay(); });
    // Re-fit whenever the stage container actually changes size — covers layout settling
    // on first load (fonts, panel reflow, scrollbars) which otherwise left the board sized
    // wrong (e.g. far too large) until the next window resize.
    const wrap = document.getElementById('stage-wrap');
    if (window.ResizeObserver && wrap) {
      let raf = 0;
      const ro = new ResizeObserver(() => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => { this._fitStage(); this.player.draw(); this.refreshOverlay(); });
      });
      ro.observe(wrap);
    }

    this.player.onTick = (t, dur) => this.onTick(t, dur);
    this.player.onEnd = () => this.refreshTransport();
    this.player.onSceneSwitch = (id) => {
      this.selectedId = null;
      this.refreshAll();
    };

    buildTopbar(this);
    buildLibrary(this);
    buildProperties(this);
    buildTransport(this);
    buildTimeline(this);
    mountCanvasInteractions(this);

    // Preload voiceover for the initial active scene on boot
    const initScene = this.scene;
    if (initScene && initScene.audio && initScene.audio.src) {
      this.audio.loadVoiceOver(initScene.audio.src);
    }

    this.player.draw();
    this.refreshAll();
    this.initHistory(); // baseline snapshot so the first edit is undoable
    this._bindKeys();
    this._preloadFonts();
    // load the real-handwriting engine (HarfBuzz + opentype + font) and redraw when ready
    ensureTextEngine().then((ok) => { if (ok) this.player.draw(); });
    toast(t('welcome'), 'good');

    // Fresh session with no saved work: ask which studio to create the project in. The choice is
    // made once, up front, and fixes project.kind for the whole project (no switching later).
    if (this._freshStart) this.chooseInitialStudio();
    else this._notifyLegacyAudio();

    // Rolling safety-net backups every 5 minutes (a fatal mistake can be rolled back from the
    // gallery even after autosave overwrote the main record). Skips no-op ticks internally.
    this._backupTimer = setInterval(() => { try { pushBackup(this.project.toJSON()); } catch {} }, 5 * 60 * 1000);
  }

  chooseInitialStudio() {
    studioChooser((kind) => {
      this.project.kind = kind;
      this.player.draw();
      this.refreshAll();
      this.scheduleAutosave();
    }, { canCancel: false });
  }

  // Switching studio flips straight to the OTHER mode (no picker — there are only two). It still
  // starts a brand-new empty project, since the two studios can't be mixed, so we warn first.
  switchStudio() {
    confirmDialog(t('switchStudioConfirm'), () => {
      const kind = this.project.kind === 'animation' ? 'whiteboard' : 'animation';
      this.project = new Project({ kind });
      this.player.project = this.project;
      this.player.setActiveScene(this.project.scenes[0].id);
      this.selectedId = null;
      this.canvas.width = this.project.width; this.canvas.height = this.project.height;
      this._fitStage(); this.refreshAll(); this.player.draw();
      this.scheduleAutosave();
      this.initHistory(); // fresh project → fresh history
    });
  }

  // Switch UI language: persist + flip direction, then rebuild the whole chrome so every
  // panel re-renders with the new strings.
  setLanguage(lang) {
    setLang(lang);

    // Auto-translate default project/scene names if they match standard defaults
    const defaultProjNames = ['New project', 'مشروع جديد', 'Yeni proje'];
    if (defaultProjNames.includes(this.project.name)) {
      this.project.name = t('defaultProject');
    }
    this.project.scenes.forEach((s) => {
      const match = s.name.match(/^(Scene|مشهد|Sahne)\s+(\d+)$/);
      if (match) {
        s.name = `${t('scene')} ${match[2]}`;
      }
    });

    this._topbar && this._topbar();
    this._library && this._library();
    this.refreshAll();
    this._fitStage();
    this.player.draw();
  }

  loadProject(project) {
    this.project = project;
    this.player.project = project;
    
    if (project.audio?.src) {
      this.audio.load(project.audio.src, project.audio.volume ?? 1);
    } else {
      this.audio.unload();
    }
    
    this.player.renderer.setHandConfig(project.hand);
    this.player.renderer.handScale = project.handScale ?? 0.62;
    this._watchHand(); // redraw once the hand image finishes loading (parity with openProjectId)

    if (project.scenes && project.scenes.length) {
      this.player.setActiveScene(project.scenes[0].id);
    }
    
    this.selectedId = null;
    this.canvas.width = project.width;
    this.canvas.height = project.height;
    this._fitStage();
    
    this.refreshAll();
    this.scheduleAutosave();
    this.initHistory(); // loaded/imported project starts its own history
    this._notifyLegacyAudio();
  }

  // Projects generated before the neural-voice fix carry `speech:` audio sources that now play as
  // silence. Warn once on load so the user knows to regenerate instead of wondering why it's quiet.
  _notifyLegacyAudio() {
    const legacy = this.project?.scenes?.some((s) => typeof s.audio?.src === 'string' && s.audio.src.startsWith('speech:'));
    if (legacy) toast(t('legacySilentAudio'), 'warn');
  }

  // Canvas text only uses a web font once it is actually loaded; preload the weights
  // we use (incl. Arabic) and redraw when ready so text isn't drawn in a fallback.
  async _preloadFonts() {
    if (!document.fonts) return;
    try {
      await Promise.all([
        document.fonts.load('400 64px "Cairo"', 'أبجد'),
        document.fonts.load('700 64px "Cairo"', 'أبجد'),
        document.fonts.load('900 64px "Cairo"', 'أبجد'),
      ]);
      await document.fonts.ready;
    } catch {}
    this._fitStage(); // fonts can shift the layout; re-fit so the board isn't mis-sized
    this.player.draw();
    this.refreshOverlay();
  }

  _fitStage() {
    const wrap = document.getElementById('stage-wrap');
    const stage = document.getElementById('stage');
    const pad = 32;
    const availW = wrap.clientWidth - pad;
    const availH = wrap.clientHeight - pad - 28;
    const ar = this.project.width / this.project.height;
    let w = availW;
    let hh = w / ar;
    if (hh > availH) { hh = availH; w = hh * ar; }
    stage.style.width = `${Math.floor(w)}px`;
    stage.style.height = `${Math.floor(hh)}px`;
    this.displayScale = w / this.project.width;
  }

  // ---- selection ----
  // Select an element. `additive` (Shift-click) toggles it in/out of the current set; otherwise the
  // selection is replaced. Passing null clears everything. Single-select is the additive-off path.
  select(id, { additive = false } = {}) {
    if (additive && id != null) {
      const i = this.selectedIds.indexOf(id);
      if (i >= 0) this.selectedIds.splice(i, 1);
      else this.selectedIds.push(id);
    } else {
      this.selectedId = id;
    }
    this.refreshTimeline();
    this.refreshProperties();
    this.refreshOverlay();
  }

  // Replace the selection with an explicit list of ids (used by the marquee/rubber-band).
  selectMany(ids) {
    this.selectedIds = [...new Set(ids)];
    this.refreshTimeline();
    this.refreshProperties();
    this.refreshOverlay();
  }

  // ---- mutations ----
  addElement(el, { select = true, center = true, forceColorMode = false } = {}) {
    if (!forceColorMode && (el.type === 'svg' || el.type === 'shape')) el.colorMode = this.defaultColorMode;
    if (center) { el.x = this.project.width / 2; el.y = this.project.height / 2; }
    // Fit art onto the board in BOTH studios. Whiteboard only gently zooms the camera on each
    // element as it's drawn (~1.0–1.3×, see renderer buildZoomKeyframes), so the art itself must
    // still fit on the board — sizing it 2× the board made shapes overflow far past the edges.
    // Whiteboard gets a slightly larger fraction than motion so drawn art fills the frame nicely.
    const isMotion = this.project.kind === 'animation';
    const maxDim = Math.min(this.project.width, this.project.height) * (isMotion ? 0.38 : 0.55);
    const big = Math.max(el.vb[0], el.vb[1]);
    if (el.type !== 'text' && big > 0) el.scale = maxDim / big;
    this.scene.add(el);
    this.player.seek(this.scene.duration()); // jump to end so new element is visible
    if (select) this.select(el.id);
    this.refreshAll();
    this.scheduleAutosave();
    toast(t('added', { name: el.name }));
  }

  updateSelected(patch, opts = {}) {
    const el = this.selected;
    if (!el) return;
    Object.assign(el, patch);
    if ('paths' in patch || 'text' in patch || 'fontSize' in patch || 'fontFamily' in patch || 'fontWeight' in patch
      || 'italic' in patch || 'underline' in patch || 'letterSpacing' in patch || 'lineHeight' in patch) el.invalidate();

    // Timing edits (speed/delay/pause/exit) change the scene duration, so keep the
    // playhead inside the new duration and refresh the time readout + scrubber live.
    const timingChanged = 'drawTime' in patch || 'delay' in patch || 'pause' in patch
      || 'exit' in patch || 'exitTime' in patch || 'motion' in patch || 'spin' in patch;
    if (timingChanged) {
      this.player.seek(Math.min(this.player.time, this.player.duration())); // clamps + redraws
      this.refreshTransport();
    } else {
      this.player.draw();
    }
    this.refreshTimeline();
    this.refreshOverlay();
    if (opts.rebuild) this.refreshProperties(); // for discrete controls (presets, toggles)
    this.scheduleAutosave();
  }

  deleteSelected() {
    const els = this.selectedElements();
    if (!els.length) return;
    for (const el of els) this.scene.remove(el.id);
    this.selectedIds = [];
    this.player.seek(Math.min(this.player.time, this.scene.duration()));
    this.refreshAll();
    this.scheduleAutosave();
  }

  duplicateSelected() {
    const els = this.selectedElements();
    if (!els.length) return;
    const newIds = [];
    for (const el of els) {
      const c = new Element({ ...el.toJSON(), id: undefined, x: el.x + 30, y: el.y + 30, name: el.name + t('copySuffix') });
      this.scene.add(c);
      newIds.push(c.id);
    }
    this.selectedIds = newIds;
    this.refreshAll();
    this.scheduleAutosave();
  }

  // Nudge the selected element(s) (arrow keys). Move stays within one undo step via the debounced
  // history in scheduleAutosave, so a burst of arrow presses — across the whole group — coalesces.
  nudgeSelected(dx, dy) {
    const els = this.selectedElements();
    if (!els.length) return;
    for (const el of els) { el.x += dx; el.y += dy; }
    this.player.draw();
    this.refreshOverlay();
    this.scheduleAutosave();
  }

  // Scale the selected element(s) around their own centers (+/- keys). Clamped per element.
  resizeSelected(factor) {
    const els = this.selectedElements().filter((el) => el.scale != null);
    if (!els.length) return;
    for (const el of els) el.scale = Math.max(0.05, Math.min(20, el.scale * factor));
    this.player.draw();
    this.refreshOverlay();
    this.scheduleAutosave();
  }

  // In-memory clipboard (survives scene switches): ⌘C stores the selected element(s), ⌘V clones them
  // into the CURRENT scene keeping their relative layout, so groups can be moved/copied across scenes.
  copySelected() {
    const els = this.selectedElements();
    if (els.length) { this._clipboard = els.map((el) => el.toJSON()); toast(t('copied'), 'good'); }
  }
  pasteClipboard() {
    if (!this._clipboard || !this._clipboard.length) return;
    const newIds = [];
    for (const data of this._clipboard) {
      const c = new Element({ ...data, id: undefined, x: (data.x || 0) + 30, y: (data.y || 0) + 30 });
      this.scene.add(c);
      newIds.push(c.id);
    }
    this.selectedIds = newIds;
    this.refreshAll();
    this.scheduleAutosave();
    toast(t('pasted'), 'good');
  }

  // ---- hand ----
  setHand(hand) {
    this.project.hand = hand;
    this.player.renderer.setHandConfig(hand);
    this._watchHand();
    this.player.draw();
    this.refreshProperties();
    this.scheduleAutosave();
  }

  // update hand without rebuilding the properties panel (keeps sliders live)
  setHandLive(hand) {
    this.project.hand = hand;
    this.player.renderer.setHandConfig(hand);
    this._watchHand();
    this.player.draw();
    this.scheduleAutosave();
  }

  _watchHand() {
    const img = this.player?.renderer?.hand;
    if (img && !img.complete) img.addEventListener('load', () => this.player.draw(), { once: true });
  }

  // ---- scenes ----
  addScene() { const s = this.project.addScene(); this.player.setActiveScene(s.id); this.selectedId = null; this.refreshAll(); this.scheduleAutosave(); }
  switchScene(id) { this.player.setActiveScene(id); this.selectedId = null; this.refreshAll(); }
  removeScene(id) {
    if (this.project.removeScene(id)) {
      if (this.player.activeSceneId === id) this.player.setActiveScene(this.project.scenes[0].id);
      this.selectedId = null; this.refreshAll(); this.scheduleAutosave();
    } else toast(t('cantDeleteScene'), 'danger');
  }
  clearAllScenes() {
    this.project.scenes.forEach((s) => s.dispose?.()); // release the discarded scenes' measure DOM
    this.project.scenes = [new Scene({ name: `${t('scene')} 1` })];
    this.player.setActiveScene(this.project.scenes[0].id);
    this.selectedId = null;
    this.refreshAll();
    this.scheduleAutosave();
    toast(t('allScenesDeleted'), 'good');
  }

  // ---- ticks / refresh ----
  onTick(t, dur) {
    const seek = document.getElementById('seek-range');
    if (seek && document.activeElement !== seek) seek.value = String((t / dur) * 1000 || 0);
    const tl = document.getElementById('time-label');
    if (tl) tl.textContent = `${fmt(t)} / ${fmt(dur)}`;
    this.refreshOverlay();
  }

  // Re-tint the whole UI by studio so you always know which mode you're in: whiteboard = teal,
  // motion graphics = purple. Setting --accent / --accent-2 cascades through every surface that
  // uses them (buttons, play button, selection, timeline tabs, sliders, library hover, …). A
  // data-studio attribute lets the CSS add a mode-coloured strip on the top bar as an extra cue.
  applyStudioTheme() {
    const isMotion = this.project.kind === 'animation';
    const root = document.documentElement;
    root.style.setProperty('--accent', isMotion ? '#7c5cff' : '#38d39f');
    root.style.setProperty('--accent-2', isMotion ? '#b45cff' : '#2bb6c9');
    root.setAttribute('data-studio', isMotion ? 'motion' : 'whiteboard');
  }

  refreshAll() {
    this.applyStudioTheme(); // keep the mode colour theme in sync with the current project
    this._topbar && this._topbar(); // keep the studio badge / switch button in sync
    this.refreshTimeline();
    this.refreshProperties();
    this.refreshTransport();
    this.refreshOverlay();
    this.refreshMeta();
    this.refreshEmptyGuide();
  }
  // First-time guide shown ON the board while the active scene is empty: a 3-step word walkthrough
  // plus two real starting points (add text / AI Director). The card sits over the white stage but
  // lets stage clicks pass through everywhere except its own buttons; it disappears the moment the
  // scene has an element (every mutation funnels through refreshAll) and returns on empty scenes.
  refreshEmptyGuide() {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const existing = document.getElementById('empty-guide');
    const show = !!this.scene && this.scene.elements.length === 0 && !this.player.playing;
    if (!show) { existing?.remove(); return; }
    existing?.remove(); // rebuild so a language switch re-translates the card
    const step = (n, key) => h('div', { class: 'eg-step' },
      h('span', { class: 'eg-num' }, String(n)),
      h('span', {}, t(key)),
    );
    const guide = h('div', { id: 'empty-guide', class: 'empty-guide' },
      h('div', { class: 'eg-card' },
        h('div', { class: 'eg-title' }, t('emptyTitle')),
        step(1, 'emptyStep1'),
        step(2, 'emptyStep2'),
        step(3, 'emptyStep3'),
        h('div', { class: 'eg-actions' },
          h('button', { class: 'btn small', onClick: () => import('./library.js').then((m) => m.addTextDialog(this)) }, t('emptyAddText')),
          h('button', { class: 'btn small primary', onClick: () => import('./aiPanel.js').then((m) => m.showAiPanel(this)) }, t('emptyTryAi')),
        ),
      ),
    );
    stage.appendChild(guide);
  }

  refreshTimeline() { this._timeline && this._timeline(); }
  refreshProperties() { this._properties && this._properties(); }
  refreshTransport() { this._transport && this._transport(); }
  refreshOverlay() { this._overlay && this._overlay(); }
  refreshMeta() {
    const m = document.getElementById('stage-meta');
    if (!m) return;
    m.innerHTML = '';
    const total = this.project.totalDuration();
    m.append(
      span(`${this.project.width}×${this.project.height}`),
      span(t('elementsCount', { n: this.scene?.elements.length || 0 })),
      span(t('scenesCount', { n: this.project.scenes.length })),
      span(t('totalDuration', { dur: fmt(total) })),
    );
  }

  // ---- history (undo / redo) ----
  // A stack of full-project snapshots. Every mutation funnels through scheduleAutosave(), so we
  // record there — debounced, which naturally coalesces a continuous gesture (dragging an element,
  // sliding a value) into ONE undoable step instead of dozens. index points at the current state;
  // undo/redo just walk it. Snapshots are JSON strings so restoring is a clean Project.fromJSON.
  initHistory() {
    this._hist = { stack: [this._snapshot()], index: 0, limit: 50, timer: null };
    this._refreshHistoryUI();
  }
  // Snapshot the project for the undo stack WITHOUT the heavy audio data-URLs. Narration/music are
  // multi-megabyte data-URLs that never change during ordinary edits, so carrying them across a
  // 50-deep history multiplied memory into the hundreds of MB (and made each undo slow). We strip
  // each audio.src into a side-map (keyed so restore can reattach the exact object present at that
  // step) and leave a tiny marker — `__audio:<key>:<len>` — in the stringified snapshot. The len
  // discriminator keeps add/remove/replace-audio distinguishable so those actions stay undoable.
  _snapshot() {
    const data = this.project.toJSON();
    const audio = {};
    const strip = (obj, key) => {
      if (obj && obj.src) { audio[key] = obj; return { ...obj, src: `__audio:${key}:${String(obj.src).length}` }; }
      return obj;
    };
    const light = {
      ...data,
      audio: strip(data.audio, '__project'),
      scenes: data.scenes.map((s) => ({ ...s, audio: strip(s.audio, s.id) })),
    };
    return { p: JSON.stringify(light), audio, sel: this.selectedId, scene: this.player.activeSceneId };
  }
  _recordHistory() {
    if (!this._hist) return;
    clearTimeout(this._hist.timer);
    this._hist.timer = setTimeout(() => this._commitHistory(), 450);
  }
  _commitHistory() {
    const h = this._hist;
    if (!h) return;
    clearTimeout(h.timer); h.timer = null;
    const snap = this._snapshot();
    if (h.stack[h.index] && h.stack[h.index].p === snap.p) return; // nothing structural changed
    h.stack = h.stack.slice(0, h.index + 1); // a new edit after undo discards the redo branch
    h.stack.push(snap);
    if (h.stack.length > h.limit + 1) h.stack.shift();
    h.index = h.stack.length - 1;
    this._refreshHistoryUI();
  }
  canUndo() { return !!this._hist && (this._hist.timer ? this._hist.index >= 0 : this._hist.index > 0); }
  canRedo() { return !!this._hist && !this._hist.timer && this._hist.index < this._hist.stack.length - 1; }
  undo() {
    if (!this._hist) return;
    this._commitHistory(); // flush any pending coalesced edit first
    const h = this._hist;
    if (h.index <= 0) return;
    h.index--;
    this._restoreSnapshot(h.stack[h.index]);
  }
  redo() {
    const h = this._hist;
    if (!h || h.index >= h.stack.length - 1) return;
    h.index++;
    this._restoreSnapshot(h.stack[h.index]);
  }
  _restoreSnapshot(snap) {
    // Reattach the audio objects stripped out in _snapshot before rebuilding the project, so the
    // restored scenes carry their real narration/music srcs (not the tiny markers).
    const data = JSON.parse(snap.p);
    const audio = snap.audio || {};
    const unstrip = (obj, key) => (obj && audio[key]) ? audio[key] : (obj && String(obj.src).startsWith('__audio:') ? { ...obj, src: null } : obj);
    data.audio = unstrip(data.audio, '__project');
    data.scenes.forEach((s) => { s.audio = unstrip(s.audio, s.id); });

    this.project = Project.fromJSON(data);
    this.player.project = this.project;
    // Keep the background-music track in sync with the restored state (e.g. undoing "add music").
    if (this.project.audio?.src) this.audio.load(this.project.audio.src, this.project.audio.volume ?? 1);
    else this.audio.unload();
    const scene = this.project.scenes.find((s) => s.id === snap.scene) || this.project.scenes[0];
    this.player.setActiveScene(scene.id);
    this.player.renderer.setHandConfig(this.project.hand);
    this.player.renderer.handScale = this.project.handScale ?? 0.62;
    this.selectedId = this.scene?.elements.some((e) => e.id === snap.sel) ? snap.sel : null;
    this.canvas.width = this.project.width; this.canvas.height = this.project.height;
    this._fitStage();
    this.refreshAll();
    this.player.draw();
    this.save(true); // persist the restored state without touching history
    this._refreshHistoryUI();
  }
  _refreshHistoryUI() { this._topbar && this._topbar(); }

  // ---- persistence ----
  scheduleAutosave() {
    clearTimeout(this._autosaveTimer);
    this._autosaveTimer = setTimeout(() => this.save(true), 800);
    this._recordHistory(); // capture this change for undo (debounced → coalesces gestures)
  }
  save(silent = false) {
    try {
      this.project.audio = this.audio.el ? { name: this.project.audio?.name || t('audioDefaultName'), src: this.audio.el.src, volume: this.audio.volume } : null;
      const projJSON = this.project.toJSON();

      // Multi-project store: one record per project id, plus a small index entry with a thumbnail.
      // Practically unlimited (IndexedDB), so no localStorage quota juggling.
      saveProject(projJSON, this._thumbnail())
        .then(() => { if (!silent) toast(t('saved'), 'good'); })
        .catch((err) => {
          console.error('IndexedDB save failed:', err);
          if (!silent) toast(t('saveFailed'), 'danger');
        });
    } catch (e) {
      if (!silent) toast(t('saveFailed'), 'danger');
    }
  }

  // A small JPEG snapshot of the current board for the project gallery. Best-effort: a blank or
  // mid-render board just yields a plain thumbnail, never an error that would block saving.
  _thumbnail() {
    try {
      const W = 256, H = Math.round(W * this.project.height / this.project.width);
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(this.canvas, 0, 0, W, H);
      return c.toDataURL('image/jpeg', 0.6);
    } catch { return null; }
  }

  // Open another project from the gallery: persist the current one first (no data loss), then swap
  // the whole project in — mirrors importProject, but from the local store.
  async openProjectId(id) {
    const data = await loadProject(id);
    if (!data) { toast(t('projectMissing'), 'danger'); return; }
    this.save(true); // flush current before leaving it
    this.project = Project.fromJSON(data);
    this.player.project = this.project;
    this.player.setActiveScene(this.project.scenes[0].id);
    this.player.renderer.setHandConfig(this.project.hand);
    this.player.renderer.handScale = this.project.handScale ?? 0.62;
    this._watchHand();
    this.audio.unload();
    if (this.project.audio?.src) this.audio.load(this.project.audio.src, this.project.audio.volume ?? 1);
    this.selectedId = null;
    this.canvas.width = this.project.width; this.canvas.height = this.project.height;
    this._fitStage(); this.refreshAll(); this.player.draw();
    await setCurrentId(id);
    this.initHistory();
    toast(t('projectOpened', { name: this.project.name }), 'good');
    this._notifyLegacyAudio();
  }
  _load() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const proj = Project.fromJSON(raw);
        // Translate default names on initial load if they match defaults
        const defaultProjNames = ['New project', 'مشروع جديد', 'Yeni proje'];
        if (defaultProjNames.includes(proj.name)) {
          proj.name = t('defaultProject');
        }
        proj.scenes.forEach((s) => {
          const match = s.name.match(/^(Scene|مشهد|Sahne)\s+(\d+)$/);
          if (match) {
            s.name = `${t('scene')} ${match[2]}`;
          }
        });
        return proj;
      }
    } catch {}
    return null;
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.code === 'Space') { e.preventDefault(); this.player.toggle(); this.refreshTransport(); }
      if (e.key === 'Delete' || e.key === 'Backspace') { if (this.selectedId) { e.preventDefault(); this.deleteSelected(); } }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); this.save(); }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicateSelected(); }
      // Undo / Redo — ⌘Z / ⌘⇧Z (and ⌘Y for Windows-style redo)
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.redo(); }
      // Copy / paste elements (works across scenes)
      if (mod && e.key.toLowerCase() === 'c') { if (this.selectedId) { e.preventDefault(); this.copySelected(); } }
      if (mod && e.key.toLowerCase() === 'v') { if (this._clipboard) { e.preventDefault(); this.pasteClipboard(); } }
      // Escape deselects
      if (e.key === 'Escape') { if (this.selectedId) { e.preventDefault(); this.select(null); } }
      // Arrow keys nudge the selected element (Shift = larger step)
      if (this.selectedId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !mod) {
        e.preventDefault();
        const s = e.shiftKey ? 25 : 4;
        this.nudgeSelected(e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0,
          e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0);
      }
      // +/- resize the selected element
      if (this.selectedId && !mod && (e.key === '+' || e.key === '=' || e.key === 'Add')) { e.preventDefault(); this.resizeSelected(1.1); }
      if (this.selectedId && !mod && (e.key === '-' || e.key === '_' || e.key === 'Subtract')) { e.preventDefault(); this.resizeSelected(1 / 1.1); }
    });
  }
}

function fmt(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60); const cs = Math.floor((s * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
function span(t) { const s = document.createElement('span'); s.textContent = t; return s; }
