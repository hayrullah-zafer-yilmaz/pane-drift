import { DEFAULT_EFFECTS, prefersReducedMotion, runEffect } from './effects';
import { DEFAULT_LIMITS, containRect, placeRect, resizeRect, snapToEdges, snapToGrid } from './geometry';
import { getManager, type ManagedPanel } from './manager';
import { onPointerDrag } from './pointer';
import { ensureStyles } from './styles';
import {
  RESIZE_EDGES,
  type ControlLabels,
  type DragOptions,
  type EffectPhase,
  type Panel,
  type PanelContent,
  type PanelControl,
  type PanelEffects,
  type PanelEventHandler,
  type PanelEventMap,
  type PanelOptions,
  type PanelRect,
  type PanelSize,
  type PanelState,
  type ResizeEdge,
  type ResizeLimits
} from './types';

export const DEFAULT_LABELS: ControlLabels = {
  collapse: 'Collapse',
  expand: 'Expand',
  minimize: 'Minimize',
  maximize: 'Maximize',
  restore: 'Restore',
  close: 'Close'
};

const DEFAULT_CONTROLS: PanelControl[] = ['minimize', 'maximize', 'close'];
const CASCADE_STEP = 24;
const CASCADE_SLOTS = 8;
const KEY_STEP = 10;
const NO_DRAG = 'input, textarea, select, button, a[href], [contenteditable=""], [contenteditable="true"], [data-pd-no-drag]';

const ICONS: Record<PanelControl, { main: string[]; alt?: string[] }> = {
  collapse: { main: ['M4 6l4 4 4-4'] },
  minimize: { main: ['M3.5 12.5h9'], alt: ['M3.5 5.5h9v7h-9z', 'M3.5 8h9'] },
  maximize: { main: ['M3.5 3.5h9v9h-9z'], alt: ['M5.5 5.5v-2h7v7h-2', 'M3.5 5.5h7v7h-7z'] },
  close: { main: ['M4 4l8 8', 'M12 4l-8 8'] }
};

type DragSettings = Required<Omit<DragOptions, 'handle'>> & { handle: string };
type ResizeSettings = Required<ResizeLimits> & { edges: ResizeEdge[] };

export function createPanel(options: PanelOptions = {}): Panel {
  if (!options.container && typeof document === 'undefined') {
    throw new Error('[pane-drift] createPanel needs a DOM. Call it in the browser, not during server rendering.');
  }
  return new PanelImpl(options);
}

class PanelImpl implements ManagedPanel {
  readonly id: string;
  readonly element: HTMLElement;
  readonly header: HTMLElement;
  readonly body: HTMLElement;
  readonly container: HTMLElement;
  readonly opened: Promise<void>;

  private readonly titleElement: HTMLElement;
  private readonly buttons = new Map<PanelControl, HTMLButtonElement>();
  private readonly fixed: boolean;
  private readonly drag: DragSettings | null;
  private readonly resizing: ResizeSettings | null;
  private readonly effects: PanelEffects;
  private readonly labels: ControlLabels;
  private readonly listeners = new Map<keyof PanelEventMap, Set<PanelEventHandler<never>>>();
  private teardown: Array<() => void> = [];
  private currentState: PanelState = 'normal';
  private stateBeforeMinimize: PanelState = 'normal';
  private rect: PanelRect;
  private autoHeight: boolean;
  private closing: Promise<boolean> | null = null;
  private minimizing: Promise<void> | null = null;

  constructor(private readonly options: PanelOptions) {
    const manager = getManager();
    this.container = options.container ?? document.body;
    const doc = this.container.ownerDocument;
    ensureStyles(doc, options.nonce);

    this.id = options.id ?? manager.nextId();
    this.fixed = this.container === doc.body;
    this.labels = { ...DEFAULT_LABELS, ...options.labels };
    this.effects = options.effects === false ? {} : { ...DEFAULT_EFFECTS, ...options.effects };
    this.drag = resolveDrag(options.draggable);
    this.resizing = resolveResize(options.resizable);
    this.autoHeight = options.height === undefined || options.height === 'auto';
    this.rect = { x: 0, y: 0, width: options.width ?? 420, height: typeof options.height === 'number' ? options.height : 0 };

    this.element = doc.createElement('div');
    this.element.className = ['pd-panel', this.fixed ? '' : 'pd-contained', this.drag ? 'pd-draggable' : '', options.className ?? '']
      .filter(Boolean)
      .join(' ');
    this.element.id = this.id;
    this.element.tabIndex = -1;
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-labelledby', `${this.id}-title`);
    this.element.dataset.pdState = 'normal';
    if (options.theme && options.theme !== 'auto') this.element.dataset.pdTheme = options.theme;

    this.header = doc.createElement('div');
    this.header.className = 'pd-header';
    this.titleElement = doc.createElement('span');
    this.titleElement.className = 'pd-title';
    this.titleElement.id = `${this.id}-title`;
    this.titleElement.textContent = options.title ?? '';
    this.header.append(this.titleElement, this.createControls(doc, options.controls ?? DEFAULT_CONTROLS));

    this.body = doc.createElement('div');
    this.body.className = 'pd-body';
    this.setContent(options.content);

    this.element.append(this.header, this.body);
    if (this.drag) this.setupDrag(this.drag);
    if (this.resizing) this.setupResize(doc, this.resizing);
    this.setupKeyboard();
    this.setupFocus();
    this.setupViewport();
    this.updateLabels();

    const cascade = manager.countIn(this.container);
    this.container.append(this.element);
    this.applyRect();
    this.placeInitially(cascade);

    manager.add(this);
    manager.front(this);
    if (options.focus !== false) this.element.focus({ preventScroll: true });
    this.opened = runEffect(this.effects.open, this.element, this.context('open'));
  }

  get state(): PanelState {
    return this.currentState;
  }

  setTitle(title: string): void {
    this.titleElement.textContent = title;
  }

  setContent(content: PanelContent): void {
    this.body.replaceChildren();
    if (content == null) return;
    if (typeof content === 'string') this.body.textContent = content;
    else if (isNode(content)) this.body.append(content);
    else this.body.innerHTML = content.html;
  }

  getRect(): PanelRect {
    return { ...this.rect, height: this.autoHeight ? this.element.offsetHeight : this.rect.height };
  }

  move(x: number, y: number): void {
    this.rect.x = x;
    this.rect.y = y;
    this.applyRect();
  }

  resize(width: number, height: number | 'auto'): void {
    this.rect.width = width;
    this.autoHeight = height === 'auto';
    if (height !== 'auto') this.rect.height = height;
    this.applyRect();
  }

  front(): void {
    if (this.currentState !== 'closed') getManager().front(this);
  }

  async collapse(): Promise<void> {
    if (this.currentState === 'normal' || this.currentState === 'maximized') this.setState('collapsed');
  }

  async toggleCollapse(): Promise<void> {
    if (this.currentState === 'collapsed') return this.normalize();
    return this.collapse();
  }

  async maximize(): Promise<void> {
    if (this.currentState === 'closed' || this.currentState === 'maximized') return;
    const fromMinimized = this.currentState === 'minimized';
    this.setState('maximized');
    this.front();
    if (fromMinimized) await runEffect(this.effects.restore, this.element, this.context('restore'));
  }

  async toggleMaximize(): Promise<void> {
    if (this.currentState === 'maximized') return this.normalize();
    return this.maximize();
  }

  async normalize(): Promise<void> {
    if (this.currentState === 'closed' || this.currentState === 'normal') return;
    const fromMinimized = this.currentState === 'minimized';
    this.setState('normal');
    if (fromMinimized) {
      this.front();
      await runEffect(this.effects.restore, this.element, this.context('restore'));
    }
  }

  minimize(): Promise<void> {
    if (this.currentState === 'closed' || this.currentState === 'minimized') return Promise.resolve();
    this.minimizing ??= (async () => {
      this.stateBeforeMinimize = this.currentState;
      await runEffect(this.effects.minimize, this.element, this.context('minimize'));
      if (this.currentState !== 'closed') this.setState('minimized');
    })().finally(() => {
      this.minimizing = null;
    });
    return this.minimizing;
  }

  async restore(): Promise<void> {
    if (this.currentState === 'minimized') {
      this.setState(this.stateBeforeMinimize);
      this.front();
      await runEffect(this.effects.restore, this.element, this.context('restore'));
    } else {
      await this.normalize();
    }
  }

  close(): Promise<boolean> {
    if (this.currentState === 'closed') return Promise.resolve(true);
    this.closing ??= this.runClose().finally(() => {
      this.closing = null;
    });
    return this.closing;
  }

  destroy(): void {
    if (this.currentState !== 'closed') this.finish();
  }

  on<K extends keyof PanelEventMap>(type: K, handler: PanelEventHandler<K>): () => void {
    let handlers = this.listeners.get(type);
    if (!handlers) this.listeners.set(type, (handlers = new Set()));
    handlers.add(handler as PanelEventHandler<never>);
    return () => this.off(type, handler);
  }

  off<K extends keyof PanelEventMap>(type: K, handler: PanelEventHandler<K>): void {
    this.listeners.get(type)?.delete(handler as PanelEventHandler<never>);
  }

  setActive(active: boolean): void {
    this.element.classList.toggle('pd-active', active);
  }

  notifyFront(): void {
    this.emit('front', undefined);
  }

  private async runClose(): Promise<boolean> {
    if (this.options.beforeClose) {
      try {
        if ((await this.options.beforeClose(this)) === false) return false;
      } catch (error) {
        console.error('[pane-drift] beforeClose failed, the panel stays open', error);
        return false;
      }
    }
    if (this.currentState === 'closed') return true;
    await runEffect(this.effects.close, this.element, this.context('close'));
    this.destroy();
    return true;
  }

  private finish(): void {
    const previous = this.currentState;
    this.teardown.forEach((stop) => stop());
    this.teardown = [];
    this.currentState = 'closed';
    this.element.dataset.pdState = 'closed';
    this.element.remove();
    getManager().remove(this);
    this.emit('statechange', { state: 'closed', previous });
    this.emit('close', undefined);
    this.listeners.clear();
  }

  private setState(next: PanelState): void {
    const previous = this.currentState;
    if (previous === next) return;
    this.currentState = next;
    this.element.dataset.pdState = next;
    const manager = getManager();
    if (previous === 'minimized') manager.unmarkMinimized(this);
    if (next === 'minimized') manager.markMinimized(this);
    this.updateLabels();
    this.emit('statechange', { state: next, previous });
  }

  private emit<K extends keyof PanelEventMap>(type: K, detail: PanelEventMap[K]): void {
    for (const handler of [...(this.listeners.get(type) ?? [])]) {
      try {
        (handler as PanelEventHandler<K>)(detail, this);
      } catch (error) {
        console.error(`[pane-drift] ${type} handler failed`, error);
      }
    }
  }

  private context(phase: EffectPhase) {
    return { phase, panel: this as Panel, reducedMotion: prefersReducedMotion(this.container.ownerDocument.defaultView) };
  }

  getBounds(): PanelSize {
    return this.bounds();
  }

  private bounds(): PanelSize {
    if (this.fixed) {
      const view = this.container.ownerDocument.defaultView;
      return { width: view?.innerWidth ?? 0, height: view?.innerHeight ?? 0 };
    }
    return { width: this.container.clientWidth, height: this.container.clientHeight };
  }

  private applyRect(): void {
    const { style } = this.element;
    style.left = `${this.rect.x}px`;
    style.top = `${this.rect.y}px`;
    style.width = `${this.rect.width}px`;
    style.height = this.autoHeight ? '' : `${this.rect.height}px`;
  }

  private fitInto(bounds: PanelSize, margin: number): void {
    if (bounds.width <= 0 || bounds.height <= 0) return;
    const maxWidth = Math.max(bounds.width - 2 * margin, Math.min(bounds.width, 120));
    const maxHeight = Math.max(bounds.height - 2 * margin, Math.min(bounds.height, 80));
    this.rect.width = Math.min(this.rect.width, maxWidth);
    if (!this.autoHeight) this.rect.height = Math.min(this.rect.height, maxHeight);
    else if (this.element.offsetHeight > maxHeight) {
      this.autoHeight = false;
      this.rect.height = maxHeight;
    }
    this.applyRect();
  }

  private keepInView(): void {
    if (!this.canMove()) return;
    const bounds = this.bounds();
    if (bounds.width <= 0 || bounds.height <= 0) return;
    this.fitInto(bounds, 0);
    const next = containRect(this.getRect(), bounds);
    this.move(next.x, next.y);
  }

  private setupViewport(): void {
    const view = this.container.ownerDocument.defaultView;
    if (!this.fixed || !view) return;
    const onResize = () => this.keepInView();
    view.addEventListener('resize', onResize);
    this.teardown.push(() => view.removeEventListener('resize', onResize));
  }

  private placeInitially(cascade: number): void {
    const { position, margin = 16 } = this.options;
    const bounds = this.bounds();
    this.fitInto(bounds, margin);
    const size = { width: this.rect.width, height: this.getRect().height };
    let point: { x: number; y: number };
    if (typeof position === 'object') {
      point = position;
    } else if (position) {
      point = placeRect(position, size, bounds, margin);
    } else {
      const center = placeRect('center', size, bounds, margin);
      const offset = (cascade % CASCADE_SLOTS) * CASCADE_STEP;
      point = containRect({ ...size, x: center.x + offset, y: center.y + offset }, bounds);
    }
    this.move(point.x, point.y);
  }

  private createControls(doc: Document, controls: PanelControl[]): HTMLElement {
    const group = doc.createElement('div');
    group.className = 'pd-controls';
    for (const control of controls) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'pd-btn';
      button.dataset.pdControl = control;
      const icon = ICONS[control];
      button.append(createIcon(doc, icon.main, 'pd-main'));
      if (icon.alt) button.append(createIcon(doc, icon.alt, 'pd-alt'));
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        void this.runControl(control);
      });
      this.buttons.set(control, button);
      group.append(button);
    }
    return group;
  }

  private runControl(control: PanelControl): Promise<unknown> {
    if (control === 'collapse') return this.toggleCollapse();
    if (control === 'minimize') return this.currentState === 'minimized' ? this.restore() : this.minimize();
    if (control === 'maximize') return this.toggleMaximize();
    return this.close();
  }

  private updateLabels(): void {
    const state = this.currentState;
    const labels: Record<PanelControl, string> = {
      collapse: state === 'collapsed' ? this.labels.expand : this.labels.collapse,
      minimize: state === 'minimized' ? this.labels.restore : this.labels.minimize,
      maximize: state === 'maximized' ? this.labels.restore : this.labels.maximize,
      close: this.labels.close
    };
    for (const [control, button] of this.buttons) {
      button.setAttribute('aria-label', labels[control]);
      button.title = labels[control];
    }
  }

  private canMove(): boolean {
    return this.currentState === 'normal' || this.currentState === 'collapsed';
  }

  private setupDrag(drag: DragSettings): void {
    const target = drag.handle === 'header' ? this.header : this.element;
    let start: PanelRect = this.rect;
    const stop = onPointerDrag(target, {
      start: (event) => {
        if (!this.canMove()) return false;
        const origin = event.target instanceof Element ? event.target : null;
        if (!origin || origin.closest('.pd-btn, .pd-resize')) return false;
        if (drag.handle === 'panel' && origin.closest(NO_DRAG)) return false;
        if (drag.handle !== 'header' && drag.handle !== 'panel') {
          const match = origin.closest(drag.handle);
          if (!match || !this.element.contains(match)) return false;
        }
        start = this.getRect();
        this.element.classList.add('pd-dragging', 'pd-busy');
        this.emit('dragstart', start);
      },
      move: (dx, dy) => {
        this.dragTo({ ...start, x: snapToGrid(start.x + dx, drag.grid), y: snapToGrid(start.y + dy, drag.grid) }, drag);
      },
      end: () => {
        this.element.classList.remove('pd-dragging', 'pd-busy');
        this.emit('dragend', this.getRect());
      }
    });
    this.teardown.push(stop);

    const onDoubleClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('.pd-btn')) return;
      if (this.buttons.has('maximize') && this.currentState !== 'minimized') void this.toggleMaximize();
    };
    this.header.addEventListener('dblclick', onDoubleClick);
    this.teardown.push(() => this.header.removeEventListener('dblclick', onDoubleClick));
  }

  private dragTo(rect: PanelRect, drag: DragSettings): void {
    const bounds = this.bounds();
    let next = snapToEdges(rect, bounds, drag.edgeSnap);
    if (drag.containment) next = containRect(next, bounds);
    this.move(next.x, next.y);
    this.emit('drag', this.getRect());
  }

  private setupResize(doc: Document, resizing: ResizeSettings): void {
    for (const edge of resizing.edges) {
      const handle = doc.createElement('div');
      handle.className = 'pd-resize';
      handle.dataset.pdEdge = edge;
      handle.setAttribute('aria-hidden', 'true');
      this.element.append(handle);
      let start: PanelRect = this.rect;
      const stop = onPointerDrag(handle, {
        start: () => {
          if (this.currentState !== 'normal') return false;
          start = this.getRect();
          this.autoHeight = false;
          this.rect = start;
          this.element.classList.add('pd-busy');
          this.emit('resizestart', start);
        },
        move: (dx, dy) => {
          this.rect = resizeRect(start, edge, dx, dy, resizing);
          this.applyRect();
          this.emit('resize', this.getRect());
        },
        end: () => {
          this.element.classList.remove('pd-busy');
          this.emit('resizeend', this.getRect());
        }
      });
      this.teardown.push(stop);
    }
  }

  private setupKeyboard(): void {
    const keyboard = this.options.keyboard !== false;
    if (keyboard && (this.drag || this.resizing)) this.header.tabIndex = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && this.options.closeOnEscape) {
        event.stopPropagation();
        void this.close();
        return;
      }
      if (!keyboard || event.target !== this.header) return;
      if ((event.key === 'Enter' || event.key === ' ') && this.currentState === 'minimized') {
        event.preventDefault();
        void this.restore();
        return;
      }
      const direction = ARROWS[event.key];
      if (!direction || !this.canMove()) return;
      const step = event.altKey ? 1 : KEY_STEP;
      const [dx, dy] = [direction[0] * step, direction[1] * step];
      if (event.shiftKey) {
        if (!this.resizing || this.currentState !== 'normal') return;
        event.preventDefault();
        const start = this.getRect();
        this.autoHeight = false;
        this.rect = resizeRect(start, 'se', dx, dy, this.resizing);
        this.applyRect();
        this.emit('resize', this.getRect());
        this.emit('resizeend', this.getRect());
      } else if (this.drag) {
        event.preventDefault();
        const start = this.getRect();
        this.dragTo({ ...start, x: start.x + dx, y: start.y + dy }, { ...this.drag, edgeSnap: 0 });
        this.emit('dragend', this.getRect());
      }
    };
    this.element.addEventListener('keydown', onKeyDown);
    this.teardown.push(() => this.element.removeEventListener('keydown', onKeyDown));
  }

  private setupFocus(): void {
    const toFront = () => this.front();
    const onHeaderClick = (event: MouseEvent) => {
      if (this.currentState !== 'minimized') return;
      if (event.target instanceof Element && event.target.closest('.pd-btn')) return;
      void this.restore();
    };
    this.element.addEventListener('pointerdown', toFront, true);
    this.element.addEventListener('focusin', toFront);
    this.header.addEventListener('click', onHeaderClick);
    this.teardown.push(() => {
      this.element.removeEventListener('pointerdown', toFront, true);
      this.element.removeEventListener('focusin', toFront);
      this.header.removeEventListener('click', onHeaderClick);
    });
  }
}

const ARROWS: Record<string, [number, number] | undefined> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
};

function resolveDrag(option: PanelOptions['draggable']): DragSettings | null {
  if (option === false) return null;
  const settings = option === true || option === undefined ? {} : option;
  return { handle: 'header', containment: true, grid: 0, edgeSnap: 12, ...settings };
}

function resolveResize(option: PanelOptions['resizable']): ResizeSettings | null {
  if (option === false) return null;
  const settings = option === true || option === undefined ? {} : option;
  return { ...DEFAULT_LIMITS, edges: [...RESIZE_EDGES], ...settings };
}

function isNode(value: unknown): value is Node {
  return typeof Node !== 'undefined' && value instanceof Node;
}

function createIcon(doc: Document, paths: string[], className: string): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', className);
  for (const d of paths) {
    const path = doc.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
