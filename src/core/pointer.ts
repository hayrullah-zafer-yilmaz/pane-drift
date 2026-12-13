export interface PointerDragHandlers {
  start(event: PointerEvent): boolean | void;
  move(dx: number, dy: number, event: PointerEvent): void;
  end(event: PointerEvent): void;
}

export function onPointerDrag(target: HTMLElement, handlers: PointerDragHandlers): () => void {
  const doc = target.ownerDocument;
  let stopActive: (() => void) | null = null;

  const down = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || stopActive) return;
    if (handlers.start(event) === false) return;
    event.preventDefault();
    const { clientX: startX, clientY: startY, pointerId } = event;
    try {
      target.setPointerCapture?.(pointerId);
    } catch {
    }
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      handlers.move(moveEvent.clientX - startX, moveEvent.clientY - startY, moveEvent);
    };
    const up = (upEvent: PointerEvent) => {
      if (upEvent.pointerId !== pointerId) return;
      stop();
      handlers.end(upEvent);
    };
    const stop = () => {
      doc.removeEventListener('pointermove', move);
      doc.removeEventListener('pointerup', up);
      doc.removeEventListener('pointercancel', up);
      try {
        target.releasePointerCapture?.(pointerId);
      } catch {
      }
      stopActive = null;
    };
    stopActive = stop;
    doc.addEventListener('pointermove', move);
    doc.addEventListener('pointerup', up);
    doc.addEventListener('pointercancel', up);
  };

  target.addEventListener('pointerdown', down);
  return () => {
    target.removeEventListener('pointerdown', down);
    stopActive?.();
  };
}
