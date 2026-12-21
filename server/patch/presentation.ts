// The Patch upload counts every source byte. Keep combat data and CPU pose scripts intact, but leave
// the player's descriptions, trophy cards and GPU shader strings in the browser.
import { parseSync, Visitor } from 'rolldown/utils';
import type { Plugin } from 'vite';
import { PROTOCOL } from '../../src/net/protocol.ts';

export function omitPresentation(): Plugin {
  return {
    name: 'patch-presentation',
    enforce: 'pre',
    transform(code, id) {
      const source = id.replaceAll('\\', '/');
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
