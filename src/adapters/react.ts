import { useEffect, useRef, useState, type ReactNode, type ReactPortal } from 'react';
import { createPortal } from 'react-dom';
import { createPanel } from '../core/panel';
import type { Panel, PanelOptions, PanelState } from '../core/types';

export interface PaneDriftProps {
  open?: boolean;
  title?: string;
  options?: Omit<PanelOptions, 'title' | 'content'>;
  onClose?: () => void;
  onStateChange?: (state: PanelState) => void;
  panelRef?: (panel: Panel | null) => void;
  children?: ReactNode;
}

export function PaneDrift(props: PaneDriftProps): ReactPortal | null {
  const { open = true, title, children } = props;
  const [panel, setPanel] = useState<Panel | null>(null);
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    if (!open) return;
    const { options, title: initialTitle } = latest.current;
    const created = createPanel({ ...options, title: initialTitle });
    let closedByPanel = false;
    const offState = created.on('statechange', ({ state }) => {
      if (state !== 'closed') latest.current.onStateChange?.(state);
    });
    const offClose = created.on('close', () => {
      closedByPanel = true;
      setPanel(null);
      latest.current.panelRef?.(null);
      latest.current.onClose?.();
    });
    setPanel(created);
    latest.current.panelRef?.(created);
    return () => {
      offState();
      offClose();
      if (closedByPanel) return;
      created.destroy();
      setPanel(null);
      latest.current.panelRef?.(null);
    };
  }, [open]);

  useEffect(() => {
    panel?.setTitle(title ?? '');
  }, [panel, title]);

  return panel ? createPortal(children, panel.body) : null;
}
