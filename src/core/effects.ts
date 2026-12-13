import type { EffectContext, PanelEffect, PanelEffects } from './types';

export interface FadeScaleOptions {
  duration?: number;
  scale?: number;
  easing?: string;
}

export function fadeScale(options: FadeScaleOptions = {}): PanelEffect {
  const { duration = 160, scale = 0.96, easing = 'cubic-bezier(.2,.8,.2,1)' } = options;
  return (element, { phase, reducedMotion }) => {
    if (reducedMotion || typeof element.animate !== 'function') return;
    const hidden = { opacity: 0, transform: `scale(${scale})` };
    const shown = { opacity: 1, transform: 'none' };
    const keyframes = phase === 'open' || phase === 'restore' ? [hidden, shown] : [shown, hidden];
    return element.animate(keyframes, { duration, easing }).finished.then(
      () => undefined,
      () => undefined
    );
  };
}

export const DEFAULT_EFFECTS: PanelEffects = {
  open: fadeScale(),
  close: fadeScale({ duration: 120 })
};

export function prefersReducedMotion(view: Window | null): boolean {
  return Boolean(view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

export async function runEffect(effect: PanelEffect | null | undefined, element: HTMLElement, context: EffectContext): Promise<void> {
  if (!effect) return;
  try {
    await effect(element, context);
  } catch (error) {
    console.error('[pane-drift] effect failed', error);
  }
}
