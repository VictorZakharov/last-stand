// After TypeScript, before tree shaking. Only calls whose value is unused can go. The bundler
// still evaluates arguments with side effects (in particular, rolls from the fight's stream).
import { dirname, resolve } from 'node:path';
import { parseSync, Visitor } from 'rolldown/utils';
import type { Plugin } from 'vite';
import { Names, type Node } from './scopes.ts';

const paths: [string, string[]][] = [
  ['core/audio', ['sfx.*']],
  // Rings, flashes and marks have no rolls or callbacks. Keep lightning, fire lines, cracks,
  // soundRing (onStep), crystalBurst (onShatter) and everything else that can affect a fight.
  ['fx/effects', ['glowRing', 'groundFlash', 'lavaPool', 'lightPillar', 'shockwave']],
  ['fx/lights', ['flash', 'flashFree', 'release']],
  ['fx/marks', ['frostMark', 'mark', 'scorchMark']],
  ['fx/particles', ['burst', 'col', 'debris', 'particles.glow.spawn', 'particles.smoke.spawn', 'smokePuff']],
];
const quiet = new Map(paths.map(([file, calls]) => [resolve(import.meta.dirname, '../../src', file), calls]));

/** Mark only imports of the listed modules. A local function can have the same name. */
export function quietCalls(code: string, id: string): string {
  if (!/\/(audio|effects|lights|marks|particles)(\.ts)?['"]/.test(code)) return code;
  const parsed = parseSync('module.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  const calls = new Set<string>();
  for (const node of parsed.program.body) {
    if (node.type !== 'ImportDeclaration' || !node.source.value.startsWith('.')) continue;
    const selectors = quiet.get(resolve(dirname(id), node.source.value.replace(/\.ts$/, '')));
    if (!selectors) continue;
    for (const item of node.specifiers) {
      if (item.type !== 'ImportSpecifier' || item.imported.type !== 'Identifier') continue;
      for (const path of selectors) {
        const [name, ...rest] = path.split('.');
        if (name === item.imported.name) calls.add([item.local.name, ...rest].join('.'));
      }
    }
  }
  if (!calls.size) return code;
  // Names resolves locals, leaving imports unbound.
  const locals = new Set<number>();
  for (const binding of new Names(parsed.program as unknown as Node).bindings) {
    for (const use of binding.uses) locals.add(use.node.start);
  }
  const at: number[] = [];
  new Visitor({
    CallExpression({ callee, start }) {
      if (start !== callee.start || locals.has(callee.start)) return;
      const path = code.slice(callee.start, callee.end);
      if (calls.has(path) || calls.has(path.replace(/\.[\w$]+$/, '.*'))) at.push(start);
    },
  }).visit(parsed.program);
  for (const i of at.reverse()) code = code.slice(0, i) + '/* @__PURE__ */' + code.slice(i);
  return code;
}

export function quietEffects(): Plugin {
  return {
    name: 'patch-quiet-effects',
    enforce: 'post',
    transform(code, id) {
      if (id.endsWith('.ts') && !id.includes('node_modules')) return quietCalls(code, id);
    },
  };
}
