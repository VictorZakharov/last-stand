// Share compression across the game's static data. Only literals created once by the room
// factory qualify. Moving e.g. a projectile's initializer here would share it across shots.
import { deflateRawSync } from 'node:zlib';
import { parseSync } from 'rolldown/utils';
import { factoryBody } from './closures.ts';
import type { Node } from './scopes.ts';

type Table = null | boolean | string | number | Table[] | { [key: string]: Table };

/** Undefined means leave this expression in JavaScript. No evaluation of the source at build time. */
function literal(node: Node): Table | undefined {
  if (node.type === 'Literal') {
    const v = node.value;
    if (v === null || typeof v === 'string' || typeof v === 'boolean' || Number.isFinite(v)) return v;
  }
  if (node.type === 'UnaryExpression' && node.operator === '-' && node.argument.type === 'Literal') {
    const v = node.argument.value;
    if (Number.isFinite(v) && v !== 0) return -v;
  }
  if (node.type === 'ArrayExpression') {
    const result: Table[] = [];
    for (const item of node.elements) {
      const value = item && literal(item);
      if (!item || value === undefined) return;
      result.push(value);
    }
    return result;
  }
  if (node.type === 'ObjectExpression') {
    const result: Record<string, Table> = Object.create(null);
    for (const p of node.properties) {
      if (p.type !== 'Property' || p.computed || p.kind !== 'init' || p.method) return;
      const key = p.key.type === 'Identifier' ? p.key.name : String(p.key.value);
      if (key === '__proto__') return;
      const value = literal(p.value);
      if (value === undefined) return;
      result[key] = value;
    }
    return result;
  }
}

export function packTables(code: string): string {
  const parsed = parseSync('fight.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  const body = factoryBody(parsed.program as unknown as Node);
  const entries: { node: Node; value: Table }[] = [];
  function take(node: Node | null) {
    if (!node || node.end - node.start < 70) return;
    if (node.type !== 'ObjectExpression' && node.type !== 'ArrayExpression') return;
    const value = literal(node);
    if (value !== undefined) entries.push({ node, value });
    else if (node.type === 'ArrayExpression') node.elements.forEach(take);
    else for (const p of node.properties) if (p.type === 'Property' && !p.method && p.kind === 'init') take(p.value);
  }

  let ready = false;
  for (const stmt of body.body) {
    if (stmt.type !== 'VariableDeclaration') continue;
    for (const decl of stmt.declarations) {
      if (ready) take(decl.init);
      if (decl.id.name === 'roomTables') ready = true;
    }
  }
  if (!ready || !code.includes('__PATCH_TABLES__')) throw new Error('Missing the room data reader');
  const data = deflateRawSync(JSON.stringify(entries.map(e => e.value)), { level: 9 }).toString('base64');
  let out = '', from = 0;
  entries.forEach(({ node }, i) => {
    out += code.slice(from, node.start) + 'roomTables[' + i + ']';
    from = node.end;
  });
  return (out + code.slice(from)).replace('__PATCH_TABLES__', data);
}
