// The methods nothing in the server names. A bundler drops a function nobody calls, but keeps every method of a class
// it keeps: the engine's maths, shapes and scene came with all of theirs. A method can only be reached by its name, so
// one whose name stands nowhere else in the whole file, not as a member, a key or a word of any text, is never called.
// Its going may leave another unnamed, so it's done over until none is. Before the minifier, which then drops what
// only they used.
import { parseSync, Visitor } from 'rolldown/utils';

/** Named by the language itself, not by the file. */
const BY_LANGUAGE = new Set(['constructor', 'next', 'return', 'then', 'throw', 'toJSON', 'toString', 'valueOf']);
const WORDS = /[\w$]+/g;

/** The file with the methods nothing names taken out, and their names. */
export function dropUnnamed(code: string): { code: string; dropped: string[] } {
  const dropped: string[] = [];
  for (;;) {
    const named = new Set<string>();
    const methods: { name: string; start: number; end: number }[] = [];
    const say = (text: string): void => { for (const word of text.match(WORDS) ?? []) named.add(word); };
    const key = (node: { computed: boolean; key: { type: string } }): void => {
      if (!node.computed && node.key.type === 'Identifier') named.add((node.key as unknown as { name: string }).name);
    };
    const parsed = parseSync('fight.js', code);
    if (parsed.errors.length) throw new Error(parsed.errors[0].message);
    new Visitor({
      Literal(node) { if (typeof node.value === 'string') say(node.value); },
      MemberExpression(node) { if (!node.computed && node.property.type === 'Identifier') named.add(node.property.name); },
      MethodDefinition(node) {
        if (node.computed || node.key.type !== 'Identifier' || BY_LANGUAGE.has(node.key.name)) return;
        methods.push({ name: node.key.name, start: node.start, end: node.end });
      },
      Property: key,
      PropertyDefinition: key,
      TemplateElement(node) { say(node.value.raw); },
    }).visit(parsed.program);
    const unnamed = methods.filter(({ name }) => !named.has(name));
    if (!unnamed.length) return { code, dropped };
    let out = '', from = 0;
    for (const { name, start, end } of unnamed.sort((a, b) => a.start - b.start)) {
      out += code.slice(from, start);
      from = end;
      dropped.push(name);
    }
    code = out + code.slice(from);
  }
}
