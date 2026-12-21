// The Patch upload counts every source byte. Keep combat data and CPU pose scripts intact, but leave
// the player's descriptions, trophy cards and GPU shader strings in the browser.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseSync, Visitor } from 'rolldown/utils';
import type { Plugin } from 'vite';
import { PROTOCOL } from '../../src/net/protocol.ts';

// Resolve by source path after the native worker's swaps, independent of relative import spelling.
const swaps = new Map<string, string>();
function replaceWith(file: string, modules: string[]) {
  for (const name of modules) {
    const path = resolve(import.meta.dirname, '../../src', name + '.ts');
    swaps.set(path.replaceAll('\\', '/'), resolve(import.meta.dirname, file));
  }
}
replaceWith('crowd.ts', [
  'engine/crowd', 'entities/models/pose/crowd', 'entities/models/swarmBank', 'entities/swarmCoreBridge', 'entities/swarmWasm',
]);
replaceWith('display.ts', [
  'core/seeThrough', 'core/sight', 'ui/damageMeter', 'ui/overlay/bars', 'ui/overlay/glyphs', 'ui/overlay/layer',
]);

// The library exposes every tree through one lookup table. Keep the entries used by either arena.
// If an arena starts choosing a preset dynamically, keep the complete table until we know its choices.
function arenaPresets(code: string): string {
  const used = new Set<string>();
  let dynamic = false;
  for (const arena of ['crypt', 'forest']) {
    const path = resolve(import.meta.dirname, '../../src/world', arena + '.ts');
    new Visitor({
      Property({ key, value, computed }) {
        const name = key.type === 'Literal' ? key.value : !computed && key.type === 'Identifier' ? key.name : null;
        if (name !== 'preset') return;
        if (value.type === 'Literal' && typeof value.value === 'string') used.add(value.value);
        else dynamic = true;
      },
    }).visit(parseSync(path, readFileSync(path, 'utf8')).program);
  }
  if (dynamic || !used.size) return code;
  let result = code;
  new Visitor({
    VariableDeclarator({ id, init }) {
      if (id.type !== 'Identifier' || id.name !== 'TreePreset' || init?.type !== 'ObjectExpression') return;
      const kept = init.properties.filter(p => p.type === 'Property' && p.key.type === 'Literal' && used.has(String(p.key.value)));
      if (kept.length !== used.size) return;
      const entries = kept.map(p => code.slice(p.start, p.end));
      result = code.slice(0, init.start) + '{' + entries.join(',') + '}' + code.slice(init.end);
    },
  }).visit(parseSync('presets.js', code).program);
  return result;
}

export function omitPresentation(): Plugin {
  return {
    name: 'patch-presentation',
    enforce: 'pre',
    transform(code, id) {
      const source = id.replaceAll('\\', '/');
      const swap = swaps.get(source);
      if (swap) return `export * from ${JSON.stringify(swap)};`;
      if (source.endsWith('/@dgreenheck/ez-tree/src/lib/presets/index.js')) return arenaPresets(code);
      // Compute the shared version once at build time. Rooms don't need the list of protocol changes.
      if (source.endsWith('/src/net/protocol.ts')) return `export const PROTOCOL = ${PROTOCOL};`;
      const fields = source.includes('/src/data/foes/') ? ['note', 'trophy']
        : source.includes('/src/data/classes/') ? ['desc', 'tagline', 'hall']
        : source.endsWith('/src/data/insights.ts') ? ['facts']
        : source.endsWith('/src/data/challenges.ts') ? ['how']
        : source.includes('/src/engine/looks/') ? ['hooks']
        : source.includes('/src/entities/') && code.includes('about:') ? ['about'] : [];
      const effects = /\/src\/(fx|combat)\//.test(source) && code.includes('engine/effects');
      const tree = source.endsWith('/@dgreenheck/ez-tree/src/lib/tree.js');
      if (!fields.length && !effects && !tree) return;
      const cuts: [number, number][] = [];
      new Visitor({
        // The headless effects module ignores shader source. Trees never compile their wind shader.
        TemplateLiteral(node) {
          if (effects && code.slice(0, node.start).trimEnd().endsWith('/* wgsl */')) cuts.push([node.start, node.end]);
        },
        AssignmentExpression(node) {
          const left = node.left;
          if (tree && left.type === 'MemberExpression' && !left.computed && left.property.name === 'onBeforeCompile') {
            cuts.push([node.right.start, node.right.end]);
          }
        },
        Property(node) {
          if (node.key.type === 'Identifier' && fields.includes(node.key.name) && node.value && !node.shorthand) {
            cuts.push([node.value.start, node.value.end]);
          }
        },
      }).visit(parseSync(id, code).program);
      for (const [start, end] of cuts.reverse()) code = code.slice(0, start) + "''" + code.slice(end);
      return code;
    },
  };
}
