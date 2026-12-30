// The room has just one driver for Player (aiParty) and one for Enemy (combat body).
// Resolve those choices before tree shaking. Keep the actual class, constructors,
// skill implementations, RNG calls and the public fields used by saves and peers.
import { RolldownMagicString } from 'rolldown';
import { parseSync, Visitor } from 'rolldown/utils';
import type { Plugin } from 'vite';
import type { Enemy } from '../../src/entities/enemy.ts';
import type { Player } from '../../src/entities/player.ts';

const player = { local: false, eyes: false } satisfies Partial<Record<keyof Player, boolean>>;
const enemy = { pooled: false, hasRig: true } satisfies Partial<Record<keyof Enemy, boolean>>;

/** Fold only reads on the class's own receiver. Leave assignments, inner receivers
 *  and the guard against a local player in update() as they are. */
export function roomClass(code: string, role: 'Player' | 'Enemy'): string {
  const parsed = parseSync('roles.js', code);
  if (parsed.errors.length) throw Error(parsed.errors[0].message);
  const values = new Map(Object.entries(role === 'Player' ? player : enemy));
  const edits = new RolldownMagicString(code);
  for (const statement of parsed.program.body) {
    const cls = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement;
    if (cls?.type !== 'ClassDeclaration' || cls.id?.name !== role) continue;
    for (const method of cls.body.body) {
      if (method.type !== 'MethodDefinition' || method.static || !method.value.body) continue;
      if (role === 'Player' && method.key.type === 'Identifier' && method.key.name === 'update') continue;
      const writes = new Set<number>();
      let nestedUntil = -1;
      new Visitor({
        ClassBody(node) { nestedUntil = Math.max(nestedUntil, node.end); },
        FunctionDeclaration(node) { nestedUntil = Math.max(nestedUntil, node.end); },
        FunctionExpression(node) { nestedUntil = Math.max(nestedUntil, node.end); },
        AssignmentExpression(node) { writes.add(node.left.end); },
        UpdateExpression(node) { writes.add(node.argument.end); },
        MemberExpression(node) {
          if (node.start < nestedUntil || writes.has(node.end) || node.object.type !== 'ThisExpression'
            || node.computed || node.property.type !== 'Identifier') return;
          const value = values.get(node.property.name);
          if (value !== undefined) edits.overwrite(node.start, node.end, String(value));
        },
      }).visit({ ...parsed.program, body: method.value.body.body });
    }
    return edits.toString();
  }
  throw Error('Missing room class ' + role);
}

// A skill's aim hook draws the cursor preview. Target selection, settle, canCast,
// charging and pose all stay: a pose may change the state of a swing.
const pageHooks = new Set(['aim', 'hits', 'prepareWarm', 'warm']);

export function roomSkills(code: string): string {
  const parsed = parseSync('skills.js', code);
  if (parsed.errors.length) throw Error(parsed.errors[0].message);
  const edits = new RolldownMagicString(code);
  new Visitor({
    ObjectExpression({ properties }) {
      const names = properties.map(p => p.type === 'Property' && !p.computed && p.key.type === 'Identifier' ? p.key.name : '');
      if (!names.includes('anim') || !(names.includes('cast') || names.includes('tick'))) return;
      for (const [i, name] of names.entries()) {
        if (!pageHooks.has(name)) continue;
        const p = properties[i];
        if (p.type !== 'Property' || !['ArrowFunctionExpression', 'FunctionExpression', 'Identifier'].includes(p.value.type)) {
          continue; // Preserve getters and other expressions evaluated at module load.
        }
        edits.overwrite(p.start, p.end, '...{}');
      }
    },
  }).visit(parsed.program);
  return edits.toString();
}

export function roomRoles(): Plugin {
  return {
    name: 'patch-roles',
    enforce: 'post',
    transform(code, id) {
      if (id.endsWith('/src/entities/player.ts')) return roomClass(code, 'Player');
      if (id.endsWith('/src/entities/enemy.ts')) return roomClass(code, 'Enemy');
      if (id.includes('/src/combat/skills/') && id.endsWith('.ts')) return roomSkills(code);
    },
  };
}
