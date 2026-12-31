// Source bytes count even after minification. What the fight says over and over is named once and read by that name:
// a property (`obj.position` -> `obj[p]`), a function of Math (`Math.max(` -> `m(`), a whole string. Renaming the
// fields themselves would break lookups by string, snapshots and messages. `obj[p]` keeps exactly the same key and
// receiver. No decoder, generated functions or mutable room state.
//
// The names are given out after, by the minifier's own mangler over the whole file, so the most read get the shortest:
// put in after the locals had taken those, each cost three letters.
import { minifySync, parseSync, Visitor } from 'rolldown/utils';
import { minify_sync } from 'terser';
import { children, type Node } from './scopes.ts';

type Edit = { at: number; end: number; as: (name: string) => string };

/** The most frequent names (including three-letter fields like pos) get a
 * single letter. Longer names are cheaper to leave alone at a short site. */
const letters = (uses: number) => uses >= 100 ? 1 : 2.5;
const NAME_CHAR = /[\w$]/;

export function shareKeys(code: string): string {
  const used = new Set<string>();
  /** by what a name would stand for, each place it would */
  const sites = new Map<string, Edit[]>();
  const add = (said: string, edit: Edit): void => {
    const known = sites.get(said);
    if (known) known.push(edit);
    else sites.set(said, [edit]);
  };
  const bare = (start: number, end: number): Edit => ({
    at: start,
    end,
    // (`return`x`` needs a space once the quote that parted them is gone)
    as: (name) => (NAME_CHAR.test(code[start - 1]) ? ' ' : '') + name + (NAME_CHAR.test(code[end]) ? ' ' : ''),
  });
  const tagged = new Set<number>();
  const methods: Node[] = [];
  const parsed = parseSync('fight.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  new Visitor({
    // Include bindings inside every function, so a local can never hide one of the new names.
    Identifier(node) { used.add(node.name); },
    MethodDefinition(node) {
      if (node.kind !== 'constructor' && node.value.body) methods.push(node.value.body as unknown as Node);
    },
    MemberExpression(node) {
      if (node.computed || node.property.type !== 'Identifier') return;
      const { name, start, end } = node.property;
      if (code.slice(start - 1, end) !== '.' + name) return;
      if (node.optional) {
        // Keep the ?. and only use this form for keys that still shrink.
        if (name.length >= 5) add(JSON.stringify(name), { at: start, end, as: (id) => `[${id}]` });
      } else if (node.object.type === 'Identifier' && node.object.name === 'Math') add('Math.' + name, bare(node.start, node.end));
      else add(JSON.stringify(name), { at: start - 1, end, as: (id) => `[${id}]` });
    },
    TaggedTemplateExpression(node) { tagged.add(node.quasi.start); },
    TemplateLiteral(node) {
      if (!node.expressions.length && !tagged.has(node.start)) add(code.slice(node.start, node.end), bare(node.start, node.end));
    },
  }).visit(parsed.program);

  const constants: string[] = [], edits: (Edit & { name: string })[] = [];
  let next = 0;
  for (const [said, places] of sites) {
    const cost = letters(places.length);
    const saved = places.reduce((sum, p) => sum + p.end - p.at - p.as('').length - cost, 0);
    if (saved <= said.length + cost + 2) continue;
    let name: string;
    do name = '$' + (next++).toString(36); while (used.has(name));
    constants.push(`${name}=${said}`);
    for (const place of places) edits.push({ ...place, name });
  }
  // The room's actors read their own fields thousands of times. Give a
  // frequently used receiver a local name. Start inside the body (never
  // in default parameters) and stop at anything with a receiver of its own.
  let self = '$self';
  while (used.has(self)) self += '$';
  for (const body of methods) {
    if (body.end - body.start < 60 || body.directives?.length) continue;
    const reads: Node[] = [];
    function visit(node: Node): void {
      if (node.type === 'ThisExpression') reads.push(node);
      else if (!['FunctionDeclaration', 'FunctionExpression', 'ClassDeclaration', 'ClassExpression'].includes(node.type)) {
        for (const child of children(node)) visit(child);
      }
    }
    visit(body);
    if (reads.length < 6) continue;
    edits.push({ at: body.start + 1, end: body.start + 1, as: () => 'const ' + self + '=this;', name: self });
    for (const read of reads) edits.push({ ...bare(read.start, read.end), name: self });
  }
  if (!edits.length) return code;
  // A chain visits its last member first. Assemble in source order in a single pass.
  let out = constants.length ? 'const ' + constants.join(',') + ';\n' : '';
  let from = 0;
  for (const { at, end, as, name } of edits.sort((a, b) => a.at - b.at || a.end - b.end)) {
    out += code.slice(from, at) + as(name);
    from = end;
  }
  // Fold after the room factory and its shared keys are in place. Keep
  // property reads (game getters can have effects). Oxc then gives the
  // shortest names to the most used bindings across the whole module.
  const folded = minify_sync(out + code.slice(from), {
    module: true, ecma: 2022, compress: { pure_getters: false }, mangle: false,
  });
  const named = minifySync('fight.js', folded.code!, { module: true, compress: false, mangle: { toplevel: true } });
  if (named.errors.length) throw new Error(named.errors[0].message);
  return named.code.length < code.length ? named.code : code;
}
