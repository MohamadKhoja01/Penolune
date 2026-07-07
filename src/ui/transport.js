import { h } from './components.js';
import { t } from './i18n.js';

export function buildTransport(app) {
  const root = document.getElementById('transport');

  function render() {
    root.innerHTML = '';
    const dur = app.player.duration();

    const playBtn = h('button', { class: 'play-btn', title: t('playPause'),
      onClick: () => { app.player.toggle(); render(); } }, app.player.playing ? '❚❚' : '▶');

    const seek = h('input', {
      id: 'seek-range', type: 'range', min: 0, max: 1000, value: (app.player.time / dur) * 1000 || 0,
      onInput: (e) => app.player.seek((parseFloat(e.target.value) / 1000) * app.player.duration()),
    });

    root.append(
      h('button', { class: 'btn icon', title: t('toStart'), onClick: () => {
        if (app.player.playMode === 'all' && app.project.scenes.length > 0) {
          app.player.setActiveScene(app.project.scenes[0].id);
          app.player.seek(0);
          app.refreshAll();
        } else {
          app.player.seek(0);
        }
      } }, '⏮'),
      playBtn,
      h('div', { class: 'time' }, h('span', { id: 'time-label' }, `${fmt(app.player.time)} / ${fmt(dur)}`)),
      h('div', { class: 'seek' }, seek),
      h('label', { class: 'btn small', style: { gap: '6px' } },
        h('input', { type: 'checkbox', checked: app.player.playMode === 'all', onChange: (e) => { app.player.playMode = e.target.checked ? 'all' : 'single'; render(); } }),
        t('playAllToggle')),
      h('label', { class: 'btn small', style: { gap: '6px' } },
        h('input', { type: 'checkbox', checked: app.player.renderer.showHand, onChange: (e) => app.player.setHand(e.target.checked) }),
        t('handToggle')),
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px', marginLeft: '6px', marginRight: '6px' } },
        h('span', { style: { fontSize: '11px', color: '#8a99ad' } }, t('playbackSpeed') + ':'),
        h('select', {
          class: 'speed-select',
          style: {
            background: '#1a1d20',
            color: '#fff',
            border: '1px solid #343a40',
            borderRadius: '4px',
            padding: '3px 8px',
            fontSize: '12px',
            cursor: 'pointer'
          },
          onChange: (e) => {
            const val = parseFloat(e.target.value);
            app.project.playbackSpeed = val;
            app.player.audio?.setPlaybackRate(val, app.player.time, app.player.duration()); // Update audio speed instantly in real-time
            app.player.draw();
            app.scheduleAutosave();
            app.refreshProperties?.(); // update sidebar if open
          }
        }, [
          h('option', { value: '1.0', selected: (app.project.playbackSpeed || 1.0) === 1.0 }, '1x'),
          h('option', { value: '1.5', selected: (app.project.playbackSpeed || 1.0) === 1.5 }, '1.5x'),
          h('option', { value: '2.0', selected: (app.project.playbackSpeed || 1.0) === 2.0 }, '2x ⚡'),
          h('option', { value: '3.0', selected: (app.project.playbackSpeed || 1.0) === 3.0 }, '3x ⚡⚡'),
        ])
      ),
    );
  }

  app._transport = render;
  render();
}

function fmt(s) {
  s = Math.max(0, s || 0);
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60); const cs = Math.floor((s * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}
