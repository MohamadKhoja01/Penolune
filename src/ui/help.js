// Reference "User guide" dialog. Two word-only sections: what each area of the app does, and a
// two-column table of keyboard shortcuts (kept in sync with app.js _bindKeys). This is the one
// dialog allowed its own internal scroll, since it is a long reference the user reads through.
import { h, icon } from './components.js';
import { t } from './i18n.js';

// Shortcut key labels are literal (not translated) so they always match what's on the keyboard.
const SHORTCUTS = [
  ['Space', 'scPlay'],
  ['Delete / Backspace', 'scDelete'],
  ['Ctrl / Cmd + S', 'scSave'],
  ['Ctrl / Cmd + D', 'scDuplicate'],
  ['Ctrl / Cmd + Z  ·  Shift + Z', 'scUndoRedo'],
  ['Ctrl / Cmd + C  ·  V', 'scCopyPaste'],
  ['Esc', 'scDeselect'],
  ['← ↑ → ↓', 'scNudge'],
  ['+ / −', 'scResize'],
];

const AREAS = ['helpLibrary', 'helpWhiteboard', 'helpProperties', 'helpTimeline', 'helpTransport', 'helpAi', 'helpExport'];

export function showHelp() {
  const backdrop = h('div', { class: 'modal-backdrop' });
  const close = () => backdrop.remove();

  const areaList = h('ul', { class: 'help-list' },
    ...AREAS.map((k) => h('li', {}, t(k))),
  );

  const shortcutRows = SHORTCUTS.map(([keys, descKey]) => h('tr', {},
    h('td', { class: 'help-keys' }, keys),
    h('td', {}, t(descKey)),
  ));

  const box = h('div', { class: 'modal help-modal' },
    h('h2', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, icon('help', 20), t('helpTitle')),
    h('div', { class: 'help-scroll' },
      h('h3', { class: 'help-heading' }, t('helpWhatCanYouDo')),
      areaList,
      h('h3', { class: 'help-heading' }, t('helpShortcuts')),
      h('table', { class: 'help-table' }, h('tbody', {}, ...shortcutRows)),
    ),
    h('div', { class: 'actions' },
      h('button', { class: 'btn primary', onClick: close }, t('close')),
    ),
  );
  backdrop.appendChild(box);
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  document.body.appendChild(backdrop);
  return { close };
}
