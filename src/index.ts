export { createPanel, DEFAULT_LABELS } from './core/panel';
export { closeAll, getActivePanel, getPanel, getPanels, setBaseZIndex } from './core/manager';
export { fadeScale, type FadeScaleOptions } from './core/effects';
export { containRect, placeRect, resizeRect, shelfLayout, snapToEdges, snapToGrid, type ShelfItem, type ShelfSlot } from './core/geometry';
export {
  PANEL_CONTROLS,
  PANEL_PLACEMENTS,
  PANEL_STATES,
  RESIZE_EDGES,
  type ControlLabels,
  type DragOptions,
  type EffectContext,
  type EffectPhase,
  type Panel,
  type PanelContent,
  type PanelControl,
  type PanelEffect,
  type PanelEffects,
  type PanelEventHandler,
  type PanelEventMap,
  type PanelOptions,
  type PanelPlacement,
  type PanelRect,
  type PanelSize,
  type PanelState,
  type ResizeEdge,
  type ResizeLimits,
  type ResizeOptions
} from './core/types';
