# pane-drift

[![npm](https://img.shields.io/npm/v/pane-drift)](https://www.npmjs.com/package/pane-drift)
[![CI](https://github.com/hayrullah-zafer-yilmaz/pane-drift/actions/workflows/ci.yml/badge.svg)](https://github.com/hayrullah-zafer-yilmaz/pane-drift/actions/workflows/ci.yml)
[![Bundle size](https://img.shields.io/bundlejs/size/pane-drift)](https://bundlejs.com/?q=pane-drift)
![Types](https://img.shields.io/npm/types/pane-drift)
[![License](https://img.shields.io/npm/l/pane-drift)](LICENSE)

Floating panels for any web page. Drag, resize, collapse, minimize, maximize and stack them with one function call.

<p align="center">
  <img src="docs/assets/demo.gif" width="800" alt="Floating panels are dragged, resized, stacked, recolored, minimized to the bottom row and maximized">
</p>

<p align="center">
  <a href="https://hayrullah-zafer-yilmaz.github.io/pane-drift/">Live demo</a> |
  <a href="CHANGELOG.md">Changelog</a>
</p>

- **Works with any stack:** a dependency-free core, Vue and React components, and a `<pane-drift>` element for Angular, Svelte or plain HTML.
- **One stack for the page:** every panel shares z-order, focus and the minimized row, whichever entry point created it.
- **Real window behavior:** drag by the header, resize from eight edges, snap to edges or a grid, double-click to maximize.
- **Keyboard and screen readers:** panels are labelled dialogs, arrow keys move a focused header and Shift + arrows resize it.
- **Safe by default:** strings are shown as text. HTML is only parsed when you pass `{ html }`.
- **Themeable:** light and dark out of the box, every color and size is a `--pd-*` CSS variable.
- **Effects you control:** each phase takes an async function, so any animation library can drive it.
- **Small:** about 8 KB gzipped, with no dependencies.

## Install

```bash
npm install pane-drift
```

Or use a script tag:

```html
<script src="https://cdn.jsdelivr.net/npm/pane-drift"></script>
```

The script exposes `window.PaneDrift` and registers the `<pane-drift>` element.

## Quick start

```js
import { createPanel } from 'pane-drift';

const panel = createPanel({
  title: 'Settings',
  content: document.querySelector('#settings-form'),
  width: 420,
  position: 'center'
});

panel.on('statechange', ({ state }) => console.log(state));

await panel.maximize();
await panel.close();
```

## Options

| Option          | Type                                   | Default                            |
| --------------- | -------------------------------------- | ---------------------------------- |
| `title`         | `string`                               | `''`                               |
| `content`       | `string \| Node \| { html } \| null`   | `null`                             |
| `container`     | `HTMLElement`                          | `document.body`                    |
| `position`      | placement name or `{ x, y }`           | centered, cascading                |
| `margin`        | `number`                               | `16`                               |
| `width`         | `number`                               | `420`                              |
| `height`        | `number \| 'auto'`                     | `'auto'`                           |
| `draggable`     | `boolean \| DragOptions`               | `true`                             |
| `resizable`     | `boolean \| ResizeOptions`             | `true`                             |
| `controls`      | `('collapse' \| 'minimize' \| 'maximize' \| 'close')[]` | `['minimize', 'maximize', 'close']` |
| `labels`        | `Partial<ControlLabels>`               | English                            |
| `theme`         | `'auto' \| 'light' \| 'dark'`          | `'auto'`                           |
| `className`     | `string`                               |                                    |
| `effects`       | `PanelEffects \| false`                | short fade and scale               |
| `closeOnEscape` | `boolean`                              | `false`                            |
| `keyboard`      | `boolean`                              | `true`                             |
| `focus`         | `boolean`                              | `true`                             |
| `beforeClose`   | `(panel) => boolean \| Promise<boolean>` |                                  |
| `nonce`         | `string`                               |                                    |

Placements: `center`, `top`, `bottom`, `left`, `right`, `top-left`, `top-right`, `bottom-left`, `bottom-right`.

`DragOptions`: `handle` (`'header'`, `'panel'` or a selector), `containment` (`true`), `grid` (`0`), `edgeSnap` (`12`).

`ResizeOptions`: `minWidth` (`200`), `minHeight` (`80`), `maxWidth`, `maxHeight`, `edges` (all eight).

Panels in `document.body` are fixed to the viewport. Panels in another container are positioned inside it, so give that container `position: relative`.

## Panel

| Member                                   | What it does                                                   |
| ---------------------------------------- | -------------------------------------------------------------- |
| `id`, `element`, `header`, `body`        | The panel and its parts                                        |
| `state`                                  | `normal`, `collapsed`, `minimized`, `maximized` or `closed`    |
| `opened`                                 | Resolves when the open effect has finished                     |
| `setTitle(text)`, `setContent(content)`  | Updates the header or the body                                 |
| `getRect()`, `move(x, y)`, `resize(w, h)` | Reads or sets the normal-state rectangle                      |
| `front()`                                | Brings the panel to the top of the stack                       |
| `collapse()`, `minimize()`, `maximize()` | Changes the state                                              |
| `normalize()`, `restore()`               | Back to normal, or undo the last minimize                      |
| `toggleCollapse()`, `toggleMaximize()`   | Switches between two states                                    |
| `close()`                                | Runs `beforeClose` and the close effect, resolves `false` if kept open |
| `destroy()`                              | Removes the panel at once                                      |
| `on(type, handler)`, `off(type, handler)` | Listens to events. `on` returns a function that stops listening |

Events: `statechange`, `front`, `dragstart`, `drag`, `dragend`, `resizestart`, `resize`, `resizeend`, `close`.

## Page functions

| Function              | What it does                                      |
| --------------------- | ------------------------------------------------- |
| `getPanels()`         | Every open panel, bottom to top                   |
| `getPanel(id)`        | One panel by id                                   |
| `getActivePanel()`    | The panel at the front that is not minimized      |
| `closeAll()`          | Closes every panel, resolves how many closed      |
| `setBaseZIndex(n)`    | The z-index of the lowest panel, `1000` by default |

## Effects

An effect is a function that takes the panel element and returns a promise. The panel waits for it.

```js
import { createPanel, fadeScale } from 'pane-drift';

createPanel({
  effects: {
    open: fadeScale({ duration: 240, scale: 0.9 }),
    minimize: (element) => element.animate([{ opacity: 1 }, { opacity: 0 }], 200).finished,
    close: null
  }
});
```

Phases are `open`, `close`, `minimize` and `restore`. The context tells you the phase and whether the user prefers reduced motion. `effects: false` turns every effect off.

## Vue

```vue
<script setup>
import { ref } from 'vue';
import { PaneDrift } from 'pane-drift/vue';

const open = ref(true);
</script>

<template>
  <PaneDrift v-model:open="open" title="Settings" :options="{ width: 360 }">
    <SettingsForm />
  </PaneDrift>
</template>
```

Emits `close`, `statechange` and `ready` with the panel.

## React

```jsx
import { useState } from 'react';
import { PaneDrift } from 'pane-drift/react';

export function Settings() {
  const [open, setOpen] = useState(true);
  return (
    <PaneDrift open={open} title="Settings" options={{ width: 360 }} onClose={() => setOpen(false)}>
      <SettingsForm />
    </PaneDrift>
  );
}
```

Props: `open`, `title`, `options`, `onClose`, `onStateChange`, `panelRef`.

## HTML element

```html
<script type="module">
  import { definePaneDriftElement } from 'pane-drift/element';
  definePaneDriftElement();
</script>

<pane-drift title="Notes" position="bottom-right" width="300" controls="minimize close">
  <p>Plain HTML, no build step.</p>
</pane-drift>
```

Attributes: `title`, `position`, `x`, `y`, `width`, `height`, `controls`, `theme`, `panel-class`, `no-drag`, `no-resize`, `no-effects`, `no-focus`, `close-on-escape`, `remove-on-close`. The element fires `pane-drift-close` when its panel closes.

## Theming

```css
.pd-panel {
  --pd-accent: #8250df;
  --pd-radius: 14px;
}

.my-tool-panel {
  --pd-header-bg: #fff8c5;
}
```

Variables: `--pd-bg`, `--pd-fg`, `--pd-muted`, `--pd-border`, `--pd-header-bg`, `--pd-hover`, `--pd-accent`, `--pd-danger`, `--pd-radius`, `--pd-shadow`, `--pd-shadow-active`, `--pd-font`, `--pd-header-height`, `--pd-minimized-width`, `--pd-minimized-min-width`, `--pd-gap`.

The stylesheet is added to the page the first time a panel is created, never on import. Pass `nonce` if your Content Security Policy needs one.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari.

## License

MIT
