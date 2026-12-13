import { afterEach } from 'vitest';
import { getPanels } from '../src/index';

afterEach(() => {
  for (const panel of getPanels()) panel.destroy();
  document.body.replaceChildren();
});
