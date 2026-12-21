// Source bytes count even after minification. Share repeated dot-property names as immutable strings.
// Renaming fields would break lookups by string, snapshots and messages. obj.position -> obj[$00]
// keeps exactly the same key and receiver. No decoder, generated functions or mutable room state.
import { parseSync, Visitor } from 'rolldown/utils';

export function shareKeys(code: string): string {
  const used = new Set<string>();
  const reads = new Map<string, number[]>();
  const parsed = parseSync('fight.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  new Visitor({
    // Include bindings inside every function, so a local can never hide one of the new names.
    Identifier(node) { used.add(node.name); },
    MemberExpression(node) {
      if (node.computed || node.optional || node.property.type !== 'Identifier') return;
      const { name, start, end } = node.property;
      if (name.length <= 4 || code.slice(start - 1, end) !== '.' + name) return;
      let sites = reads.get(name);
      if (!sites) reads.set(name, sites = []);
      sites.push(start - 1);
    },
  }).visit(parsed.program);

  const constants: string[] = [];
  const edits: { at: number; end: number; value: string }[] = [];
  const alias = (i: number) => '$' + i.toString(36).padStart(2, '0');
  let next = 0;
  for (const [name, sites] of reads) {
    while (used.has(alias(next))) next++;
    const id = alias(next);
    const value = '[' + id + ']';
    const binding = id + '=' + JSON.stringify(name);
    if ((name.length + 1 - value.length) * sites.length <= binding.length + 1) continue;
    constants.push(binding);
    next++;
    for (const at of sites) edits.push({ at, end: at + name.length + 1, value });
  }
  if (!edits.length) return code;
  // A chain visits its last member first. Assemble in source order in a single pass.
  let out = 'const ' + constants.join(',') + ';\n';
  let from = 0;
  for (const { at, end, value } of edits.sort((a, b) => a.at - b.at)) {
    out += code.slice(from, at) + value;
    from = end;
  }
  out += code.slice(from);
  return out.length < code.length ? out : code;
}
