import { shelfLayout } from './geometry';
import type { Panel, PanelSize } from './types';

export interface ManagedPanel extends Panel {
  setActive(active: boolean): void;
  notifyFront(): void;
  getBounds(): PanelSize;
}

class PanelManager {
  private stack: ManagedPanel[] = [];
  private minimized: ManagedPanel[] = [];
  private active: ManagedPanel | null = null;
  private watchedViews = new WeakSet<Window>();
  baseZIndex = 1000;
  private counter = 0;

  nextId(): string {
    this.counter += 1;
    return `pd-${this.counter}`;
  }

  add(panel: ManagedPanel): void {
    this.stack.push(panel);
    this.restack();
  }

  remove(panel: ManagedPanel): void {
    this.stack = this.stack.filter((item) => item !== panel);
    this.unmarkMinimized(panel);
    if (this.active === panel) this.active = null;
    this.restack();
    this.activateTop();
  }

  front(panel: ManagedPanel): void {
    if (!this.stack.includes(panel)) return;
    const changed = this.stack.at(-1) !== panel || this.active !== panel;
    this.stack = [...this.stack.filter((item) => item !== panel), panel];
    this.restack();
    this.setActive(panel);
    if (changed) panel.notifyFront();
  }

  markMinimized(panel: ManagedPanel): void {
    if (!this.minimized.includes(panel)) this.minimized.push(panel);
    this.watchView(panel.container.ownerDocument.defaultView);
    this.layoutMinimized();
    if (this.active === panel) this.activateTop();
  }

  unmarkMinimized(panel: ManagedPanel): void {
    if (!this.minimized.includes(panel)) return;
    this.minimized = this.minimized.filter((item) => item !== panel);
    for (const name of SHELF_PROPERTIES) panel.element.style.removeProperty(name);
    this.layoutMinimized();
  }

  all(): ManagedPanel[] {
    return [...this.stack];
  }

  get(id: string): ManagedPanel | undefined {
    return this.stack.find((panel) => panel.id === id);
  }

  getActive(): ManagedPanel | null {
    return this.active;
  }

  countIn(container: HTMLElement): number {
    return this.stack.filter((panel) => panel.container === container).length;
  }

  private restack(): void {
    this.stack.forEach((panel, index) => {
      panel.element.style.zIndex = String(this.baseZIndex + index);
    });
  }

  private setActive(panel: ManagedPanel | null): void {
    if (this.active === panel) return;
    this.active?.setActive(false);
    this.active = panel;
    panel?.setActive(true);
  }

  private activateTop(): void {
    const top = [...this.stack].reverse().find((panel) => panel.state !== 'minimized') ?? null;
    this.setActive(top);
  }

  private watchView(view: Window | null): void {
    if (!view || this.watchedViews.has(view)) return;
    this.watchedViews.add(view);
    view.addEventListener('resize', () => this.layoutMinimized());
  }

  private layoutMinimized(): void {
    const groups = new Map<HTMLElement, ManagedPanel[]>();
    for (const panel of this.minimized) {
      const group = groups.get(panel.container);
      if (group) group.push(panel);
      else groups.set(panel.container, [panel]);
    }
    for (const panels of groups.values()) {
      const first = panels[0]!.element;
      const item = {
        width: readPixels(first, '--pd-minimized-width', 220),
        minWidth: readPixels(first, '--pd-minimized-min-width', 150),
        gap: readPixels(first, '--pd-gap', 8),
        height: first.offsetHeight || readPixels(first, '--pd-header-height', 38) + 2
      };
      const slots = shelfLayout(panels.length, panels[0]!.getBounds(), item);
      panels.forEach((panel, index) => {
        const slot = slots[index]!;
        panel.element.style.setProperty('--pd-minimized-left', `${slot.left}px`);
        panel.element.style.setProperty('--pd-minimized-bottom', `${slot.bottom}px`);
        panel.element.style.setProperty('--pd-minimized-size', `${slot.width}px`);
      });
    }
  }
}

const SHELF_PROPERTIES = ['--pd-minimized-left', '--pd-minimized-bottom', '--pd-minimized-size'];

function readPixels(element: HTMLElement, name: string, fallback: number): number {
  const view = element.ownerDocument.defaultView;
  const value = Number.parseFloat(view?.getComputedStyle(element).getPropertyValue(name) ?? '');
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

let instance: PanelManager | undefined;

export function getManager(): PanelManager {
  instance ??= new PanelManager();
  return instance;
}

export type { PanelManager };

export function getPanels(): Panel[] {
  return getManager().all();
}

export function getPanel(id: string): Panel | undefined {
  return getManager().get(id);
}

export function getActivePanel(): Panel | null {
  return getManager().getActive();
}

export async function closeAll(): Promise<number> {
  const results = await Promise.all(getManager().all().reverse().map((panel) => panel.close()));
  return results.filter(Boolean).length;
}

export function setBaseZIndex(value: number): void {
  const manager = getManager();
  manager.baseZIndex = value;
  manager.all().forEach((panel, index) => {
    panel.element.style.zIndex = String(value + index);
  });
}
