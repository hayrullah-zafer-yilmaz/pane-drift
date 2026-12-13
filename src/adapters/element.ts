import { createPanel } from '../core/panel';
import { PANEL_CONTROLS, PANEL_PLACEMENTS, type Panel, type PanelControl, type PanelOptions, type PanelPlacement } from '../core/types';

export const PANE_DRIFT_CLOSE_EVENT = 'pane-drift-close';

export interface PaneDriftElement extends HTMLElement {
  readonly panel: Panel | null;
  close(): Promise<boolean>;
}

const OBSERVED = ['title', 'theme'];

export function definePaneDriftElement(tagName = 'pane-drift'): void {
  if (typeof customElements === 'undefined' || typeof HTMLElement === 'undefined') return;
  if (customElements.get(tagName)) return;

  class PaneDriftCustomElement extends HTMLElement implements PaneDriftElement {
    static observedAttributes = OBSERVED;
    private current: Panel | null = null;

    get panel(): Panel | null {
      return this.current;
    }

    connectedCallback(): void {
      this.style.display = 'none';
      if (this.current) return;
      const content = this.ownerDocument.createDocumentFragment();
      content.append(...this.childNodes);
      const panel = createPanel({ ...readOptions(this), content });
      this.current = panel;
      panel.on('close', () => {
        if (this.current !== panel) return;
        this.current = null;
        this.dispatchEvent(new CustomEvent(PANE_DRIFT_CLOSE_EVENT, { bubbles: true, composed: true }));
        if (this.hasAttribute('remove-on-close')) this.remove();
      });
    }

    disconnectedCallback(): void {
      queueMicrotask(() => {
        if (this.isConnected || !this.current) return;
        const panel = this.current;
        this.current = null;
        this.append(...panel.body.childNodes);
        panel.destroy();
      });
    }

    attributeChangedCallback(name: string, _previous: string | null, value: string | null): void {
      if (!this.current) return;
      if (name === 'title') this.current.setTitle(value ?? '');
      if (name === 'theme') {
        if (value === 'light' || value === 'dark') this.current.element.dataset.pdTheme = value;
        else delete this.current.element.dataset.pdTheme;
      }
    }

    close(): Promise<boolean> {
      return this.current ? this.current.close() : Promise.resolve(true);
    }
  }

  customElements.define(tagName, PaneDriftCustomElement);
}

function readOptions(element: HTMLElement): PanelOptions {
  const attr = (name: string) => element.getAttribute(name);
  const number = (name: string) => {
    const value = attr(name);
    return value === null || value.trim() === '' || Number.isNaN(Number(value)) ? undefined : Number(value);
  };
  const options: PanelOptions = { title: attr('title') ?? '' };

  const x = number('x');
  const y = number('y');
  const position = attr('position');
  if (x !== undefined && y !== undefined) options.position = { x, y };
  else if (position && (PANEL_PLACEMENTS as readonly string[]).includes(position)) options.position = position as PanelPlacement;

  const width = number('width');
  if (width !== undefined) options.width = width;
  const height = number('height');
  if (height !== undefined) options.height = height;

  const controls = attr('controls');
  if (controls !== null) {
    options.controls = controls
      .split(/[\s,]+/)
      .filter((control): control is PanelControl => (PANEL_CONTROLS as readonly string[]).includes(control));
  }

  const theme = attr('theme');
  if (theme === 'light' || theme === 'dark') options.theme = theme;
  if (element.hasAttribute('no-drag')) options.draggable = false;
  if (element.hasAttribute('no-resize')) options.resizable = false;
  if (element.hasAttribute('no-effects')) options.effects = false;
  if (element.hasAttribute('close-on-escape')) options.closeOnEscape = true;
  if (element.hasAttribute('no-focus')) options.focus = false;
  const className = attr('panel-class');
  if (className) options.className = className;
  return options;
}
