import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const pathOf = (file) => fileURLToPath(new URL(file, dist));
const read = (file) => readFile(pathOf(file), 'utf8');
const require = createRequire(import.meta.url);

const ENTRIES = ['index', 'element', 'react', 'vue'];
const FORMATS = [
  { name: 'ESM', extension: 'js', load: (file) => import(new URL(file, dist).href) },
  { name: 'CJS', extension: 'cjs', load: async (file) => require(pathOf(file)) }
];

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
assert.equal(manifest.dependencies, undefined, 'the package must have no runtime dependencies');

for (const { name, extension, load } of FORMATS) {
  const modules = {};

  for (const entry of ENTRIES) {
    const file = `${entry}.${extension}`;
    modules[entry] = await load(file);
    assert.ok(
      !(await read(file)).includes('class PanelManager'),
      `${name} ${entry}: bundles its own copy of the core, so panels would not share one stack`
    );
  }

  for (const entry of ['react', 'vue']) {
    assert.equal(modules[entry].getPanels, modules.index.getPanels, `${name} ${entry}: does not share the core with the main entry`);
  }

  for (const api of ['createPanel', 'getPanels', 'getPanel', 'getActivePanel', 'closeAll', 'setBaseZIndex', 'fadeScale']) {
    assert.equal(typeof modules.index[api], 'function', `${name} index: no ${api}`);
  }
  assert.equal(typeof modules.element.definePaneDriftElement, 'function', `${name} element: no export`);
  assert.ok(modules.vue.PaneDrift, `${name} vue: no component`);
  assert.equal(typeof modules.react.PaneDrift, 'function', `${name} react: no component`);
  assert.ok((await read(`react.${extension}`)).startsWith("'use client';"), `${name} react: no 'use client'`);
}

const context = vm.createContext({});
vm.runInContext(await read('pane-drift.global.js'), context);
assert.equal(typeof context.PaneDrift?.createPanel, 'function', 'script tag: no window.PaneDrift');
assert.equal(typeof context.PaneDrift?.definePaneDriftElement, 'function', 'script tag: no PaneDrift.definePaneDriftElement');

console.log('Package OK: every entry loads in ESM and CommonJS, all share one core, and the script tag works.');
