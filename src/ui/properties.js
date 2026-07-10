import { h, icon, toast, modal, section } from './components.js';
import { t, getLang } from './i18n.js';
import { ONLINE_HANDS, handIconUrl, DEFAULT_HAND } from '../data/hand.js';
import { searchIcons, iconUrl } from '../data/online.js';
import { sampleTrack } from '../engine/anim.js';

const SWATCHES = ['#ffffff', '#1f2933', '#ff5d6c', '#4f8cff', '#38d39f', '#ffb454', '#7c5cff', '#ff7ac6', '#000000', '#e63946', '#2a9d8f'];
const FONTS = ['Cairo', 'Tahoma', 'Georgia', 'Impact', 'Comic Sans MS', 'Courier New'];

export function buildProperties(app) {
  const panel = document.getElementById('properties-panel');

  function range(label, val, min, max, step, onInput, unit = '') {
    const out = h('span', { class: 'val' }, fmtVal(val, unit));
    const input = h('input', { type: 'range', min, max, step, value: val,
      onInput: (e) => { const v = parseFloat(e.target.value); out.textContent = fmtVal(v, unit); onInput(v); } });
    return h('div', { class: 'field' }, h('label', {}, label),
      h('div', { class: 'field-range' }, input, out));
  }
  function number(label, val, onChange, step = 1) {
    return h('div', { class: 'field' }, h('label', {}, label),
      h('input', { type: 'number', value: val, step, onChange: (e) => onChange(parseFloat(e.target.value) || 0) }));
  }
  function color(label, val, onChange) {
    const sw = h('div', { class: 'swatches' });
    SWATCHES.forEach((c) => sw.appendChild(h('div', { class: 'swatch', style: { background: c }, onClick: () => { onChange(c); picker.value = c; } })));
    const picker = h('input', { type: 'color', value: toHex(val), onInput: (e) => onChange(e.target.value) });
    return h('div', { class: 'field' }, h('label', {}, label),
      h('div', { class: 'color-row' }, picker, sw));
  }
  function select(label, val, options, onChange) {
    const sel = h('select', { onChange: (e) => onChange(e.target.value) },
      ...options.map(([v, t]) => h('option', { value: v, selected: v === val }, t)));
    return h('div', { class: 'field' }, h('label', {}, label), sel);
  }
  function seg(label, val, options, onChange) {
    const wrap = h('div', { class: 'seg-control' });
    options.forEach(([v, t]) => wrap.appendChild(h('button', { class: v === val ? 'active' : '', onClick: () => onChange(v) }, t)));
    return h('div', { class: 'field' }, h('label', {}, label), wrap);
  }
  // Independent on/off toggle buttons sharing one row (e.g. مائل / تسطير).
  function toggles(label, items) {
    const wrap = h('div', { class: 'seg-control' });
    items.forEach(([t, on, onClick]) => wrap.appendChild(h('button', { class: on ? 'active' : '', onClick }, t)));
    return h('div', { class: 'field' }, h('label', {}, label), wrap);
  }

  // Section description: one dim, plain-word line under an accordion title explaining what it does.
  const secDesc = (key) => h('div', { class: 'sec-desc' }, t(key));

  // Pinned two-tab switcher. `tabOverride` remembers a manual switch to the Scene tab while an
  // element is selected; it resets to the Element tab whenever the selection changes to a new one.
  let tabOverride = null;
  let lastSel = undefined;
  function tabBar(hasEl, activeTab) {
    const btn = (id, label, disabled) => h('button', {
      class: 'prop-tab' + (activeTab === id ? ' active' : ''),
      type: 'button', disabled: disabled ? true : undefined,
      title: disabled ? t('selectElementHint') : undefined,
      onClick: () => { if (disabled) return; tabOverride = id; render(); },
    }, label);
    return h('div', { class: 'prop-tabs' },
      btn('element', t('tabElement'), !hasEl),
      btn('scene', t('tabSceneProject'), false),
    );
  }

  function render() {
    const keepScroll = panel.scrollTop; // don't jump to top when a control rebuilds the panel
    panel.innerHTML = '';
    requestAnimationFrame(() => { panel.scrollTop = keepScroll; });
    const el = app.selected;
    const sel = app.selectedId;
    if (sel !== lastSel) { tabOverride = null; lastSel = sel; } // new selection → back to Element tab
    const hasEl = !!el;
    const activeTab = !hasEl ? 'scene' : (tabOverride || 'element');
    panel.appendChild(tabBar(hasEl, activeTab));
    if (activeTab !== 'element' || !hasEl) { renderSceneProps(); return; }

    // `rebuild` re-renders the panel after the change so discrete controls (speed presets,
    // exit toggle) reflect immediately. Omit it for live sliders so dragging isn't interrupted.
    const u = (patch, opts) => app.updateSelected(patch, opts);

    panel.appendChild(section(t('elementOf', { type: el.type }), [
      el.type === 'text' ? h('div', { class: 'field' }, h('label', {}, t('textContent')),
        h('textarea', { onInput: (e) => u({ text: e.target.value, name: e.target.value.slice(0,16) }) }, el.text)) : null,
      h('div', { class: 'field row', style: { display: 'flex', gap: '8px' } },
        h('button', { class: 'btn small', onClick: () => app.duplicateSelected() }, icon('copy', 14), t('duplicate')),
        h('button', { class: 'btn small danger', onClick: () => app.deleteSelected() }, icon('trash', 14), t('delete')),
      ),
    ], { key: 'el-header' }));

    // Transform
    panel.appendChild(section(t('transform'), [
      secDesc('descTransform'),
      h('div', { class: 'field row', style: { display: 'flex', gap: '8px' } },
        number('X', Math.round(el.x), (v) => u({ x: v })),
        number('Y', Math.round(el.y), (v) => u({ y: v })),
      ),
      // Size and rotation stay on their own full-width rows: a range slider can't shrink below its
      // intrinsic width, so pairing two on one row overflows the 300px panel and clips its content.
      range(t('size'), el.scale, 0.05, 5, 0.01, (v) => u({ scale: v }), '×'),
      range(t('rotation'), el.rotation, -180, 180, 1, (v) => u({ rotation: v }), '°'),
      toggles(t('flip'), [
        [[icon('flip-h', 14), ' ' + t('horizontal')], el.flipX, () => u({ flipX: !el.flipX }, { rebuild: true })],
        [[icon('flip-v', 14), ' ' + t('vertical')], el.flipY, () => u({ flipY: !el.flipY }, { rebuild: true })],
      ]),
      range(t('opacity'), el.opacity, 0, 1, 0.01, (v) => u({ opacity: v })),
    ], { key: 'el-transform' }));

    // Appearance
    const appearance = h('div', { class: 'acc-body' });
    if (el.type === 'svg' || el.type === 'shape') {
      appearance.append(
        seg(t('colorsLabel'), el.colorMode, [['original', t('original')], ['mono', t('mono')]], (v) => u({ colorMode: v })),
        range(t('strokeWidth'), el.strokeWidth, 1, 20, 0.5, (v) => u({ strokeWidth: v })),
      );
      appearance.append(h('div', { class: 'field', style: { fontSize: '12px', color: 'var(--text-dim)' } },
        el.colorMode === 'mono' ? t('monoHint') : t('originalHint')));
    } else if (el.type === 'text') {
      appearance.append(
        color(t('colorLabel'), el.color, (v) => u({ color: v }, { rebuild: true })),
        range(t('fontSize'), el.fontSize, 12, 220, 1, (v) => u({ fontSize: v }), 'px'),
        select(t('font'), el.fontFamily, FONTS.map((f) => [f, f]), (v) => u({ fontFamily: v }, { rebuild: true })),
        seg(t('weight'), String(el.fontWeight), [['400', t('weightNormal')], ['700', t('weightBold')], ['900', t('weightHeavy')]], (v) => u({ fontWeight: parseInt(v) }, { rebuild: true })),
        range(t('penWidth'), el.strokeWidth, 0.5, 16, 0.5, (v) => u({ strokeWidth: v })),
        toggles(t('styleLabel'), [
          ['𝑰 ' + t('italic'), el.italic, () => u({ italic: !el.italic }, { rebuild: true })],
          ['U̲ ' + t('underline'), el.underline, () => u({ underline: !el.underline }, { rebuild: true })],
        ]),
        range(t('letterSpacing'), el.letterSpacing, -5, 30, 0.5, (v) => u({ letterSpacing: v }), 'px'),
        range(t('lineSpacing'), el.lineHeight, 0.8, 2.5, 0.05, (v) => u({ lineHeight: v }), '×'),
      );
    } else if (el.type === 'image') {
      appearance.append(range(t('opacity'), el.opacity, 0, 1, 0.01, (v) => u({ opacity: v })));
    }
    panel.appendChild(section(t('appearance'), [secDesc('descAppearance'), appearance], { key: 'el-appearance' }));

    // Animation
    const animOpts = el.type === 'image'
      ? [['wipe', t('animReveal')], ['fade', t('animFade')], ['pop', t('animPop')]]
      : el.type === 'text'
      ? [['write', t('animWrite')], ['fade', t('animFade')]]
      : [
          ['draw', t('animDraw')],
          ['draw-stroke-only', t('animDrawStrokeOnly')],
          ['draw-fill-only', t('animDrawFillOnly')],
          ['wipe', t('animReveal')],
          ['fade', t('animFade')],
          ['pop', t('animPop')]
        ];
    const speedKey = el.drawTime >= 5.5 ? 'slow2' : el.drawTime >= 3.0 ? 'slow' : el.drawTime >= 1.6 ? 'normal' : 'fast';
    const speedToTime = { slow2: 7.5, slow: 4.0, normal: 2.2, fast: 1.0 };
    // In a motion-graphics scene the pen never draws — elements appear with enter/exit
    // animations — so the timing panel swaps the "draw" controls for enter/exit presets.
    const motion = app.project.kind === 'animation' || app.scene.renderMode === 'motion';
    const enterOpts = [
      ['none', t('animNone')], ['fade', t('animFade')],
      ['slide-left', t('animSlideLeft')], ['slide-right', t('animSlideRight')],
      ['slide-up', t('animSlideUp')], ['slide-down', t('animSlideDown')],
      ['pop', t('animPop')], ['zoom', t('animZoom')],
    ];
    const exitOpts = motion
      ? [['none', t('stay')], ['fade', t('animFade')],
         ['slide-left', t('animSlideLeft')], ['slide-right', t('animSlideRight')],
         ['slide-up', t('animSlideUp')], ['slide-down', t('animSlideDown')], ['pop', t('animPop')]]
      : [['none', t('stay')], ['fade', t('animFade')]];
    const easeOpts = [
      ['easeOut', t('easeOut')], ['smooth', t('easeSmooth2')], ['easeInOut', t('easeInOut')],
      ['linear', t('easeLinear')], ['back', t('easeBack')], ['bounce', t('easeBounce')], ['spring', t('easeSpring')],
    ];
    const timingItems = motion ? [
      select(t('enterLabel'), el.enter || 'fade', enterOpts, (v) => u({ enter: v }, { rebuild: true })),
      (el.enter && el.enter !== 'none') ? range(t('enterTime'), el.enterTime ?? 0.5, 0.1, 3, 0.1, (v) => u({ enterTime: v }), t('sec')) : null,
      (el.enter && el.enter !== 'none' && el.enter !== 'fade' && el.enter !== 'pop')
        ? select(t('easing'), el.enterEase || 'easeOut', easeOpts, (v) => u({ enterEase: v })) : null,
      range(t('startDelay'), el.delay, 0, 5, 0.1, (v) => u({ delay: v }), t('sec')),
      range(t('pauseAfter'), el.pause, 0, 8, 0.1, (v) => u({ pause: v }), t('sec')),
      select(t('exitLabel'), el.exit || 'none', exitOpts, (v) => u({ exit: v }, { rebuild: true })),
      (el.exit && el.exit !== 'none') ? range(t('exitTime'), el.exitTime, 0.1, 5, 0.1, (v) => u({ exitTime: v }), t('sec')) : null,
    ] : [
      select(t('animType'), el.anim, animOpts, (v) => u({ anim: v })),
      h('div', { class: 'field row', style: { display: 'flex', gap: '6px' } },
        h('button', { class: 'btn small', title: t('slower'), style: { flex: '1' }, onClick: () => u({ drawTime: Math.min(30, +(el.drawTime * 1.5).toFixed(1)) }, { rebuild: true }) }, t('slower')),
        h('button', { class: 'btn small', title: t('faster'), style: { flex: '1' }, onClick: () => u({ drawTime: Math.max(0.2, +(el.drawTime / 1.5).toFixed(1)) }, { rebuild: true }) }, t('faster')),
      ),
      seg(t('drawSpeed'), speedKey, [['slow2', t('speedSlow2')], ['slow', t('speedSlow')], ['normal', t('speedNormal')], ['fast', t('speedFast')]], (v) => u({ drawTime: speedToTime[v] }, { rebuild: true })),
      range(t('drawTime'), el.drawTime, 0.2, 30, 0.1, (v) => u({ drawTime: v }), t('sec')),
      range(t('startDelay'), el.delay, 0, 5, 0.1, (v) => u({ delay: v }), t('sec')),
      range(t('pauseAfter'), el.pause, 0, 5, 0.1, (v) => u({ pause: v }), t('sec')),
      seg(t('exitLabel'), el.exit, [['none', t('stay')], ['fade', t('animFade')]], (v) => u({ exit: v }, { rebuild: true })),
      el.exit === 'fade' ? range(t('exitTime'), el.exitTime, 0.1, 5, 0.1, (v) => u({ exitTime: v }), t('sec')) : null,
      select(t('zoomOnDraw'), el.zoomOnDraw ?? 'default', [
        ['default', t('projDefault')],
        ['always', t('zoomAlways')],
        ['never', t('zoomNever')],
      ], (v) => u({ zoomOnDraw: v }, { rebuild: true })),
      select(t('drawSpeedMultiplier'), String(el.speedMultiplier || 1.0), [
        ['0.5', '0.5x (' + t('speedVerySlow') + ')'],
        ['0.75', '0.75x (' + t('speedSlow') + ')'],
        ['1.0', '1.0x (' + t('speedNormal') + ')'],
        ['1.5', '1.5x (' + t('speedFast') + ')'],
        ['2.0', '2.0x (' + t('speedVeryFast') + ')'],
      ], (v) => u({ speedMultiplier: parseFloat(v) }, { rebuild: true })),
    ];
    panel.appendChild(section(t('animTiming'), [secDesc('descAnimTiming'), ...timingItems], { key: 'el-anim', defaultOpen: false }));

    // Keyframes (motion-graphics mode only) — full per-property control across scene time.
    // Each animatable property (scale/opacity/rotation/x/y) owns a track of { t, v, ease } keys
    // stored in el.tracks and sampled by engine/anim.js. Distinct from the Motion PATH below,
    // which only moves position: keyframes drive EVERY transform property. Whiteboard mode never
    // shows this and keeps el.tracks === null, so its fast paths are untouched.
    if (motion) {
      const nowKf = +(+app.player.time).toFixed(2);
      const tracks = el.tracks || {};
      const KF_PROPS = [
        { key: 'scale',    label: t('kfScale'),    def: () => el.scale ?? 1,   step: 0.05, dec: 2 },
        { key: 'opacity',  label: t('kfOpacity'),  def: () => el.opacity ?? 1, step: 0.05, dec: 2 },
        { key: 'rotation', label: t('kfRotation'), def: () => el.rotation ?? 0, step: 1,   dec: 1 },
        { key: 'x',        label: 'X',             def: () => el.x ?? 0,       step: 1,    dec: 0 },
        { key: 'y',        label: 'Y',             def: () => el.y ?? 0,       step: 1,    dec: 0 },
      ];
      // Rebuild a fresh, deep-copied tracks object from the current one, let the caller mutate it,
      // then prune empty tracks. If nothing is left we write null so whiteboard fast paths (and
      // sampleTransform's early return) stay valid rather than seeing an empty {}.
      const writeTracks = (mut) => {
        const next = {};
        for (const p of KF_PROPS) {
          next[p.key] = Array.isArray(tracks[p.key]) ? tracks[p.key].map((k) => ({ ...k })) : [];
        }
        mut(next);
        for (const k of Object.keys(next)) {
          if (!next[k] || !next[k].length) delete next[k];
          else next[k].sort((a, b) => a.t - b.t);
        }
        u({ tracks: Object.keys(next).length ? next : null }, { rebuild: true });
      };

      const kfItems = [h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)', lineHeight: '1.7', marginBottom: '6px' } }, t('keyframesHint'))];

      for (const p of KF_PROPS) {
        const raw = Array.isArray(tracks[p.key]) ? tracks[p.key] : [];
        // Keep the original index alongside each key so edits map back to the exact entry even
        // after we sort for display (writeTracks copies in original order, preserving indices).
        const rows = raw.map((k, idx) => ({ k, idx })).sort((a, b) => a.k.t - b.k.t);

        kfItems.push(h('div', { class: 'field', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px' } },
          h('span', { style: { fontWeight: '700', fontSize: '12px' } }, p.label + (rows.length ? ` · ${rows.length}` : '')),
          h('button', { class: 'btn small', title: t('kfAddKey'), onClick: () => writeTracks((next) => {
            const arr = next[p.key];
            // Default the new key's value to whatever the property shows at the playhead right now
            // (sampled from existing keys, or the element's static value) so adding a key never jumps.
            const val = +(+sampleTrack(arr, nowKf, p.def())).toFixed(p.dec);
            const hit = arr.find((k) => Math.abs(k.t - nowKf) < 0.02);
            if (hit) hit.v = val; else arr.push({ t: nowKf, v: val, ease: 'easeInOut' });
          }) }, icon('plus', 13), ` ${nowKf.toFixed(2)}${t('sec')}`)
        ));

        if (!rows.length) {
          kfItems.push(h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)', opacity: '0.7' } }, t('kfNoKeys')));
          continue;
        }
        rows.forEach(({ k: kfr, idx }) => {
          kfItems.push(h('div', { class: 'field row', style: { display: 'flex', gap: '6px', alignItems: 'flex-end' } },
            number(t('kfTime'), +(+kfr.t).toFixed(2), (v) => writeTracks((next) => { next[p.key][idx].t = Math.max(0, v); }), 0.05),
            number(t('kfValue'), +(+kfr.v).toFixed(p.dec), (v) => writeTracks((next) => { next[p.key][idx].v = v; }), p.step),
            select('', kfr.ease || 'easeInOut', easeOpts, (v) => writeTracks((next) => { next[p.key][idx].ease = v; })),
            h('button', { class: 'btn small danger', title: t('delete'), onClick: () => writeTracks((next) => { next[p.key].splice(idx, 1); }) }, icon('trash', 13)),
          ));
        });
      }
      panel.appendChild(section(t('keyframesSection'), [secDesc('descKeyframes'), ...kfItems], { key: 'el-keyframes', defaultOpen: !!el.tracks }));
    }

    // Motion path — you set, in absolute scene seconds, exactly WHEN each leg of the journey
    // starts and ends. Independent of the draw timing, so it's fully under your control.
    const mo = el.motion || { on: false, ease: 'smooth', points: [] };
    const sched = app.scene.schedule(app.project);
    const sEl = sched.map.get(el.id);
    const drawEnd = sEl ? sEl.drawEnd : (el.delay || 0) + (el.drawTime || 0);
    // The scene-second at which the WHOLE drawing sequence is finished (the last element's
    // hand-draw completes). The most common intent — "draw everything, THEN move this" —
    // means starting the journey here, so it's the default and a one-tap preset.
    let allDrawnAt = drawEnd;
    for (const e of app.scene.elements) {
      const se = sched.map.get(e.id);
      if (se) allDrawnAt = Math.max(allDrawnAt, se.drawEnd);
    }
    allDrawnAt = +allDrawnAt.toFixed(2);
    const nowT = +(+app.player.time).toFixed(2);
    const motionItems = [
      toggles(t('motionSection'), [[[icon('move', 14), ' ' + t('moveElement')], mo.on, () => {
        // Default the start to the second the playhead is parked at right now — i.e. the
        // moment you enable motion is the moment it begins. Both timing buttons stay below.
        const defStart = nowT;
        const points = mo.points.length ? mo.points
          : [{ x: Math.round(el.x + 220), y: Math.round(el.y), start: defStart, end: +(defStart + 2).toFixed(2) }];
        u({ motion: { on: !mo.on, ease: mo.ease, points } }, { rebuild: true });
      }]]),
    ];
    if (mo.on) {
      motionItems.push(seg(t('easing'), mo.ease, [['smooth', t('easeSmooth')], ['linear', t('easeLinear')]],
        (v) => u({ motion: { ...mo, ease: v } }, { rebuild: true })));
      // Reference times so you know exactly what second to type. Listing every element's
      // draw-completion second lets you start the journey precisely after any other shape.
      const drawnList = app.scene.elements
        .map((e) => ({ e, end: sched.map.get(e.id)?.drawEnd }))
        .filter((r) => r.end != null);
      motionItems.push(h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)', lineHeight: '1.7' } },
        h('div', {}, t('motionTimesHint', { a: drawEnd.toFixed(1), b: allDrawnAt.toFixed(1) })),
        ...drawnList.map((r) => h('div', { style: { opacity: r.e.id === el.id ? '1' : '0.85' } },
          t('drawnUntil', { name: (r.e.name || t('defaultElement')).slice(0, 18), t: r.end.toFixed(1) }))),
      ));
      // One-tap: make the journey begin only after every shape is fully drawn.
      motionItems.push(h('button', { class: 'btn small', style: { width: '100%' },
        onClick: () => {
          if (!mo.points.length) return;
          const first = mo.points[0];
          const shift = allDrawnAt - (+first.start || 0);   // keep each leg's length & gaps
          u({ motion: { ...mo, points: mo.points.map((q) => ({
            ...q,
            start: +Math.max(0, (+q.start || 0) + shift).toFixed(2),
            end: +Math.max(0.1, (+q.end || 0) + shift).toFixed(2),
          })) } }, { rebuild: true });
        } }, t('startAfterAll', { t: allDrawnAt.toFixed(1) })));

      mo.points.forEach((pt, i) => {
        const setPt = (patch) => u({ motion: { ...mo, points: mo.points.map((q, j) => j === i ? { ...q, ...patch } : q) } });
        motionItems.push(h('div', { class: 'field', style: { fontSize: '12px', color: 'var(--text)', marginTop: '8px', fontWeight: '700' } }, t('destination', { i: i + 1 })));
        motionItems.push(h('div', { class: 'field row', style: { display: 'flex', gap: '8px' } },
          number('X', Math.round(pt.x), (v) => setPt({ x: v })),
          number('Y', Math.round(pt.y), (v) => setPt({ y: v })),
        ));
        motionItems.push(h('div', { class: 'field row', style: { display: 'flex', gap: '8px' } },
          number(t('startsAtSec'), +(+pt.start).toFixed(2), (v) => setPt({ start: Math.max(0, v), end: Math.max(v + 0.1, pt.end) }), 0.1),
          number(t('endsAtSec'), +(+pt.end).toFixed(2), (v) => setPt({ end: Math.max((+pt.start || 0) + 0.1, v) }), 0.1),
        ));
        // "Start from where the playhead is now": park the video at the second you want, then
        // tap this — the leg starts there and keeps its length.
        motionItems.push(h('button', { class: 'btn small', style: { width: '100%' },
          onClick: () => {
            const dur = Math.max(0.1, (+pt.end || 0) - (+pt.start || 0));
            u({ motion: { ...mo, points: mo.points.map((q, j) => j === i
              ? { ...q, start: nowT, end: +(nowT + dur).toFixed(2) } : q) } }, { rebuild: true });
          } }, icon('clock', 14), ` ${t('startLegFromPlayhead', { t: nowT.toFixed(1) })}`));
        motionItems.push(h('button', { class: 'btn small danger', style: { width: '100%' },
          onClick: () => u({ motion: { ...mo, points: mo.points.filter((_, j) => j !== i) } }, { rebuild: true }) }, t('deleteDestination')));
      });
      motionItems.push(h('button', { class: 'btn small', style: { width: '100%', marginTop: '8px' },
        onClick: () => {
          const last = mo.points[mo.points.length - 1] || { x: el.x, y: el.y, end: drawEnd };
          const start = +(+(last.end ?? drawEnd)).toFixed(2);
          u({ motion: { ...mo, points: [...mo.points, { x: Math.round((last.x ?? el.x) + 140), y: Math.round(last.y ?? el.y), start, end: +(start + 1.5).toFixed(2) }] } }, { rebuild: true });
        } }, t('addDestination')));
      motionItems.push(h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)' } },
        t('motionHint')));
    }
    panel.appendChild(section(t('motionSection'), [secDesc('descMotion'), ...motionItems], { key: 'el-motion', defaultOpen: !!el.motion?.on }));

    // In-place flip — the shape flips on itself (يمين/يسار or أعلى/أسفل) during a time
    // window you choose, the same way as the motion path. No travel; doesn't delay others.
    const sp = el.spin || { on: false, axis: 'x', count: 2, start: nowT, end: +(nowT + 2).toFixed(2), style: 'oscillate', keep: false };
    const spinItems = [
      toggles(t('spinSection'), [[[icon('rotate', 14), ' ' + t('flipOnShape')], sp.on, () => {
        u({ spin: { ...sp, on: !sp.on, start: nowT, end: +(nowT + 2).toFixed(2) } }, { rebuild: true });
      }]]),
    ];
    if (sp.on) {
      spinItems.push(seg(t('flipStyle'), sp.style || 'oscillate', [['oscillate', t('styleOscillate')], ['static', t('styleStatic')]],
        (v) => u({ spin: { ...sp, style: v } }, { rebuild: true })));
      spinItems.push(seg(t('direction'), sp.axis, [['x', [icon('flip-h', 13), ' ' + t('leftRight')]], ['y', [icon('flip-v', 13), ' ' + t('upDown')]]],
        (v) => u({ spin: { ...sp, axis: v } }, { rebuild: true })));
      if ((sp.style || 'oscillate') !== 'static') {
        spinItems.push(range(t('flipCount'), sp.count || 2, 0.5, 12, 0.5, (v) => u({ spin: { ...sp, count: v } }), '×'));
      }
      spinItems.push(h('div', { class: 'field row', style: { display: 'flex', gap: '8px' } },
        number(t('startsAtSec'), +(+sp.start).toFixed(2), (v) => u({ spin: { ...sp, start: Math.max(0, v), end: Math.max(v + 0.1, sp.end) } }), 0.1),
        number(t('endsAtSec'), +(+sp.end).toFixed(2), (v) => u({ spin: { ...sp, end: Math.max((+sp.start || 0) + 0.1, v) } }), 0.1),
      ));
      spinItems.push(h('button', { class: 'btn small', style: { width: '100%' },
        onClick: () => {
          const dur = Math.max(0.1, (+sp.end || 0) - (+sp.start || 0));
          u({ spin: { ...sp, start: nowT, end: +(nowT + dur).toFixed(2) } }, { rebuild: true });
        } }, icon('clock', 14), ` ${t('startFromPlayhead', { t: nowT.toFixed(1) })}`));
      spinItems.push(toggles('', [[[icon('check', 13), ' ' + t('keepFlipped')], !!sp.keep, () => {
        u({ spin: { ...sp, keep: !sp.keep } });
      }]]));
      spinItems.push(h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)' } },
        t('spinHint')));
    }
    panel.appendChild(section(t('spinSection'), [secDesc('descSpin'), ...spinItems], { key: 'el-spin', defaultOpen: !!el.spin?.on }));
  }

  // Scene transition-in controls (type + duration). Returns an array of field nodes so the
  // caller can spread them into the scene section.
  function sceneTransitionControls(sc) {
    const tr = sc.transition || { type: 'none', duration: 0.5 };
    const type = tr.type || 'none';
    const items = [
      select(t('sceneTransition'), type, [
        ['none', t('transitionNone')],
        ['fade', t('transitionFade')],
        ['slide', t('transitionSlide')],
        ['wipe', t('transitionWipe')],
      ], (v) => {
        sc.transition = v === 'none' ? null : { type: v, duration: tr.duration || 0.5 };
        app.player.draw();
        app.scheduleAutosave();
        app.refreshProperties();
      }),
    ];
    if (type !== 'none') {
      items.push(range(t('transitionDuration'), tr.duration || 0.5, 0.2, 2, 0.1, (v) => {
        sc.transition = { type, duration: v };
        app.player.draw();
        app.scheduleAutosave();
      }, t('sec')));
      items.push(h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)', lineHeight: '1.6' } }, t('sceneTransitionHint')));
    }
    return items;
  }

  function renderSceneProps() {
    const sc = app.scene;

    const bgType = getBgType(sc.background);
    const bgColor = getBgColor(sc.background);

    const isPattern = ['grid', 'dots', 'lined'].includes(bgType);
    const defaultPatternSize = bgType === 'grid' ? 45 : 32;
    const currentPatternSize = sc.backgroundSize ?? defaultPatternSize;
    const valSpan = h('span', { class: 'val' }, `${currentPatternSize}px`);

    const defaultPatternOpacity = bgType === 'dots' ? 0.35 : bgType === 'lined' ? 0.22 : 0.18;
    const currentPatternOpacity = sc.backgroundOpacity ?? defaultPatternOpacity;
    const opacitySpan = h('span', { class: 'val' }, `${Math.round(currentPatternOpacity * 100)}%`);

    const PRESET_IMAGES = [
      { id: 'image:https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1280&q=80', name: { en: 'Watercolor Cream', ar: 'ورق كريمي ناعم', tr: 'Krem Suluboya' }, thumb: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=120&q=50' },
      { id: 'image:https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=1280&q=80', name: { en: 'Watercolor Green', ar: 'ورق أخضر ناعم', tr: 'Yeşil Suluboya' }, thumb: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?auto=format&fit=crop&w=120&q=50' },
      { id: 'image:https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&w=1280&q=80', name: { en: 'Aged Manuscript', ar: 'ورق عتيق مصفر', tr: 'Eski Elyazması' }, thumb: 'https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?auto=format&fit=crop&w=120&q=50' },
      { id: 'image:https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=1280&q=80', name: { en: 'Watercolor Gray', ar: 'ورق رمادي محبب', tr: 'Suluboya Gri' }, thumb: 'https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?auto=format&fit=crop&w=120&q=50' },
      { id: 'image:https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=1280&q=80', name: { en: 'Watercolor Pink', ar: 'ورق وردي ناعم', tr: 'Suluboya Pembe' }, thumb: 'https://images.unsplash.com/photo-1563089145-599997674d42?auto=format&fit=crop&w=120&q=50' },
      { id: 'image:https://images.unsplash.com/photo-1554034483-04fda0d3507b?auto=format&fit=crop&w=1280&q=80', name: { en: 'Watercolor Blue', ar: 'ورق أزرق ناعم', tr: 'Suluboya Mavi' }, thumb: 'https://images.unsplash.com/photo-1554034483-04fda0d3507b?auto=format&fit=crop&w=120&q=50' }
    ];

    panel.appendChild(section(t('sceneSection'), [
      secDesc('descScene'),
      h('div', { class: 'field' }, h('label', {}, t('sceneName')),
        h('input', { type: 'text', value: sc.name, onChange: (e) => { sc.name = e.target.value; app.refreshTimeline(); app.scheduleAutosave(); } })),
      // Scene transition-in — how this scene enters from the previous one (see Renderer.renderComposited).
      ...sceneTransitionControls(sc),
      select(t('sceneBgType') || 'Background style', bgType, [
        ['solid', t('bgSolid') || 'Solid Color'],
        ['grid', t('bgGrid') || 'Grid Notebook'],
        ['dots', t('bgDots') || 'Dotted Paper'],
        ['lined', t('bgLined') || 'Lined Notebook'],
        ['image', t('bgImage') || 'Background Image'],
      ], (type) => {
        if (type === 'image') {
          sc.background = PRESET_IMAGES[0].id;
        } else {
          sc.background = `${type}:${bgColor}`;
        }
        app.player.draw();
        app.scheduleAutosave();
        app.refreshProperties();
      }),
      bgType === 'image' ? h('div', { class: 'field' },
        h('label', {}, t('sceneBgImage') || 'Select Background Preset'),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginTop: '6px' } },
          ...PRESET_IMAGES.map(p => h('button', {
            style: { 
              backgroundImage: `url(${p.thumb})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              border: sc.background === p.id ? '2px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: '6px',
              height: '46px',
              cursor: 'pointer',
              boxShadow: sc.background === p.id ? '0 0 6px var(--accent)' : 'none',
              position: 'relative'
            },
            title: p.name[getLang() || 'ar'] || p.name.en,
            onClick: () => {
              sc.background = p.id;
              app.player.draw();
              app.scheduleAutosave();
              app.refreshProperties();
            }
          }, 
            h('span', { 
              style: { 
                position: 'absolute', 
                bottom: '0', 
                left: '0', 
                right: '0', 
                background: 'rgba(0,0,0,0.65)', 
                color: '#fff', 
                fontSize: '9px', 
                padding: '2px 0', 
                textAlign: 'center',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              } 
            }, p.name[getLang() || 'ar'] || p.name.en)
          ))
        ),
        h('div', { style: { marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'center' } },
          h('button', { class: 'btn primary small', style: { flex: '1' }, onClick: () => uploadBgImage(app, sc) }, icon('image'), t('uploadBgImage') || 'Upload custom image'),
          sc.background && sc.background.startsWith('image:data:') ? h('span', { style: { fontSize: '10px', color: 'var(--text-dim)' } }, '✓') : null
        )
      ) : color(t('sceneBgColor') || 'Background color', bgColor, (v) => {
        sc.background = `${bgType}:${v}`;
        app.player.draw();
        app.scheduleAutosave();
      }),
      isPattern ? h('div', { class: 'field', style: { marginTop: '12px' } },
        h('label', {}, t('bgPatternSize') || 'Pattern spacing / size'),
        h('div', { class: 'field-range' },
          h('input', {
            type: 'range',
            min: 15,
            max: 150,
            step: 1,
            value: currentPatternSize,
            onInput: (e) => {
              const v = parseInt(e.target.value);
              sc.backgroundSize = v;
              app.player.draw();
              app.scheduleAutosave();
              valSpan.textContent = `${v}px`;
            }
          }),
          valSpan
        )
      ) : null,
      isPattern ? h('div', { class: 'field', style: { marginTop: '10px' } },
        h('label', {}, t('bgPatternOpacity') || 'Line/pattern opacity'),
        h('div', { class: 'field-range' },
          h('input', {
            type: 'range',
            min: 5,
            max: 100,
            step: 1,
            value: Math.round(currentPatternOpacity * 100),
            onInput: (e) => {
              const v = parseInt(e.target.value) / 100;
              sc.backgroundOpacity = v;
              app.player.draw();
              app.scheduleAutosave();
              opacitySpan.textContent = `${Math.round(v * 100)}%`;
            }
          }),
          opacitySpan
        )
      ) : null,
    ], { key: 'sc-scene' }));

    panel.appendChild(section(t('projectSection'), [
      secDesc('descProject'),
      h('div', { class: 'field' }, h('label', {}, t('projectName')),
        h('input', { type: 'text', value: app.project.name, onChange: (e) => { app.project.name = e.target.value; app.scheduleAutosave(); } })),
      // The studio is fixed for the project (whiteboard and animation can't be mixed). It's shown
      // read-only; switching is only possible by starting a fresh project via the button below.
      h('div', { class: 'field' }, h('label', {}, t('studioLabel')),
        h('div', { style: { fontSize: '13px', fontWeight: '600', padding: '4px 0' } },
          app.project.kind === 'animation' ? t('modeMotion') : t('modeWhiteboard'))),
      h('div', { class: 'field', style: { fontSize: '11px', color: 'var(--text-dim)', lineHeight: '1.6' } },
        app.project.kind === 'animation' ? t('motionModeHint') : t('whiteboardModeHint')),
      h('button', { class: 'btn small', style: { width: '100%' }, onClick: () => app.switchStudio() },
        app.project.kind === 'animation' ? t('switchToWhiteboard') : t('switchToMotion')),
      select(t('dimensions'), `${app.project.width}x${app.project.height}`, [
        ['1920x1080', t('dimFullHd')],
        ['1280x720', t('dimHd')],
        ['960x540', t('dimLight')],
        ['1080x1080', t('dimSquare')],
        ['1080x1920', t('dimVertical')],
      ], (v) => resize(v)),
      select(t('fps'), String(app.project.fps), [['24','24'],['30','30'],['60','60']], (v) => { app.project.fps = parseInt(v); app.scheduleAutosave(); }),
      seg(t('autoZoomOnDraw'), app.project.autoZoom ? 'on' : 'off', [['on', t('enabled')], ['off', t('disabled')]], (v) => { app.project.autoZoom = (v === 'on'); app.player.draw(); app.scheduleAutosave(); app.refreshProperties(); }),
      select(t('playbackSpeed'), String(app.project.playbackSpeed || 1.0), [
        ['0.5', '0.5x (' + t('speedVerySlow') + ')'],
        ['0.75', '0.75x (' + t('speedSlow') + ')'],
        ['1.0', '1.0x (' + t('speedNormal') + ')'],
        ['1.5', '1.5x (' + t('speedFast') + ')'],
        ['2.0', '2.0x (' + t('speedVeryFast') + ')'],
        ['3.0', '3.0x (3x ' + t('speedVeryFast') + ')'],
      ], (v) => {
        const val = parseFloat(v);
        app.project.playbackSpeed = val;
        app.player.audio?.setPlaybackRate(val); // Update audio speed instantly in real-time
        app.player.draw();
        app.scheduleAutosave();
        app._transport?.(); // keep player transport select in sync!
      }),
    ], { key: 'sc-project', defaultOpen: false }));

    // Hand
    panel.appendChild(buildHandGroup(app));

    // Audio
    const audioBody = h('div', {});
    if (app.audio.el) {
      audioBody.append(
        h('div', { class: 'field' }, h('label', {}, app.project.audio?.name || t('audioFile'))),
        range(t('volume'), app.audio.volume, 0, 1, 0.01, (v) => { app.audio.setVolume(v); app.scheduleAutosave(); }),
        h('button', { class: 'btn small danger', onClick: () => { app.audio.unload(); app.project.audio = null; app.refreshProperties(); app.scheduleAutosave(); } }, t('removeAudio')),
      );
    } else {
      audioBody.append(h('button', { class: 'btn', onClick: () => uploadAudio(app) }, icon('upload'), t('uploadAudio')));
    }
    panel.appendChild(section(t('audioSection'), [secDesc('descAudio'), audioBody], { key: 'sc-audio', defaultOpen: false }));
  }

  function resize(v) {
    const [w, hh] = v.split('x').map(Number);
    app.project.width = w; app.project.height = hh;
    app.canvas.width = w; app.canvas.height = hh;
    app._fitStage(); app.player.draw(); app.refreshAll(); app.scheduleAutosave();
  }

  app._properties = render;
  render();
}

function buildHandGroup(app) {
  const g = h('div', {});
  const hand = app.project.hand || DEFAULT_HAND;

  // ---- Realistic writing-hand gallery (from online) ----
  g.append(h('div', { style: { fontSize: '12px', color: 'var(--text-dim)', marginBottom: '6px' } }, t('realisticHands')));
  const gallery = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '6px', marginBottom: '10px' } });
  for (const ho of ONLINE_HANDS) {
    const src = handIconUrl(ho.id);
    const active = hand.type === 'custom' && hand.src === src;
    const item = h('div', { title: ho.name,
      style: { aspectRatio: '1', background: '#fff', borderRadius: '8px', cursor: 'pointer', overflow: 'hidden', padding: '4px', border: active ? '2px solid var(--accent)' : '1px solid var(--border)', display: 'grid', placeItems: 'center' },
      onClick: () => app.setHand({ type: 'custom', src, tipFx: ho.tipFx, tipFy: ho.tipFy, aspect: 1, rot: ho.rot || 0 }) });
    // Preview each hand in its real writing orientation (upright, pen toward the surface)
    // so the thumbnail matches how it will actually draw on the board.
    item.appendChild(h('img', { src, loading: 'lazy', style: { width: '100%', height: '100%', objectFit: 'contain', transform: `rotate(${ho.rot || 0}deg) scale(0.9)`, transformOrigin: 'center' } }));
    gallery.appendChild(item);
  }
  g.append(gallery);

  if (hand.type === 'custom') {
    g.append(h('div', { style: { display: 'flex', gap: '6px', marginBottom: '10px' } },
      h('button', { class: 'btn small', style: { flex: '1' }, onClick: () => calibrateHand(app, hand.src) }, t('calibratePen')),
      h('button', { class: 'btn small', style: { flex: '1' }, onClick: () => onlineHandPicker(app) }, t('searchHand')),
    ));
  }

  g.append(h('button', { class: 'btn small', style: { width: '100%' }, onClick: () => uploadHand(app) }, icon('upload', 14), t('uploadHand')));

  // hand rotation (orient it vertically as if writing on the board)
  if (hand.type === 'custom') {
    const rotOut = h('span', { class: 'val' }, `${Math.round(hand.rot || 0)}°`);
    const rotSlider = h('input', { type: 'range', min: -180, max: 180, step: 1, value: hand.rot || 0,
      onInput: (e) => { const v = parseFloat(e.target.value); rotOut.textContent = `${Math.round(v)}°`; app.setHandLive({ ...hand, rot: v }); } });
    g.append(h('div', { class: 'field', style: { marginTop: '10px' } }, h('label', {}, t('handRotation')), h('div', { class: 'field-range' }, rotSlider, rotOut)));
  }

  // hand size
  const out = h('span', { class: 'val' }, `${Math.round((app.player.renderer.handScale) * 100)}%`);
  const slider = h('input', { type: 'range', min: 0.25, max: 1.4, step: 0.01, value: app.player.renderer.handScale,
    onInput: (e) => { const v = parseFloat(e.target.value); app.player.renderer.handScale = v; app.project.handScale = v; out.textContent = `${Math.round(v * 100)}%`; app.player.draw(); app.scheduleAutosave(); } });
  g.append(h('div', { class: 'field', style: { marginTop: '10px' } }, h('label', {}, t('handSize')), h('div', { class: 'field-range' }, slider, out)));

  return section(t('handSection'), [h('div', { class: 'sec-desc' }, t('descHand')), g], { key: 'sc-hand', defaultOpen: false });
}

// Pick a hand from thousands of online icons (with color), used as a custom hand.
function onlineHandPicker(app) {
  let color = '#1f2933';
  const grid = h('div', { class: 'lib-grid', style: { maxHeight: '40vh', overflowY: 'auto', marginTop: '10px' } });
  const search = h('input', { class: 'lib-search', placeholder: t('handSearchPh'), value: 'hand', style: { marginBottom: 0 } });
  const colorInput = h('input', { type: 'color', value: color, style: { width: '40px', height: '34px', border: '1px solid var(--border)', borderRadius: '6px', background: 'none' },
    onInput: (e) => { color = e.target.value; run(search.value); } });
  const info = h('div', { style: { fontSize: '11px', color: 'var(--text-dim)', margin: '8px 0' } }, '');

  async function run(q) {
    info.textContent = t('searching'); grid.innerHTML = '';
    try {
      const ids = await searchIcons(q || 'hand', 'line', 60);
      grid.innerHTML = '';
      for (const id of ids) {
        const item = h('div', { class: 'lib-item', title: id, onClick: () => {
          app.setHand({ type: 'custom', src: iconUrl(id, 'line', color), tipFx: 0.5, tipFy: 0.12, aspect: 1 });
          backdrop.close();
          toast(t('handChosen'), 'good');
        } });
        item.appendChild(h('img', { src: iconUrl(id, 'line', color), loading: 'lazy', style: { width: '100%', height: '100%', objectFit: 'contain' } }));
        grid.appendChild(item);
      }
      info.textContent = ids.length ? t('resultsCount', { n: ids.length }) : t('noResults');
    } catch (e) { info.textContent = t('searchFailed'); }
  }
  let timer; search.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(search.value.trim()), 350); });

  const body = h('div', {},
    h('p', { style: { fontSize: '13px', color: 'var(--text-dim)', marginTop: 0 } }, t('handPickerIntro')),
    h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, search, colorInput),
    info, grid,
  );
  const backdrop = modal({ title: t('handFromInternet'), body, okText: t('close'), cancelText: '' });
  run('hand');
}

function uploadHand(app) {
  const input = h('input', { type: 'file', accept: 'image/png,image/webp,image/*', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files[0]; input.remove();
    if (!f) return;
    const r = new FileReader();
    r.onload = () => calibrateHand(app, r.result);
    r.readAsDataURL(f);
  });
  input.click();
}

// Modal to click the pen tip on the uploaded image and save it as fractions.
function calibrateHand(app, src) {
  const wrap = h('div', { style: { position: 'relative', userSelect: 'none', maxHeight: '50vh', overflow: 'hidden', borderRadius: '8px', background: '#eef2f7' } });
  const img = h('img', { src, style: { display: 'block', maxWidth: '100%', maxHeight: '50vh', margin: '0 auto' } });
  const dot = h('div', { style: { position: 'absolute', width: '18px', height: '18px', border: '3px solid #ff5d6c', borderRadius: '50%', boxShadow: '0 0 0 2px #fff', transform: 'translate(-50%,-50%)', pointerEvents: 'none', left: '20%', top: '12%' } });
  wrap.append(img, dot);
  let fx = 0.2, fy = 0.12, aspect = 1;

  const place = (e) => {
    const rect = img.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(e.clientY - rect.top, 0), rect.height);
    fx = x / rect.width; fy = y / rect.height;
    dot.style.left = `${fx * 100}%`; dot.style.top = `${fy * 100}%`;
  };
  wrap.addEventListener('click', place);
  img.addEventListener('load', () => { aspect = (img.naturalWidth || 1) / (img.naturalHeight || 1); });

  const body = h('div', {},
    h('p', { style: { fontSize: '13px', color: 'var(--text-dim)', marginTop: 0 } }, t('calibrateIntro')),
    wrap,
  );
  modal({
    title: t('calibrateTitle'), body, okText: t('saveHand'),
    onOk: () => { app.setHand({ type: 'custom', src, tipFx: fx, tipFy: fy, aspect }); toast(t('handCalibrated'), 'good'); },
  });
}

function uploadAudio(app) {
  const input = h('input', { type: 'file', accept: 'audio/*', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files[0]; input.remove();
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { app.audio.load(r.result, 1); app.project.audio = { name: f.name, src: r.result, volume: 1 }; app.refreshProperties(); app.scheduleAutosave(); toast(t('audioAdded'), 'good'); };
    r.readAsDataURL(f);
  });
  input.click();
}

function uploadBgImage(app, sc) {
  const input = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const f = input.files[0];
    input.remove();
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      sc.background = `image:${r.result}`;
      app.player.draw();
      app.refreshProperties();
      app.scheduleAutosave();
      toast(t('bgImageAdded') || 'Background image set!', 'good');
    };
    r.readAsDataURL(f);
  });
  input.click();
}

function fmtVal(v, unit) {
  const n = Math.abs(v) < 10 && v % 1 !== 0 ? v.toFixed(2) : Math.round(v * 100) / 100;
  return `${n}${unit}`;
}
function toHex(c) {
  if (!c) return '#000000';
  if (c.startsWith('#')) return c.length === 4 ? '#' + [...c.slice(1)].map((x) => x + x).join('') : c;
  return '#000000';
}

function getBgType(bg) {
  if (!bg) return 'solid';
  if (bg === 'blueprint') return 'blueprint';
  if (bg.includes(':')) return bg.split(':')[0];
  if (['grid', 'dots', 'lined'].includes(bg)) return bg;
  return 'solid';
}

function getBgColor(bg) {
  if (!bg) return '#ffffff';
  if (bg === 'blueprint') return '#0f172a';
  if (bg.includes(':')) {
    const parts = bg.split(':');
    return parts.slice(1).join(':');
  }
  if (['grid', 'dots', 'lined'].includes(bg)) return '#ffffff';
  return bg;
}
