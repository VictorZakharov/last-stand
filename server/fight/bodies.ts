// A foe's body for the server: its joints, its motion and what its attacks read, without the surface sculpted on
// them. The models build all of it in one function, so this pass takes the Sculpt calls out of the source, then
// whatever only fed them, over and over until nothing is left unused. Seeded draws stay in their order, as the later
// joints are placed by them. `bodies.test.mjs` poses every model beside the game's own and compares each joint.
import { resolve } from 'node:path';
import { parseSync } from 'rolldown/utils';

// Neither deployed server packs rigs for the renderer. The reference worker keeps the whole game.
const crowd = new Set([
  'engine/crowd', 'entities/models/pose/crowd', 'entities/models/swarmBank', 'entities/swarmCoreBridge', 'entities/swarmWasm',
].map(name => resolve(import.meta.dirname, '../../src', name + '.ts').replaceAll('\\', '/')));

/** A parser's node, read loosely: this pass follows names and positions alone. */
type Node = { type: string; start: number; end: number } & Record<string, any>;
type Edit = { start: number; end: number; text: string };

/** What hangs a joint or reads one, so a call of it is never dropped. */
const JOINTS = new Set(['joint', 'stripRig', 'buildHumanoid']);
/** A method on something made outside that leaves it as it was. */
const READS = new Set([
  'at', 'clone', 'concat', 'distanceTo', 'dot', 'entries', 'filter', 'flatMap', 'getX', 'getY', 'getZ', 'includes',
  'join', 'keys', 'length', 'map', 'slice', 'values',
]);
/** A material's look, written each frame. */
const LOOKS = new Set(['color', 'emissive', 'emissiveIntensity', 'opacity']);
const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
const BLOCKS = new Set(['BlockStatement', 'ForStatement', 'ForOfStatement', 'ForInStatement', 'Program', ...FUNCTIONS]);

function children(node: Node): Node[] {
  const out: Node[] = [];
  for (const value of Object.values(node)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item && typeof item === 'object' && typeof item.type === 'string') out.push(item);
    }
  }
  return out;
}

/** Visits `node` and all under it. A visit that says false isn't taken further. */
function walk(node: Node, visit: (node: Node, up: Node[]) => boolean | void, up: Node[] = []): void {
  if (visit(node, up) === false) return;
  up.push(node);
  for (const child of children(node)) walk(child, visit, up);
  up.pop();
}

/** The start of a chain: `kit` of `kit.std(...)`, `new Vec3()` of `new Vec3().add(p)`. */
function rootOf(node: Node): Node {
  if (node.type === 'CallExpression') return rootOf(node.callee);
  if (node.type === 'MemberExpression') return rootOf(node.object);
  if (/^(TSNonNullExpression|TSAsExpression|ParenthesizedExpression|ChainExpression)$/.test(node.type)) return rootOf(node.expression);
  return node;
}

/** One reading of a file: its names, and what of it nothing needs. */
class Pass {
  private readonly edits: Edit[] = [];
  private readonly streams = new Set<string>();
  private readonly sculpts = new Set<string>();
  private readonly materials = new Set<string>();
  private readonly helpers = new Map<string, Node>();
  private readonly judged = new Map<string, boolean>();
  private readonly program: Node;
  private readonly code: string;

  constructor(code: string, id: string) {
    this.code = code;
    const parsed = parseSync(id, code);
    if (parsed.errors.length) throw new Error(`${id}: ${parsed.errors[0].message}`);
    this.program = parsed.program as unknown as Node;
    walk(this.program, (node) => this.name(node));
  }

  private name(node: Node): void {
    if (node.type === 'FunctionDeclaration') this.helpers.set(node.id.name, node);
    if (FUNCTIONS.has(node.type)) {
      for (const param of node.params) {
        if (param.type === 'Identifier' && /:\s*Sculpt$/.test(this.code.slice(param.start, param.end))) this.sculpts.add(param.name);
      }
    }
    if (node.type !== 'VariableDeclarator' || node.id.type !== 'Identifier' || !node.init) return;
    const { name } = node.id;
    if (FUNCTIONS.has(node.init.type)) this.helpers.set(name, node.init);
    const root = rootOf(node.init);
    if (root.type === 'NewExpression' && root.callee.name === 'Sculpt') this.sculpts.add(name);
    if (node.init.type !== 'CallExpression') return;
    if (node.init.callee.name === 'mulberry') this.streams.add(name);
    if (root.type === 'Identifier' && root.name === 'kit') this.materials.add(name);
  }

  /** `S.add(...)`, `b.S.pair(...)`: a piece of surface. */
  private sculpting(node: Node): boolean {
    if (node.type !== 'CallExpression' || node.callee.type !== 'MemberExpression') return false;
    const on = node.callee.object;
    if (on.type === 'CallExpression') return this.sculpting(on);
    return on.type === 'Identifier' ? this.sculpts.has(on.name) : on.type === 'MemberExpression' && on.property.name === 'S';
  }

  /** Whether `node` can go where its value isn't used: it changes nothing outside itself but the seeded streams. */
  private idle(node: Node): boolean {
    if (FUNCTIONS.has(node.type)) return true;
    if (node.type === 'AssignmentExpression' || node.type === 'UpdateExpression') return false;
    if (node.type === 'CallExpression' && !this.idleCall(node)) return false;
    return children(node).every((child) => this.idle(child));
  }

  private idleCall(node: Node): boolean {
    if (this.sculpting(node)) return true;
    const { callee } = node, root = rootOf(node);
    if (root.type === 'NewExpression' || root.type === 'ArrayExpression') return true;
    if (root.type !== 'Identifier') return false;
    if (callee.type === 'Identifier') return this.idleHelper(callee.name);
    // A chain on a call's own result (`V(0, 1, 0).add(p)`), or a method that only reads.
    const direct = callee.object.type === 'Identifier';
    if (direct && ['kit', 'shapes', 'Math', 'Maths', 'Object', 'Array'].includes(root.name)) return true;
    if (!direct && rootCall(callee.object)) return this.idle(callee.object);
    return READS.has(callee.property.name);
  }

  /** A call of something imported whose value goes nowhere (`walkCycle(j, ...)`): it's there for what it does to what
   *  it's given, unless that is one of `own`. */
  private forEffect(node: Node, own = new Set<string>()): boolean {
    if (node.type === 'LogicalExpression') return this.forEffect(node.right, own);
    if (node.type === 'ConditionalExpression') return this.forEffect(node.consequent, own) || this.forEffect(node.alternate, own);
    if (node.type === 'SequenceExpression') return node.expressions.some((part: Node) => this.forEffect(part, own));
    if (node.type !== 'CallExpression' || node.callee.type !== 'Identifier') return false;
    if (this.helpers.has(node.callee.name) || this.streams.has(node.callee.name)) return false;
    return !node.arguments.length || !own.has(rootOf(node.arguments[0]).name);
  }

  /** Whether a helper of the file's, or one imported, leaves everything outside it as it was. */
  private idleHelper(name: string): boolean {
    if (JOINTS.has(name)) return false;
    if (this.streams.has(name)) return true;
    const known = this.judged.get(name);
    if (known !== undefined) return known;
    this.judged.set(name, true);
    const helper = this.helpers.get(name);
    if (!helper) return true;
    const own = new Set<string>();
    walk(helper, (node) => {
      if (node.type === 'VariableDeclarator') walk(node.id, (part) => { if (part.type === 'Identifier') own.add(part.name); });
    });
    let idle = true;
    walk(helper.body, (node) => {
      const target = node.type === 'AssignmentExpression' ? node.left : node.type === 'UpdateExpression' ? node.argument : null;
      if (target && !own.has(rootOf(target).name)) idle = false;
      if (node.type === 'ExpressionStatement' && this.forEffect(node.expression, own)) idle = false;
      if (node.type !== 'CallExpression' || this.idleCall(node)) return;
      const root = rootOf(node);
      if (node.callee.type === 'Identifier' || !own.has(root.name)) idle = false;
    });
    // A helper drawing from a stream of the file's can't be dropped without its draws.
    if (this.drawsIn(helper.body)) idle = false;
    this.judged.set(name, idle);
    return idle;
  }

  /** Whether anything in `node` draws, or hands a stream on to something that may. */
  private drawsIn(node: Node): boolean {
    let found = false;
    walk(node, (at) => {
      if (at.type === 'Identifier' && this.streams.has(at.name)) found = true;
      return !found;
    });
    return found;
  }

  /** What's left of an expression dropped: its draws in order, each still behind the condition it was behind. Null
   *  where a nested function or a helper given the stream draws, as their number isn't known here. */
  private leftover(node: Node): string | null {
    if (!this.drawsIn(node)) return '';
    if (FUNCTIONS.has(node.type) || node.type === 'Identifier') return null;
    if (node.type === 'ConditionalExpression' || node.type === 'LogicalExpression') {
      const first = node.type === 'LogicalExpression' ? node.left : node.test;
      const rest = (node.type === 'LogicalExpression' ? [node.right] : [node.consequent, node.alternate]).map((part) => this.leftover(part));
      if (rest.includes(null)) return null;
      if (rest.every((part) => !part)) return this.leftover(first);
      const [then, otherwise] = rest.map((part) => bracketed(part || '0'));
      const test = bracketed(this.code.slice(first.start, first.end));
      return node.type === 'LogicalExpression' ? `${test} ${node.operator} ${then}` : `${test} ? ${then} : ${otherwise}`;
    }
    if (node.type === 'CallExpression' && this.streams.has(node.callee.name)) return `${node.callee.name}()`;
    const parts = children(node).sort((a, b) => a.start - b.start).map((child) => this.leftover(child));
    if (parts.includes(null)) return null;
    return parts.filter(Boolean).join(', ');
  }

  /** Whether `name`, declared at `at`, is read anywhere in its block. */
  private used(at: Node, name: string, up: Node[]): boolean {
    const block = up.findLast((node) => BLOCKS.has(node.type))!;
    let used = false;
    walk(block, (node, above) => {
      if (node === at.id || used) return false;
      if (node.type !== 'Identifier' || node.name !== name) return;
      const over = above.at(-1)!;
      const key = (over.type === 'MemberExpression' && over.property === node && !over.computed)
        || (over.type === 'Property' && over.key === node && !over.computed && !over.shorthand);
      if (!key) used = true;
    });
    return used;
  }

  private drop(node: Node, text = ''): void { this.edits.push({ start: node.start, end: node.end, text }); }

  /** The file with what nothing needs taken out once, or the same text where there's nothing more. */
  run(): string {
    walk(this.program, (node, up) => {
      if (node.type === 'ExpressionStatement') return this.statement(node);
      if (node.type === 'VariableDeclaration') return this.declaration(node, up);
      if (/^For(Of|In)?Statement$/.test(node.type)) return this.loop(node);
      if (node.type === 'BlockStatement' && !node.body.length && BLOCKS.has(up.at(-1)!.type) && up.at(-1)!.type === 'BlockStatement') {
        this.drop(node);
      }
      // Standalone combat and the rendered crowd share the pose program. Only
      // its material and particle callback can be removed from a server body.
      if (node.type === 'CallExpression' && node.callee.name === 'glowLook') {
        this.drop(node, '() => {}');
        return false;
      }
    });
    let out = this.code;
    for (const { start, end, text } of this.edits.sort((a, b) => b.start - a.start)) out = out.slice(0, start) + text + out.slice(end);
    return out;
  }

  private statement(node: Node): boolean {
    const { expression } = node;
    if (this.forEffect(expression)) return true;
    const look = expression.type === 'AssignmentExpression' && expression.left.type === 'MemberExpression'
      && this.materials.has(rootOf(expression.left).name) && LOOKS.has(expression.left.property.name);
    const parts = look ? this.idle(expression.right) : this.idle(expression);
    if (!parts || expression.type === 'Literal') return true;
    const left = this.leftover(expression);
    if (left === null || this.code.slice(node.start, node.end).replace(/;$/, '') === left) return true;
    this.drop(node, `${left};`);
    return false;
  }

  private declaration(node: Node, up: Node[]): boolean {
    if (/^For/.test(up.at(-1)?.type ?? '') && up.at(-1)!.body !== node) return true;
    if (up.at(-1)?.type === 'ExportNamedDeclaration' || node.declare) return true;
    const kept: string[] = [], before: string[] = [];
    let dropped = false;
    for (const each of node.declarations as Node[]) {
      const left = each.init ? this.leftover(each.init) : '';
      const out = each.id.type === 'Identifier' && left !== null && (!each.init || this.idle(each.init)) && !this.used(each, each.id.name, up);
      if (!out) {
        kept.push(this.code.slice(each.start, each.end));
        continue;
      }
      dropped = true;
      // A draw among the kept ones holds its place as a declaration of its own.
      if (left) {
        if (kept.length) before.push(`${node.kind} ${kept.splice(0).join(', ')};`);
        before.push(`${left};`);
      }
    }
    if (!dropped) return true;
    if (kept.length) before.push(`${node.kind} ${kept.join(', ')};`);
    this.drop(node, before.join(' '));
    return false;
  }

  private loop(node: Node): boolean {
    const { body } = node;
    const empty = body.type === 'EmptyStatement' || (body.type === 'BlockStatement' && body.body.every((s: Node) => s.type === 'EmptyStatement'));
    const over = node.type === 'ForStatement' ? null : node.right;
    if (!empty || (over && !this.idle(over)) || this.drawsIn(node)) return true;
    this.drop(node);
    return false;
  }
}

/** `text` in brackets, once. */
const bracketed = (text: string): string => /^\([^()]*(\(\)[^()]*)*\)$/.test(text) ? text : `(${text})`;

function rootCall(node: Node): boolean {
  if (node.type === 'CallExpression' || node.type === 'NewExpression') return true;
  return node.type === 'MemberExpression' && rootCall(node.object);
}

/** Remove surface construction and redirect the renderer's crowd modules to the CPU fallback. */
export function bodyAlone(code: string, id: string, combat = true): string | undefined {
  const source = id.replaceAll('\\', '/');
  if (combat && /\/src\/entities\/models\/(bellWarden|brute|cantor|deepstone|dummy|highwaymen|husk|imp|lunaveil|mossback|roadWolf|rootmother|seedpod|sporecaller|stag|thornling|treant|twins|witch)\.ts$/.test(source)) {
    return `export * from ${JSON.stringify(resolve(import.meta.dirname, 'prepared.ts'))};`;
  }
  if (crowd.has(source)) return `export * from ${JSON.stringify(resolve(import.meta.dirname, 'crowd.ts'))};`;
  if (!source.includes('/src/entities/models/') || !/\bSculpt\b[^}]*\} from '\.\/shapes'/.test(code)) return;
  for (let at = code, pass = 0; pass < 40; pass++) {
    const next = new Pass(at, id).run();
    if (next === at) return at;
    at = next;
  }
  throw new Error(`${id}: its surface was still coming out after 40 passes`);
}
