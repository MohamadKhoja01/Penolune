import { Project } from '../engine/project.js';
import { Exporter } from '../engine/exporter.js';
import { FastExporter } from '../engine/fastExporter.js';
import { h, icon, toast, modal, menu, studioChooser } from './components.js';
import { download } from '../engine/util.js';
import { t, LANGS, getLang, setLang } from './i18n.js';

export function buildTopbar(app) {
  const root = document.getElementById('topbar-actions');

  function render() {
    root.innerHTML = '';
    // Keep the two everyday actions visible; tuck the rest into a tidy "File" menu so the
    // top bar stays uncluttered. A language menu lets the whole UI switch live.
    root.append(
      langMenu(app),
      h('button', { class: 'btn', title: t('myProjects'), onClick: () => import('./projects.js').then((m) => m.showProjects(app)) }, icon('grid'), t('myProjects')),
      h('button', { class: 'btn', onClick: () => newProject(app) }, icon('file-plus'), t('newProject')),
      undoRedo(app),
      studioControls(app),
      h('button', { class: 'btn', onClick: () => app.save() }, icon('save'), t('save')),
      menu(h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, icon('folder'), t('file'), '▾'), [
        { icon: 'folder', label: t('importProject'), onClick: () => importProject(app) },
        '-',
        { icon: 'video', label: t('exportMp4'), onClick: () => exportVideo(app, 'mp4') },
        { icon: 'download', label: t('exportJSON'), onClick: () => exportJSON(app) },
        { icon: 'image', label: t('savePng'), onClick: () => exportPNG(app) },
        { icon: 'type', label: t('exportSrt'), onClick: () => exportSRT(app) },
      ]),
      h('button', { 
        class: 'btn', 
        style: { border: '1px dashed var(--accent)', color: 'var(--accent)', marginRight: '4px' }, 
        onClick: () => {
          import('./aiPanel.js').then((m) => m.showAiPanel(app));
        } 
      }, icon('wand'), t('aiDirector')),
      h('button', { class: 'btn primary', onClick: () => exportVideo(app) }, icon('video'), t('exportVideo')),
    );
  }

  app._topbar = render;
  render();
}

// Undo / Redo pair. Disabled state reflects the app's history stack; the topbar re-renders after
// every edit (via app._refreshHistoryUI → _topbar) so the buttons stay in sync automatically.
function undoRedo(app) {
  const btn = (name, can, onClick, title) => h('button', {
    class: 'btn icon', title, disabled: can ? undefined : true,
    onClick: () => { if (can) onClick(); },
  }, icon(name, 16));
  // `undo-redo` lets CSS mirror the two arrows in RTL: with dir=rtl the button order flips, so the
  // back-arrow must also flip to keep pointing the intuitive "backwards" way for Arabic readers.
  return h('span', { class: 'undo-redo', style: { display: 'inline-flex', gap: '4px' } },
    btn('undo', app.canUndo(), () => app.undo(), t('undo')),
    btn('redo', app.canRedo(), () => app.redo(), t('redo')),
  );
}

// Current-studio badge (color-coded so the two modes are instantly distinguishable) plus a
// compact button to switch mode (which starts a fresh project — confirmed inside switchStudio).
function studioControls(app) {
  const isAnim = app.project.kind === 'animation';
  const tint = isAnim ? '124,92,255' : '56,211,159'; // purple = motion, teal = whiteboard
  const badge = h('span', {
    style: {
      display: 'inline-flex', alignItems: 'center', gap: '6px',
      padding: '5px 11px', borderRadius: '999px', fontSize: '12px', fontWeight: '700',
      background: `rgba(${tint},0.16)`, color: `rgb(${tint})`, border: `1px solid rgba(${tint},0.45)`,
    },
    title: isAnim ? t('motionModeHint') : t('whiteboardModeHint'),
  }, icon(isAnim ? 'video' : 'type', 14), isAnim ? t('modeMotion') : t('modeWhiteboard'));

  const switchBtn = h('button', { class: 'btn', title: isAnim ? t('switchToWhiteboard') : t('switchToMotion'),
    onClick: () => app.switchStudio() }, icon('rotate', 15), t('switchStudioShort'));

  return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '8px', marginInlineEnd: '4px' } }, badge, switchBtn);
}

// Language picker. Switching re-renders every panel and flips RTL/LTR via the app.
function langMenu(app) {
  const current = LANGS.find(([v]) => v === getLang());
  return menu(h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, icon('globe', 16), current ? current[1] : 'Language', '▾'),
    LANGS.map(([v, label]) => ({ label, onClick: () => app.setLanguage(v) })));
}

// New project is non-destructive now: the current project is saved to the gallery first, so
// "New" never wipes work — it just starts a fresh project alongside it.
function newProject(app) {
  app.save(true);
  // Pick the studio up front — the project's kind is fixed at creation and can't be switched.
  studioChooser((kind) => {
    app.project = new Project({ kind });
    app.player.project = app.project;
    app.player.setActiveScene(app.project.scenes[0].id);
    app.audio.unload();
    app.selectedId = null;
    app.canvas.width = app.project.width; app.canvas.height = app.project.height;
    app._fitStage(); app.refreshAll(); app.player.draw();
    app.initHistory(); // brand-new project → fresh, empty history
    app.save(true); // register the new project in the gallery index immediately
    toast(t('newProjectToast'));
  });
}

function exportJSON(app) {
  const blob = new Blob([JSON.stringify(app.project.toJSON(), null, 2)], { type: 'application/json' });
  download(`${app.project.name || 'penolune'}.json`, blob);
  toast(t('jsonExported'));
}

async function exportSRT(app) {
  const { buildSRT } = await import('../engine/srt.js');
  const srt = buildSRT(app.project);
  if (!srt.trim()) { toast(t('noNarrationForSrt'), 'warn'); return; }
  download(`${app.project.name || 'penolune'}.srt`, new Blob([srt], { type: 'text/plain;charset=utf-8' }));
  toast(t('srtExported'), 'good');
}

function importProject(app) {
  const input = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files[0]; input.remove();
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        // Route through the single load path so the imported project gets a FRESH undo history
        // (otherwise Ctrl+Z would jump back to the previous project), a legacy-silent-audio
        // notice, and an autosave into the gallery — none of which the old inline load did.
        app.loadProject(Project.fromJSON(r.result));
        toast(t('projectImported'), 'good');
      } catch (e) { toast(t('invalidFile'), 'danger'); }
    };
    r.readAsText(f);
  });
  input.click();
}

function exportPNG(app) {
  const a = document.createElement('a');
  a.href = app.canvas.toDataURL('image/png');
  a.download = `${app.scene.name || 'frame'}.png`;
  a.click();
  toast(t('frameSaved'));
}

async function exportVideo(app, format = 'webm') {
  // Prefer the faster-than-realtime WebCodecs path; fall back to the realtime recorder (WebM only)
  // if WebCodecs is unavailable. If neither works, nothing to do.
  const fast = await FastExporter.supported(format);
  const canRealtime = format === 'webm' && Exporter.supported();
  if (!fast && !canRealtime) { toast(t('videoUnsupported'), 'danger'); return; }
  let ext = format === 'mp4' ? 'mp4' : 'webm';
  app.player.pause();

  const bar = h('div', { style: { height: '10px', background: 'var(--bg-3)', borderRadius: '6px', overflow: 'hidden', marginTop: '6px' } });
  const fill = h('div', { style: { height: '100%', width: '0%', background: 'linear-gradient(90deg,var(--accent),var(--accent-2))', transition: 'width .1s' } });
  bar.appendChild(fill);
  const label = h('div', { style: { fontSize: '13px', color: 'var(--text-dim)', marginTop: '8px' } }, fast ? t('encodingFast') : t('recordingRealtime'));

  // Cancel button aborts the encoder between frames and rejects with an AbortError, which we
  // treat as a quiet cancellation (no error toast, no downloaded file).
  const controller = new AbortController();
  const cancelBtn = h('button', { class: 'btn', onClick: () => { cancelBtn.disabled = true; label.textContent = t('cancelling'); controller.abort(); } }, t('cancel'));
  const body = h('div', {},
    h('p', { style: { fontSize: '13px', color: 'var(--text-dim)' } }, t('exportSummary', { n: app.project.scenes.length, dur: fmt(app.project.totalDuration()) })),
    bar, label,
    h('div', { class: 'actions', style: { marginTop: '14px' } }, cancelBtn),
  );
  const backdrop = h('div', { class: 'modal-backdrop' });
  backdrop.appendChild(h('div', { class: 'modal' }, h('h2', {}, t('exportVideoTitle')), body));
  document.body.appendChild(backdrop);

  const signal = controller.signal;
  const isAbort = (e) => e && (e.name === 'AbortError' || signal.aborted);
  const onProgress = (p) => { fill.style.width = `${Math.round(p * 100)}%`; };
  try {
    let blob;
    if (fast) {
      try {
        blob = await new FastExporter(app.project, format).export({ onProgress, signal });
      } catch (e) {
        // A user cancel must NOT silently fall back to the realtime recorder — rethrow it.
        if (isAbort(e)) throw e;
        // WebCodecs path failed mid-run → fall back to the reliable realtime recorder (WebM).
        console.warn('Fast export failed, falling back to realtime:', e);
        if (!canRealtime) throw e;
        label.textContent = t('recordingRealtime'); fill.style.width = '0%';
        blob = await new Exporter(app.project, app.audio).export({ onProgress, signal });
        ext = 'webm'; // the recorder only produces WebM
      }
    } else {
      blob = await new Exporter(app.project, app.audio).export({ onProgress, signal });
      ext = 'webm';
    }
    label.textContent = t('exportDone');
    download(`${app.project.name || 'penolune'}.${ext}`, blob);
    setTimeout(() => backdrop.remove(), 700);
    toast(t('videoExported'), 'good');
  } catch (e) {
    backdrop.remove();
    if (isAbort(e)) { toast(t('exportCancelled'), 'warn'); }
    else { console.error(e); toast(t('exportFailed', { msg: e.message }), 'danger'); }
  } finally {
    app.player.draw();
  }
}

function fmt(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
