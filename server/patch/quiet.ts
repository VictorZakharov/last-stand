// After TypeScript, before tree shaking. Only calls whose value is unused can go. The bundler
// still evaluates arguments with side effects (in particular, rolls from the fight's stream).
import { dirname, resolve } from 'node:path';
import { parseSync, Visitor } from 'rolldown/utils';
import type { Plugin } from 'vite';
import { Names, type Node } from './scopes.ts';

const paths: [string, string[]][] = [
  ['core/audio', ['sfx.*']],
  // Rings, flashes and marks have no rolls or callbacks. Keep
  // soundRing (onStep), crystalBurst (onShatter) and everything else that can affect a fight.
  ['fx/effects', ['glowRing', 'groundFlash', 'lavaPool', 'lightPillar', 'shockwave']],
  ['fx/lights', ['flash', 'flashFree', 'release']],
  ['fx/marks', ['frostMark', 'mark', 'scorchMark']],
  ['fx/particles', ['burst', 'col', 'debris', 'smokePuff']],
];
const quiet = new Map(paths.map(([file, calls]) => [resolve(import.meta.dirname, '../../src', file), calls]));
const api = resolve(import.meta.dirname, '../../src/engine/api/index');
// An unused scratch value for a preview can otherwise keep its whole class.
// Only constructors that read their arguments and initialise their own fields.
const maths = new Set(['Box3', 'Euler', 'Frustum', 'Mat3', 'Mat4', 'Plane', 'Quat', 'Ray', 'Raycaster', 'Sphere',
  'Vec2', 'Vec3', 'Vec4']);

/** Mark only imports of the listed modules. A local function can have the same name. */
export function quietCalls(code: string, id: string): string {
  if (!/\/(audio|effects|lights|marks|particles|engine\/api\/index)(\.ts)?['"]/.test(code)) return code;
  const parsed = parseSync('module.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  const calls = new Set<string>(), constructors = new Set<string>();
  for (const node of parsed.program.body) {
    if (node.type !== 'ImportDeclaration' || !node.source.value.startsWith('.')) continue;
    const path = resolve(dirname(id), node.source.value.replace(/\.ts$/, ''));
    const selectors = quiet.get(path);
    if (!selectors && path !== api) continue;
    for (const item of node.specifiers) {
      if (item.type !== 'ImportSpecifier' || item.imported.type !== 'Identifier') continue;
      if (path === api && maths.has(item.imported.name)) constructors.add(item.local.name);
      for (const selector of selectors ?? []) {
        const [name, ...rest] = selector.split('.');
        if (name === item.imported.name) calls.add([item.local.name, ...rest].join('.'));
      }
    }
  }
  if (!calls.size && !constructors.size) return code;
  // Names resolves locals, leaving imports unbound.
  const locals = new Set<number>();
  for (const binding of new Names(parsed.program as unknown as Node).bindings) {
    for (const use of binding.uses) locals.add(use.node.start);
  }
  const at: number[] = [];
  new Visitor({
    NewExpression({ callee, start }) {
      if (callee.type === 'Identifier' && constructors.has(callee.name) && !locals.has(callee.start)) at.push(start);
    },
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
