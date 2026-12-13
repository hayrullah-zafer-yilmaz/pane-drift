import { describe, expect, it, vi } from 'vitest';
import { closeAll, createPanel, getActivePanel, getPanel, getPanels } from '../src/index';

const quiet = { effects: false as const };

function pointer(type: string, target: Element, x: number, y: number) {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true }));
}

describe('createPanel', () => {
  it('builds an accessible panel and injects styles once', () => {
    const panel = createPanel({ ...quiet, title: 'Settings', content: 'Hello' });
    createPanel(quiet);
    expect(document.querySelectorAll('#pane-drift-styles')).toHaveLength(1);
    expect(panel.element.getAttribute('role')).toBe('dialog');
    expect(panel.element.getAttribute('aria-labelledby')).toBe(`${panel.id}-title`);
    expect(document.getElementById(`${panel.id}-title`)?.textContent).toBe('Settings');
    expect(panel.body.textContent).toBe('Hello');
    expect(panel.header.querySelectorAll('.pd-btn')).toHaveLength(3);
  });

  it('shows strings as text and only parses html on request', () => {
    const panel = createPanel({ ...quiet, content: '<img src=x onerror=alert(1)>' });
    expect(panel.body.querySelector('img')).toBeNull();
    panel.setContent({ html: '<b>bold</b>' });
    expect(panel.body.querySelector('b')?.textContent).toBe('bold');
    const node = document.createElement('p');
    panel.setContent(node);
    expect(panel.body.firstChild).toBe(node);
  });

  it('uses exact and named positions', () => {
    const exact = createPanel({ ...quiet, position: { x: 30, y: 40 }, width: 300, height: 200 });
    expect(exact.getRect()).toEqual({ x: 30, y: 40, width: 300, height: 200 });
    const corner = createPanel({ ...quiet, position: 'top-right', width: 300, height: 200, margin: 10 });
    expect(corner.getRect()).toMatchObject({ x: window.innerWidth - 310, y: 10 });
  });

  it('cascades panels without a position', () => {
    const first = createPanel({ ...quiet, width: 300, height: 200 });
    const second = createPanel({ ...quiet, width: 300, height: 200 });
    expect(second.getRect().x - first.getRect().x).toBe(24);
    expect(second.getRect().y - first.getRect().y).toBe(24);
  });

  it('places panels inside a container', () => {
    const box = document.createElement('div');
    document.body.append(box);
    const panel = createPanel({ ...quiet, container: box });
    expect(panel.element.parentElement).toBe(box);
    expect(panel.element.classList.contains('pd-contained')).toBe(true);
  });

  it('moves through states', async () => {
    const panel = createPanel(quiet);
    const states: string[] = [];
    panel.on('statechange', ({ state }) => states.push(state));
    await panel.maximize();
    expect(panel.element.dataset.pdState).toBe('maximized');
    await panel.minimize();
    expect(panel.state).toBe('minimized');
    await panel.restore();
    expect(panel.state).toBe('maximized');
    await panel.normalize();
    await panel.toggleCollapse();
    expect(panel.state).toBe('collapsed');
    await panel.toggleCollapse();
    expect(states).toEqual(['maximized', 'minimized', 'maximized', 'normal', 'collapsed', 'normal']);
  });

  it('runs the header buttons and updates their labels', async () => {
    const panel = createPanel({ ...quiet, controls: ['collapse', 'maximize', 'close'], labels: { maximize: 'Enlarge' } });
    const maximize = panel.header.querySelector<HTMLButtonElement>('[data-pd-control=maximize]')!;
    expect(maximize.getAttribute('aria-label')).toBe('Enlarge');
    maximize.click();
    expect(panel.state).toBe('maximized');
    expect(maximize.getAttribute('aria-label')).toBe('Restore');
    panel.header.querySelector<HTMLButtonElement>('[data-pd-control=close]')!.click();
    await vi.waitFor(() => expect(panel.state).toBe('closed'));
  });

  it('lets beforeClose keep the panel open', async () => {
    let allow = false;
    const panel = createPanel({ ...quiet, beforeClose: async () => allow });
    expect(await panel.close()).toBe(false);
    expect(panel.element.isConnected).toBe(true);
    allow = true;
    expect(await panel.close()).toBe(true);
    expect(panel.element.isConnected).toBe(false);
    expect(getPanel(panel.id)).toBeUndefined();
  });

  it('waits for custom effects and survives broken ones', async () => {
    const phases: string[] = [];
    const panel = createPanel({
      effects: {
        open: (_el, { phase }) => void phases.push(phase),
        minimize: async (_el, { phase }) => {
          phases.push(phase);
          throw new Error('boom');
        },
        close: (_el, { phase }) => new Promise((resolve) => setTimeout(() => (phases.push(phase), resolve()), 5))
      }
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await panel.opened;
    await panel.minimize();
    expect(panel.state).toBe('minimized');
    await panel.close();
    expect(phases).toEqual(['open', 'minimize', 'close']);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it('drags the panel by its header inside the viewport', () => {
    const panel = createPanel({ ...quiet, position: { x: 100, y: 100 }, width: 300, height: 200 });
    const events: string[] = [];
    panel.on('dragstart', () => events.push('start'));
    panel.on('dragend', () => events.push('end'));
    pointer('pointerdown', panel.header, 10, 10);
    pointer('pointermove', panel.header, 60, 40);
    expect(panel.getRect()).toMatchObject({ x: 150, y: 130 });
    pointer('pointermove', panel.header, -500, -500);
    expect(panel.getRect()).toMatchObject({ x: 0, y: 0 });
    pointer('pointerup', panel.header, -500, -500);
    pointer('pointermove', panel.header, 300, 300);
    expect(panel.getRect()).toMatchObject({ x: 0, y: 0 });
    expect(events).toEqual(['start', 'end']);
  });

  it('does not drag from buttons or while maximized', async () => {
    const panel = createPanel({ ...quiet, position: { x: 100, y: 100 }, width: 300, height: 200 });
    const button = panel.header.querySelector('.pd-btn')!;
    pointer('pointerdown', button, 0, 0);
    pointer('pointermove', button, 50, 50);
    pointer('pointerup', button, 50, 50);
    expect(panel.getRect()).toMatchObject({ x: 100, y: 100 });
    await panel.maximize();
    pointer('pointerdown', panel.header, 0, 0);
    pointer('pointermove', panel.header, 50, 50);
    pointer('pointerup', panel.header, 50, 50);
    expect(panel.getRect()).toMatchObject({ x: 100, y: 100 });
  });

  it('snaps drags to a grid', () => {
    const panel = createPanel({ ...quiet, position: { x: 100, y: 100 }, width: 300, height: 200, draggable: { grid: 20, edgeSnap: 0 } });
    pointer('pointerdown', panel.header, 0, 0);
    pointer('pointermove', panel.header, 27, 13);
    pointer('pointerup', panel.header, 27, 13);
    expect(panel.getRect()).toMatchObject({ x: 120, y: 120 });
  });

  it('resizes from a handle within limits', () => {
    const panel = createPanel({ ...quiet, position: { x: 100, y: 100 }, width: 300, height: 200, resizable: { minWidth: 250, edges: ['se', 'w'] } });
    expect(panel.element.querySelectorAll('.pd-resize')).toHaveLength(2);
    const corner = panel.element.querySelector('[data-pd-edge=se]')!;
    pointer('pointerdown', corner, 0, 0);
    pointer('pointermove', corner, 40, 30);
    pointer('pointerup', corner, 40, 30);
    expect(panel.getRect()).toEqual({ x: 100, y: 100, width: 340, height: 230 });
    const left = panel.element.querySelector('[data-pd-edge=w]')!;
    pointer('pointerdown', left, 0, 0);
    pointer('pointermove', left, 200, 0);
    pointer('pointerup', left, 200, 0);
    expect(panel.getRect()).toMatchObject({ x: 190, width: 250 });
  });

  it('moves and resizes with the keyboard', () => {
    const panel = createPanel({ ...quiet, position: { x: 100, y: 100 }, width: 300, height: 200 });
    const key = (init: KeyboardEventInit) => panel.header.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    expect(panel.header.tabIndex).toBe(0);
    key({ key: 'ArrowRight' });
    key({ key: 'ArrowDown', altKey: true });
    expect(panel.getRect()).toMatchObject({ x: 110, y: 101 });
    key({ key: 'ArrowRight', shiftKey: true });
    expect(panel.getRect().width).toBe(310);
  });

  it('fits a small screen and stays in view when the window shrinks', () => {
    const width = window.innerWidth;
    window.innerWidth = 375;
    try {
      const panel = createPanel(quiet);
      const rect = panel.getRect();
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(375);
      const placed = createPanel({ ...quiet, position: { x: 300, y: 100 }, width: 300, height: 200 });
      window.innerWidth = 320;
      window.dispatchEvent(new Event('resize'));
      expect(placed.getRect().x + placed.getRect().width).toBeLessThanOrEqual(320);
    } finally {
      window.innerWidth = width;
    }
  });

  it('closes on Escape when asked', async () => {
    const panel = createPanel({ ...quiet, closeOnEscape: true });
    panel.element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await vi.waitFor(() => expect(panel.state).toBe('closed'));
  });
});

describe('manager', () => {
  it('stacks panels and brings the clicked one to the front', () => {
    const first = createPanel(quiet);
    const second = createPanel(quiet);
    expect(Number(second.element.style.zIndex)).toBeGreaterThan(Number(first.element.style.zIndex));
    expect(getActivePanel()).toBe(second);
    const fronted = vi.fn();
    first.on('front', fronted);
    pointer('pointerdown', first.body, 0, 0);
    expect(Number(first.element.style.zIndex)).toBeGreaterThan(Number(second.element.style.zIndex));
    expect(first.element.classList.contains('pd-active')).toBe(true);
    expect(second.element.classList.contains('pd-active')).toBe(false);
    expect(fronted).toHaveBeenCalledOnce();
  });

  it('lines up minimized panels and hands focus to the next one', async () => {
    const first = createPanel(quiet);
    const second = createPanel(quiet);
    await second.minimize();
    await first.minimize();
    const left = (panel: typeof first) => panel.element.style.getPropertyValue('--pd-minimized-left');
    expect(left(second)).toBe('8px');
    expect(left(first)).toBe('236px');
    await second.restore();
    expect(left(first)).toBe('8px');
    expect(left(second)).toBe('');
    expect(getActivePanel()).toBe(second);
  });

  it('wraps the minimized row instead of running off a narrow screen', async () => {
    const width = window.innerWidth;
    window.innerWidth = 500;
    try {
      const panels = Array.from({ length: 5 }, () => createPanel(quiet));
      for (const panel of panels) await panel.minimize();
      const slots = panels.map((panel) => ({
        left: parseFloat(panel.element.style.getPropertyValue('--pd-minimized-left')),
        bottom: parseFloat(panel.element.style.getPropertyValue('--pd-minimized-bottom')),
        width: parseFloat(panel.element.style.getPropertyValue('--pd-minimized-size'))
      }));
      for (const slot of slots) expect(slot.left + slot.width).toBeLessThanOrEqual(500);
      expect(new Set(slots.map((slot) => slot.bottom)).size).toBe(3);
      window.innerWidth = 200;
      window.dispatchEvent(new Event('resize'));
      const narrow = parseFloat(panels[0]!.element.style.getPropertyValue('--pd-minimized-size'));
      expect(narrow).toBe(184);
    } finally {
      window.innerWidth = width;
    }
  });

  it('closes everything', async () => {
    createPanel(quiet);
    createPanel({ ...quiet, beforeClose: () => false });
    expect(await closeAll()).toBe(1);
    expect(getPanels()).toHaveLength(1);
  });
});
