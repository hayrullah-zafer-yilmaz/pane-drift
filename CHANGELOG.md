# Changelog

## 0.1.0

First release.

- `createPanel` with dragging, resizing from eight edges, edge and grid snapping, and containment.
- `collapse`, `minimize`, `maximize`, `normalize` and `restore`. Minimized panels line up along the bottom and wrap into rows that always fit the screen.
- One page-wide stack for z-order and focus, with `getPanels`, `getPanel`, `getActivePanel`, `closeAll` and `setBaseZIndex`.
- `beforeClose` to keep a panel open.
- Effects per phase, with `fadeScale` built in.
- Keyboard moving and resizing, labelled dialogs and translatable button labels.
- Light and dark themes through `--pd-*` CSS variables.
- Vue and React components, and a `<pane-drift>` element.
- Script tag build that exposes `window.PaneDrift`.
