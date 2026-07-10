// "My Projects" gallery — open, rename, duplicate, or delete any saved project. Reads the
// lightweight index (thumbnails + metadata) so it opens instantly, and re-renders in place after
// every mutation. Creating a new project here saves the current one first, so nothing is ever lost.
import { h, icon, toast, confirmDialog, studioChooser } from './components.js';
import { getIndex, getCurrentId, deleteProject, deleteAllProjects, renameProject, saveProject, getBackups } from '../data/projectStore.js';
import { Project } from '../engine/project.js';
import { uid } from '../engine/util.js';
import { t } from './i18n.js';

function fmtDate(ts) {
  try { return new Date(ts).toLocaleString(); } catch { return ''; }
}

export async function showProjects(app) {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();
  const grid = h('div', { style: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: '14px', maxHeight: '60vh', overflowY: 'auto', padding: '4px 2px', marginTop: '10px',
  } });

  // "Delete all" clears the whole gallery in one tap; hidden while it's empty so it never invites a
  // no-op. It sits at the start of the footer, apart from Close, as it's a destructive action.
  const delAllBtn = h('button', { class: 'btn danger', onClick: () => removeAll(app, close, rerender) }, icon('trash', 14), t('deleteAllProjects'));

  const box = h('div', { class: 'modal', style: { maxWidth: '760px', width: '92vw' } },
    h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' } },
      h('h2', { style: { margin: 0 } }, t('myProjects')),
      h('button', { class: 'btn primary', onClick: () => newProject(app, close) }, icon('file-plus'), t('newProject')),
    ),
    grid,
    h('div', { class: 'actions', style: { justifyContent: 'space-between' } },
      delAllBtn,
      h('button', { class: 'btn ghost', onClick: close }, t('close')),
    ),
  );
  backdrop.appendChild(box);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);

  async function rerender() {
    const [list, currentId] = await Promise.all([getIndex(), getCurrentId()]);
    grid.innerHTML = '';
    delAllBtn.classList.toggle('hidden', !list.length);
    if (!list.length) {
      grid.appendChild(h('p', { style: { color: 'var(--text-dim)', gridColumn: '1 / -1', textAlign: 'center' } }, t('noProjects')));
      return;
    }
    for (const p of list) grid.appendChild(card(app, p, p.id === currentId, close, rerender));
  }
  rerender();
}

function card(app, p, isCurrent, close, rerender) {
  const isAnim = p.kind === 'animation';
  const tint = isAnim ? '124,92,255' : '56,211,159';
  const thumb = h('div', {
    style: {
      aspectRatio: '16 / 9', borderRadius: '10px', overflow: 'hidden', cursor: 'pointer',
      background: p.thumb ? `center/cover no-repeat url(${p.thumb})` : 'var(--bg-3)',
      border: isCurrent ? '2px solid var(--accent)' : '1px solid var(--border, rgba(255,255,255,0.12))',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    },
    title: t('open'),
    onClick: async () => { await app.openProjectId(p.id); close(); },
  }, p.thumb ? '' : icon(isAnim ? 'video' : 'type', 26));

  const badge = h('span', { style: {
    fontSize: '10px', fontWeight: '700', padding: '2px 7px', borderRadius: '999px',
    background: `rgba(${tint},0.16)`, color: `rgb(${tint})`,
  } }, isAnim ? t('modeMotion') : t('modeWhiteboard'));

  const nameEl = h('div', { style: { fontWeight: '700', fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, p.name || t('defaultProject'));

  const iconBtn = (name, title, onClick, danger) => h('button', {
    class: 'btn icon small' + (danger ? ' danger' : ''), title, onClick,
  }, icon(name, 14));

  const actions = h('div', { style: { display: 'flex', gap: '4px', marginTop: '6px' } },
    iconBtn('edit', t('rename'), () => startRename(nameEl, p, rerender)),
    iconBtn('copy', t('duplicate'), () => duplicate(p, rerender)),
    iconBtn('clock', t('backups'), () => showBackups(app, p, close)),
    iconBtn('trash', t('delete'), () => remove(app, p, isCurrent, close, rerender), true),
  );

  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px' } },
    thumb,
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'space-between' } }, nameEl, badge),
    h('div', { style: { fontSize: '11px', color: 'var(--text-dim)' } }, `${p.scenes || 0} · ${fmtDate(p.updatedAt)}`),
    actions,
  );
}

function startRename(nameEl, p, rerender) {
  const input = h('input', { class: 'lib-search', value: p.name || '', style: { width: '100%', fontSize: '13px' } });
  nameEl.replaceWith(input);
  input.focus(); input.select();
  const commit = async () => {
    const v = input.value.trim();
    if (v && v !== p.name) { await renameProject(p.id, v); toast(t('renamed'), 'good'); }
    rerender();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); if (e.key === 'Escape') rerender(); });
  input.addEventListener('blur', commit);
}

async function duplicate(p, rerender) {
  const { loadProject } = await import('../data/projectStore.js');
  const data = await loadProject(p.id);
  if (!data) return;
  const copy = { ...data, id: uid('proj'), name: `${data.name || t('defaultProject')} ${t('copySuffix')}` };
  await saveProject(copy, p.thumb);
  toast(t('duplicated'), 'good');
  rerender();
}

function remove(app, p, isCurrent, close, rerender) {
  confirmDialog(t('deleteProjectConfirm', { name: p.name || t('defaultProject') }), async () => {
    const remaining = await deleteProject(p.id);
    toast(t('deleted'), 'good');
    if (isCurrent) {
      // The open project was deleted: switch to the newest remaining one, or start fresh.
      if (remaining.length) { await app.openProjectId(remaining[0].id); close(); }
      else { close(); newProject(app, () => {}); }
      return;
    }
    rerender();
  });
}

// Backup history for one project: pick a 5-minute snapshot to roll back to after a fatal mistake.
async function showBackups(app, p, closeGallery) {
  const list = await getBackups(p.id);
  const backdrop = h('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();
  const rows = list.length
    ? list.map((b) => h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', padding: '8px 0', borderBottom: '1px solid var(--border, rgba(255,255,255,0.08))' } },
        h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px' } },
          icon('clock', 13), `${fmtDate(b.ts)} · ${b.data.scenes?.length || 0} ${t('scenesWord')}`),
        h('button', { class: 'btn small primary', onClick: async () => {
          await saveProject(b.data, p.thumb);      // overwrite the project record with this snapshot
          await app.openProjectId(p.id);           // load it
          close(); closeGallery();
          toast(t('restored'), 'good');
        } }, t('restore'))))
    : [h('p', { style: { color: 'var(--text-dim)', textAlign: 'center' } }, t('noBackups'))];
  backdrop.appendChild(h('div', { class: 'modal', style: { maxWidth: '460px', width: '90vw' } },
    h('h2', {}, t('backups')), h('div', { style: { maxHeight: '50vh', overflowY: 'auto' } }, ...rows),
    h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onClick: close }, t('close')))));
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
}

// Swap the in-memory project for a brand-new empty one of the chosen studio and register it.
function applyFreshProject(app, kind, close) {
  app.project = new Project({ kind });
  app.player.project = app.project;
  app.player.setActiveScene(app.project.scenes[0].id);
  app.audio.unload();
  app.selectedId = null;
  app.canvas.width = app.project.width; app.canvas.height = app.project.height;
  app._fitStage(); app.refreshAll(); app.player.draw();
  app.initHistory();
  app.save(true); // register the new project in the index immediately
  close();
}

// New project from the gallery: save the current one first (no destructive replace), then let the
// user pick the studio for the new one.
function newProject(app, close) {
  app.save(true);
  studioChooser((kind) => { applyFreshProject(app, kind, close); toast(t('newProjectToast')); });
}

// Delete every saved project at once. The open project is deleted too, so we must NOT save it first
// (unlike newProject) — instead we wipe the store and immediately start a fresh project, which
// becomes the single record. The studio chooser can't be dismissed, so a clean project is
// guaranteed and a stale autosave can't resurrect a deleted one.
function removeAll(app, close, rerender) {
  getIndex().then((list) => {
    if (!list.length) return;
    confirmDialog(t('deleteAllProjectsConfirm', { n: list.length }), async () => {
      await deleteAllProjects();
      toast(t('allProjectsDeleted'), 'good');
      studioChooser((kind) => applyFreshProject(app, kind, close));
    });
  });
}
