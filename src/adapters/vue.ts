import { Teleport, defineComponent, type Component, h, onBeforeUnmount, onMounted, shallowRef, watch, type PropType } from 'vue';
import { createPanel } from '../core/panel';
import type { Panel, PanelOptions, PanelState } from '../core/types';

export interface PaneDriftProps {
  open?: boolean;
  title?: string;
  options?: Omit<PanelOptions, 'title' | 'content'>;
}

export const PaneDrift = defineComponent({
  name: 'PaneDrift',
  props: {
    open: { type: Boolean, default: true },
    title: { type: String, default: '' },
    options: { type: Object as PropType<Omit<PanelOptions, 'title' | 'content'>>, default: () => ({}) }
  },
  emits: {
    'update:open': (_value: boolean) => true,
    close: () => true,
    statechange: (_state: PanelState) => true,
    ready: (_panel: Panel) => true
  },
  setup(props, { slots, emit, expose }) {
    const panel = shallowRef<Panel | null>(null);

    const openPanel = () => {
      if (panel.value) return;
      const created = createPanel({ ...props.options, title: props.title });
      created.on('statechange', ({ state }) => {
        if (state !== 'closed') emit('statechange', state);
      });
      created.on('close', () => {
        if (panel.value !== created) return;
        panel.value = null;
        emit('update:open', false);
        emit('close');
      });
      panel.value = created;
      emit('ready', created);
    };

    const closePanel = () => {
      const current = panel.value;
      if (!current) return;
      panel.value = null;
      current.destroy();
    };

    onMounted(() => {
      if (props.open) openPanel();
    });
    onBeforeUnmount(closePanel);
    watch(
      () => props.open,
      (open) => (open ? openPanel() : closePanel())
    );
    watch(
      () => props.title,
      (title) => panel.value?.setTitle(title)
    );

    expose({ panel });

    return () => (panel.value ? h(Teleport as unknown as Component, { to: panel.value.body }, slots.default?.()) : null);
  }
});
