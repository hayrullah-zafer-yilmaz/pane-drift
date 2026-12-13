import { closeAll, createPanel, getPanels, type Panel } from 'pane-drift';
import { definePaneDriftElement } from 'pane-drift/element';

definePaneDriftElement();

const root = document.documentElement;
const stage = document.getElementById('stage')!;
const themeButton = document.querySelector<HTMLButtonElement>('[data-action=theme]')!;
let dark = matchMedia('(prefers-color-scheme: dark)').matches;
let accent = '';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function theme() {
  return dark ? 'dark' : 'light';
}

function decorate(panel: Panel) {
  panel.element.dataset.pdTheme = theme();
  if (accent) panel.element.style.setProperty('--pd-accent', accent);
  return panel;
}

function applyTheme() {
  root.classList.toggle('dark', dark);
  themeButton.textContent = dark ? 'Light' : 'Dark';
  themeButton.setAttribute('aria-pressed', String(dark));
  for (const panel of getPanels()) panel.element.dataset.pdTheme = theme();
}

function welcome() {
  const log = el('pre', { className: 'log' }, 'Events show up here.');
  const lines: string[] = [];
  const write = (line: string) => {
    lines.unshift(line);
    log.textContent = lines.slice(0, 8).join('\n');
  };
  const body = el(
    'div',
    {},
    el('p', {}, 'Every panel here comes from one call to createPanel. Try the buttons in the header, or drag this one around.'),
    log
  );
  const panel = decorate(createPanel({ title: 'Welcome', content: body, width: 380, controls: ['collapse', 'minimize', 'maximize', 'close'] }));
  panel.on('statechange', ({ state, previous }) => write(`state: ${previous} -> ${state}`));
  panel.on('dragend', ({ x, y }) => write(`moved to ${Math.round(x)}, ${Math.round(y)}`));
  panel.on('resizeend', ({ width, height }) => write(`resized to ${Math.round(width)} x ${Math.round(height)}`));
}

function notes() {
  const area = el('textarea', { className: 'notes', placeholder: 'Write something...', value: localStorage.getItem('pd-notes') ?? '' });
  area.addEventListener('input', () => localStorage.setItem('pd-notes', area.value));
  decorate(createPanel({ title: 'Notes', content: area, width: 320, height: 260, position: 'top-left', margin: 72 }));
}

function inspector() {
  const form = el(
    'form',
    { className: 'panel-form' },
    el('label', {}, 'Name', el('input', { value: 'Panel' })),
    el('label', {}, 'Placement', el('select', {}, ...['center', 'top-left', 'bottom-right'].map((value) => el('option', { value }, value)))),
    el('label', {}, 'Opacity', el('input', { type: 'range', min: '0', max: '100', value: '100' }))
  );
  form.addEventListener('submit', (event) => event.preventDefault());
  decorate(createPanel({ title: 'Inspector', content: form, width: 280, position: 'right', resizable: { minWidth: 240, edges: ['w', 's', 'sw'] } }));
}

function palette() {
  const colors = ['#0969da', '#8250df', '#bf3989', '#cf222e', '#bc4c00', '#1a7f37', '#0a7d8c', '#57606a', '#4493f8', '#a371f7', '#f778ba', '#2da44e'];
  const grid = el('div', { className: 'swatches' });
  for (const color of colors) {
    const swatch = el('button', { type: 'button', title: color });
    swatch.style.background = color;
    swatch.setAttribute('aria-label', `Accent ${color}`);
    swatch.addEventListener('click', () => {
      accent = color;
      for (const panel of getPanels()) panel.element.style.setProperty('--pd-accent', color);
    });
    grid.append(swatch);
  }
  decorate(createPanel({ title: 'Accent color', content: grid, width: 260, position: 'bottom-right', resizable: false, controls: ['collapse', 'close'] }));
}

function cascade() {
  for (let index = 1; index <= 5; index += 1) {
    decorate(createPanel({ title: `Window ${index}`, content: `Panel ${index} of 5. Click one to bring it to the front.`, width: 300, height: 160 }));
  }
}

function guarded() {
  const panel = decorate(
    createPanel({
      title: 'Unsaved changes',
      content: 'Closing this panel asks first, through the beforeClose option.',
      width: 320,
      beforeClose: () => confirm('Discard your changes?')
    })
  );
  panel.front();
}

function contained() {
  const count = getPanels().filter((panel) => panel.container === stage).length + 1;
  decorate(createPanel({ container: stage, title: `Contained ${count}`, content: 'This panel cannot leave the dashed box.', width: 260, height: 150 }));
}

function element() {
  const node = document.createElement('pane-drift');
  node.setAttribute('title', 'Hello');
  node.setAttribute('position', 'bottom-right');
  node.setAttribute('width', '300');
  node.setAttribute('theme', theme());
  node.setAttribute('remove-on-close', '');
  node.append(el('p', {}, 'Plain HTML, no build step.'));
  document.body.append(node);
}

const actions: Record<string, () => void> = {
  welcome,
  notes,
  inspector,
  palette,
  cascade,
  guarded,
  contained,
  element,
  theme: () => {
    dark = !dark;
    applyTheme();
  },
  'close-all': () => void closeAll()
};

document.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('[data-action]');
  const action = button?.dataset.action;
  if (action) actions[action]?.();
});

applyTheme();
welcome();
notes();
