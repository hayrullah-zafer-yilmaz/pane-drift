import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const source = (path: string) => fileURLToPath(new URL(`../src/${path}`, import.meta.url));

export default defineConfig({
  base: './',
  resolve: {
    alias: [
      { find: /^pane-drift\/(element|react|vue)$/, replacement: source('$1.ts') },
      { find: /^pane-drift$/, replacement: source('index.ts') }
    ]
  }
});
