// The page and the fight worker grow the same Thornwood. Use ez-tree's source, the game's own materials
// and Bulwark's scene API. The package's published bundle inlines textures and expects Three.js.
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const slash = (path: string) => path.replaceAll('\\', '/');
const tree = slash(local('../node_modules/@dgreenheck/ez-tree/src/lib/'));
export const treeAliases = { 'ez-tree': tree + 'index.js' };

export function bulwarkTrees(): Plugin {
  return {
    name: 'bulwark-trees',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !slash(importer).toLowerCase().startsWith(tree.toLowerCase())) return null;
      if (source === './textures') return local('../src/world/ezTreeTextures.ts');
      if (source === 'three') return local('../src/world/ezTreeThree.ts');
      return null;
    },
    // Catch both a bundled transitive import and an external dependency left for Node at runtime.
    generateBundle() {
      for (const id of this.getModuleIds()) {
        if (/(?:^|\/node_modules\/)three(?:\/|$)/.test(slash(id))) this.error(`Unexpected Three.js dependency: ${id}`);
      }
    },
  };
}
