export const PANEL_STATES = ['normal', 'collapsed', 'minimized', 'maximized', 'closed'] as const;
export type PanelState = (typeof PANEL_STATES)[number];

export const PANEL_CONTROLS = ['collapse', 'minimize', 'maximize', 'close'] as const;
export type PanelControl = (typeof PANEL_CONTROLS)[number];

export const PANEL_PLACEMENTS = [
  'center',
  'top',
  'bottom',
  'left',
  'right',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right'
] as const;
export type PanelPlacement = (typeof PANEL_PLACEMENTS)[number];

export const RESIZE_EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'] as const;
export type ResizeEdge = (typeof RESIZE_EDGES)[number];

export interface PanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PanelSize {
  width: number;
  height: number;
}

export type PanelContent = string | Node | { html: string } | null | undefined;

export interface DragOptions {
  handle?: 'header' | 'panel' | string;
  containment?: boolean;
  grid?: number;
  edgeSnap?: number;
}

export interface ResizeLimits {
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
}

export interface ResizeOptions extends ResizeLimits {
  edges?: ResizeEdge[];
}

export type EffectPhase = 'open' | 'close' | 'minimize' | 'restore';

export interface EffectContext {
  phase: EffectPhase;
  panel: Panel;
  reducedMotion: boolean;
}

export type PanelEffect = (element: HTMLElement, context: EffectContext) => void | Promise<void>;

export interface PanelEffects {
  open?: PanelEffect | null;
  close?: PanelEffect | null;
  minimize?: PanelEffect | null;
  restore?: PanelEffect | null;
}

export interface ControlLabels {
  collapse: string;
  expand: string;
  minimize: string;
  maximize: string;
  restore: string;
  close: string;
}

export interface PanelOptions {
  id?: string;
  title?: string;
  content?: PanelContent;
  container?: HTMLElement;
  position?: PanelPlacement | { x: number; y: number };
  margin?: number;
  width?: number;
  height?: number | 'auto';
  draggable?: boolean | DragOptions;
  resizable?: boolean | ResizeOptions;
  controls?: PanelControl[];
  labels?: Partial<ControlLabels>;
  theme?: 'auto' | 'light' | 'dark';
  className?: string;
  effects?: PanelEffects | false;
  closeOnEscape?: boolean;
  keyboard?: boolean;
  focus?: boolean;
  beforeClose?: (panel: Panel) => boolean | void | Promise<boolean | void>;
  nonce?: string;
}

export interface PanelEventMap {
  statechange: { state: PanelState; previous: PanelState };
  front: undefined;
  dragstart: PanelRect;
  drag: PanelRect;
  dragend: PanelRect;
  resizestart: PanelRect;
  resize: PanelRect;
  resizeend: PanelRect;
  close: undefined;
}

export type PanelEventHandler<K extends keyof PanelEventMap> = (detail: PanelEventMap[K], panel: Panel) => void;

export interface Panel {
  readonly id: string;
  readonly element: HTMLElement;
  readonly header: HTMLElement;
  readonly body: HTMLElement;
  readonly container: HTMLElement;
  readonly state: PanelState;
  readonly opened: Promise<void>;

  setTitle(title: string): void;
  setContent(content: PanelContent): void;
  getRect(): PanelRect;
  move(x: number, y: number): void;
  resize(width: number, height: number | 'auto'): void;
  front(): void;

  collapse(): Promise<void>;
  minimize(): Promise<void>;
  maximize(): Promise<void>;
  normalize(): Promise<void>;
  restore(): Promise<void>;
  toggleMaximize(): Promise<void>;
  toggleCollapse(): Promise<void>;

  close(): Promise<boolean>;
  destroy(): void;

  on<K extends keyof PanelEventMap>(type: K, handler: PanelEventHandler<K>): () => void;
  off<K extends keyof PanelEventMap>(type: K, handler: PanelEventHandler<K>): void;
}
