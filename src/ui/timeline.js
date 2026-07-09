import { h, icon, assetSvg, confirmDialog } from './components.js';
import { t, tname } from './i18n.js';

export function buildTimeline(app) {
  const root = document.getElementById('timeline');

  function thumb(el) {
    const box = h('div', { class: 'thumb' });
    if (el.type === 'image' && el.src) {
      box.appendChild(h('img', { src: el.src }));
    } else if (el.type === 'text') {
      box.appendChild(h('div', { style: { fontWeight: 700, fontSize: '11px', color: '#1f2933', textAlign: 'center', lineHeight: 1.1, overflow: 'hidden' } }, el.text.slice(0, 10)));
    } else {
      box.appendChild(assetSvg(el.vb, el.paths, el.colorMode, el.color));
    }
    return box;
  }

  function render() {
    root.innerHTML = '';

    // header
    root.appendChild(h('div', { class: 'timeline-head' },
      h('h3', {}, t('timeline')),
      h('div', { style: { fontSize: '12px', color: 'var(--text-dim)' } }, t('sceneLength', { dur: fmt(app.scene.duration()) })),
    ));

    // scene tabs
    const tabs = h('div', { class: 'scene-tabs' });
    app.project.scenes.forEach((sc, i) => {
      const tab = h('div', {
        class: 'scene-tab' + (sc.id === app.player.activeSceneId ? ' active' : ''),
        onClick: () => app.switchScene(sc.id),
      },
        h('span', {}, sc.name),
        app.project.scenes.length > 1 ? h('span', { class: 'x', title: t('deleteScene'), onClick: (e) => { e.stopPropagation(); confirmDialog(t('deleteSceneConfirm', { name: sc.name }), () => app.removeScene(sc.id)); } }, '✕') : null,
      );
      tabs.appendChild(tab);
    });
    tabs.appendChild(h('button', { class: 'btn small', onClick: () => app.addScene() }, t('addScene')));
    if (app.project.scenes.length > 1) {
      tabs.appendChild(h('button', {
        class: 'btn small danger',
        style: { marginInlineStart: 'auto' },
        onClick: () => confirmDialog(t('deleteAllScenesConfirm'), () => app.clearAllScenes())
      }, t('deleteAllScenes')));
    }
    root.appendChild(tabs);

    // tracks
    const tracks = h('div', { class: 'tracks' });
    const els = app.scene.elements;
    if (!els.length) {
      tracks.appendChild(h('div', { class: 'empty-hint' }, t('noElements')));
    }

    const sched = app.scene.schedule(app.project);
    els.forEach((el, idx) => {
      const s = sched.map.get(el.id);
      // Drag handle uses Pointer Events (not HTML5 drag-and-drop) so reordering works with touch on
      // tablets/phones as well as mouse/pen. touch-action:none stops the drag from scrolling the list.
      const handle = h('span', { class: 'drag-handle', title: t('dragReorder'), style: { touchAction: 'none', cursor: 'grab' } }, '⠿');
      const tr = h('div', {
        class: 'track' + (app.selectedIds.includes(el.id) ? ' selected' : ''),
        onClick: (e) => app.select(el.id, { additive: e.shiftKey }),
      },
        handle,
        thumb(el),
        h('div', { class: 'info' },
          h('div', { class: 'name' }, `${idx + 1}. ${tname(el.name, el.assetId)}`),
          h('div', { class: 'sub' }, t('trackInfo', { t: fmt(s.start), d: el.drawTime.toFixed(1), p: el.pause.toFixed(1) })),
        ),
        h('div', { class: 'acts' },
          h('button', { class: 'btn icon small', title: t('moveUp'), onClick: (e) => { e.stopPropagation(); app.scene.move(el.id, -1); app.refreshAll(); app.scheduleAutosave(); } }, '▲'),
          h('button', { class: 'btn icon small', title: t('moveDown'), onClick: (e) => { e.stopPropagation(); app.scene.move(el.id, 1); app.refreshAll(); app.scheduleAutosave(); } }, '▼'),
          h('button', { class: 'btn icon small danger', title: t('delete'), onClick: (e) => { e.stopPropagation(); app.select(el.id); app.deleteSelected(); } }, icon('trash', 14)),
        ),
      );

      // Pointer-based reorder: press the handle, drag over another track, release to drop there.
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        tr.classList.add('dragging');
        try { handle.setPointerCapture(e.pointerId); } catch {}
        let targetIdx = idx;
        const move = (ev) => {
          const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.track');
          if (over && over.parentNode === tracks) {
            targetIdx = [...tracks.children].indexOf(over);
            tracks.querySelectorAll('.drop-target').forEach((n) => n.classList.remove('drop-target'));
            if (targetIdx !== idx) over.classList.add('drop-target');
          }
        };
        const up = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', up);
          tr.classList.remove('dragging');
          tracks.querySelectorAll('.drop-target').forEach((n) => n.classList.remove('drop-target'));
          if (targetIdx !== idx) { app.scene.reorder(el.id, targetIdx); app.refreshAll(); app.scheduleAutosave(); }
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', up);
      });

      tracks.appendChild(tr);
    });
    root.appendChild(tracks);
  }

  app._timeline = render;
  render();
}

function fmt(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60); const cs = Math.floor((s * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
