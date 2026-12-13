import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick, ref } from 'vue';
import { PANE_DRIFT_CLOSE_EVENT, definePaneDriftElement, type PaneDriftElement } from '../src/element';
import { PaneDrift as ReactPaneDrift } from '../src/react';
import { PaneDrift as VuePaneDrift } from '../src/vue';
import { getPanels } from '../src/index';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('<pane-drift>', () => {
  definePaneDriftElement();

  it('moves its children into a panel and follows attributes', async () => {
    document.body.innerHTML =
      '<pane-drift title="Notes" x="20" y="30" width="320" height="240" controls="close" theme="dark" no-effects><p>Body</p></pane-drift>';
    const element = document.querySelector<PaneDriftElement>('pane-drift')!;
    const panel = element.panel!;
    expect(panel.body.querySelector('p')?.textContent).toBe('Body');
    expect(panel.getRect()).toEqual({ x: 20, y: 30, width: 320, height: 240 });
    expect(panel.header.querySelectorAll('.pd-btn')).toHaveLength(1);
    expect(panel.element.dataset.pdTheme).toBe('dark');
    element.setAttribute('title', 'Renamed');
    expect(panel.header.textContent).toBe('Renamed');

    const closed = vi.fn();
    element.addEventListener(PANE_DRIFT_CLOSE_EVENT, closed);
    await element.close();
    expect(closed).toHaveBeenCalledOnce();
    expect(element.panel).toBeNull();
  });

  it('gives children back and removes the panel when the element is removed', async () => {
    document.body.innerHTML = '<pane-drift no-effects><span>kept</span></pane-drift>';
    const element = document.querySelector<PaneDriftElement>('pane-drift')!;
    element.remove();
    await Promise.resolve();
    expect(getPanels()).toHaveLength(0);
    expect(element.querySelector('span')?.textContent).toBe('kept');
  });
});

describe('React', () => {
  it('portals children into the panel and reports close', async () => {
    const onClose = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    let setOpen: (value: boolean) => void = () => {};
    function App() {
      const [open, set] = useState(true);
      setOpen = set;
      return createElement(ReactPaneDrift, { open, title: 'React', options: { effects: false }, onClose }, createElement('b', null, 'hi'));
    }
    await act(async () => root.render(createElement(App)));
    const panel = getPanels()[0]!;
    expect(panel.body.querySelector('b')?.textContent).toBe('hi');
    expect(panel.header.textContent).toBe('React');

    await act(async () => setOpen(false));
    expect(getPanels()).toHaveLength(0);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => setOpen(true));
    await act(async () => {
      await getPanels()[0]!.close();
    });
    expect(onClose).toHaveBeenCalledOnce();
    await act(async () => root.unmount());
  });
});

describe('Vue', () => {
  it('teleports the slot and syncs v-model:open', async () => {
    const open = ref(true);
    const host = document.createElement('div');
    document.body.append(host);
    const app = createApp({
      render: () =>
        h(
          VuePaneDrift,
          { open: open.value, 'onUpdate:open': (value: boolean) => (open.value = value), title: 'Vue', options: { effects: false } },
          () => h('i', 'slot')
        )
    });
    app.mount(host);
    await nextTick();
    const panel = getPanels()[0]!;
    expect(panel.body.querySelector('i')?.textContent).toBe('slot');

    await panel.close();
    await nextTick();
    expect(open.value).toBe(false);
    expect(getPanels()).toHaveLength(0);

    open.value = true;
    await nextTick();
    await nextTick();
    expect(getPanels()).toHaveLength(1);
    app.unmount();
    expect(getPanels()).toHaveLength(0);
  });
});
