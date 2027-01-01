// A closure can't be written down: a foe's blow about to land, a timer and an effect are each a function holding
// variables of the call that made it. This pass rewrites the bundled fight so each one that can outlive its call says
// what it is: its code goes to a table, and `madeClosure(12, e, left)` makes it from the variables it holds. A variable
// written after it's captured goes in a box that every holder shares, as they shared the variable. freeze.ts then
// writes a closure as its number and those values, and makes it again from them.
import { parseSync } from 'rolldown/utils';
import { FUNCTIONS, handedOver, Names, type Binding, type Fn, type Node } from './scopes.ts';

/** `round`: put on either side of a node, no part of it. `rank`: of those put in at one place, the lower first. */
type Edit = { start: number; end: number; text: string; round?: boolean; rank?: number };

/** Modules whose closures can be alive between two steps. */
const LASTING = /^server\/(fight\/prepared|patch\/skillLooks)\b|^src\/(combat|core\/timers|entities|fx|game|headless|net|util|world)\b/;
/** Those that build something once: only what they hand back lasts, never what they pass to a shape's builder. */
const BUILDERS = /^src\/(entities\/models|world)\//;
/** Modules whose variables are the drawing side's, or the engine's own scratch. */
const STATE = /^server\/patch\/skillLooks\b|^src\/(combat|core\/timers|entities|fx|game|headless|loot|net|state|util|world)\b/;

/** What's written before it's read each time, so it holds nothing from one step to the next. */
const SCRATCH = /^(_|scratch)/;
/** What isn't written: the ways across the floor, which navigation.ts saves itself, what only a mesh drawn needs, and what
 *  a ray met of the wall, cleared before each. */
const LEFT_OUT: Record<string, string[]> = {
  'src/entities/enemyAI.ts': ['enemyIndex'], // rebuilt from the restored list in entry.ts
  'src/entities/models/ossuary.ts': ['simplifier'],
  'src/world/navigation.ts': ['grid', 'fields', 'heap', 'heapCost', 'hsize', 'popCost'],
  'src/world/wall.ts': ['met', 'near'],
};
const MATHS = new Set(['Box3', 'Color', 'Euler', 'Mat4', 'Plane', 'Quat', 'Ray', 'Raycaster', 'Sphere', 'Vec2', 'Vec3', 'Vec4']);

/** Closure `id` made of what it holds, and saying so. */
const MADE = `const madeClosure = (id, ...held) => {
  const fn = closureMakers[id](...held);
  held.unshift(id);
  fn.held = held;
  return fn;
};`;

/** What the pass found, for freeze.ts (`bindFight`). */
export interface Lifted { code: string; closures: number; boxes: number }

/** The module each part of the bundle came from, by the comment the bundler heads it with. */
function moduleAt(code: string): (at: number) => string {
  const heads = [...code.matchAll(/^\s*\/\/ (\S+\.[jt]s)(?:\?\S*)?$/gm)].map((match) => [match.index, match[1]] as const);
  return (at) => {
    let low = 0, high = heads.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (heads[mid][0] <= at) low = mid + 1;
      else high = mid;
    }
    return low ? heads[low - 1][1] : '';
  };
}

/** The bundle's one factory: `var simulation = (function(exports) { ... })({})`. */
export function factoryBody(program: Node): Node {
  const strip = (node: Node): Node => node.type === 'ParenthesizedExpression' ? strip(node.expression) : node;
  for (const statement of program.body as Node[]) {
    const init = statement.type === 'VariableDeclaration' ? statement.declarations[0].init : null;
    const call = init && strip(init);
    if (call?.type === 'CallExpression') return strip(call.callee).body;
  }
  throw new Error('The bundle has no factory');
}

const inside = (node: Node, outer: Node): boolean => node.start >= outer.start && node.end <= outer.end;

class Closures {
  private readonly names: Names;
  private readonly moduleOf: (at: number) => string;
  private readonly lifted = new Map<Node, { id: number; holds: Binding[]; self: boolean }>();
  private readonly boxed = new Set<Binding>();
  /** those held by a closure made before they're declared */
  private readonly ahead = new Set<Binding>();
  /** where each named function is made */
  private readonly madeAt = new Map<Node, number>();
  /** where each named function, lasting or not, is first needed */
  private readonly neededAt = new Map<Binding, number>();
  private readonly edits: Edit[] = [];
  /** each closure's maker, by its number */
  private readonly makers: string[] = [];
  private readonly code: string;

  constructor(code: string, body: Node) {
    this.code = code;
    this.names = new Names(body);
    this.moduleOf = moduleAt(code);
    this.choose();
    this.capture();
  }

  private fail(node: Node, why: string): never {
    throw new Error(`${this.moduleOf(node.start)}: ${why}: ${this.code.slice(node.start, node.end).slice(0, 160)}`);
  }

  // --- which functions last ---------------------------------------------------------------------------------------

  /** Whether a function could be kept by something: not called where it stands, nor handed to an array's method. */
  private canLast(fn: Fn): boolean {
    const { node, parent, up } = fn;
    if (!up || !FUNCTIONS.has(node.type) || node.type === 'FunctionDeclaration') return false;
    if (parent.type === 'MethodDefinition' || (parent.type === 'Property' && parent.kind !== 'init')) return false;
    if (parent.type === 'CallExpression' && parent.callee === node) return false;
    if (handedOver(node, parent)) return false;
    const module = this.moduleOf(node.start);
    if (!LASTING.test(module)) return false;
    return !(BUILDERS.test(module) && /^(CallExpression|NewExpression)$/.test(parent.type));
  }

  /** Those that last: whatever could be kept, but for a helper only ever called, which is as good as inlined until
   *  something that lasts calls it. A named function lasts if one of these holds it, or if it's handed out by its name
   *  (`return { animate }`). */
  private choose(): void {
    const lasting = new Set<Fn>(), waiting = new Map<Fn, Binding>();
    const named: Binding[] = [];
    const byNode = new Map<Node, Binding>();
    for (const binding of this.names.bindings) {
      const { kind, by, owner } = binding;
      if (kind === 'const' && by.init && FUNCTIONS.has(by.init.type)) byNode.set(by.init, binding);
      if (kind === 'function' && by.type === 'FunctionDeclaration' && owner) named.push(binding);
    }
    for (const fn of this.names.functions.values()) {
      if (!this.canLast(fn)) continue;
      const binding = byNode.get(fn.node);
      if (binding?.uses.every((use) => use.called || use.handed)) waiting.set(fn, binding);
      else lasting.add(fn);
    }
    for (const binding of named) {
      const own = this.names.functions.get(binding.by)!;
      if (this.handsOut(binding)) lasting.add(own);
      else waiting.set(own, binding);
    }
    for (let settled = false; !settled;) {
      settled = true;
      for (const [fn, { uses }] of waiting) {
        if (!uses.some((use) => this.ups(use.within).some((up) => up !== fn && lasting.has(up)))) continue;
        waiting.delete(fn);
        lasting.add(fn);
        settled = false;
      }
    }
    for (const binding of named) {
      const own = this.names.functions.get(binding.by)!;
      if (!lasting.has(own)) continue;
      // (made where it's first asked for)
      const first = this.firstNeed(binding, named), beside = own.parent.body as Node[];
      this.madeAt.set(binding.by, beside.find((statement) => statement.end > first)!.start);
    }
    for (const fn of lasting) this.lifted.set(fn.node, { id: this.lifted.size, holds: [], self: fn.arrow && fn.self.length > 0 });
  }

  /** Whether a named function goes further than the calls of it: a builder's own shapes are done with one at once. */
  private handsOut({ by, uses }: Binding): boolean {
    const module = this.moduleOf(by.start), builds = BUILDERS.test(module);
    return LASTING.test(module) && uses.some((use) => !use.called && !use.handed && !(builds && use.given));
  }

  /** Where a named function is first needed: where it's first named, or for one named in another, where that one is. */
  private firstNeed(binding: Binding, inner: Binding[]): number {
    const known = this.neededAt.get(binding);
    if (known !== undefined) return known;
    this.neededAt.set(binding, Infinity); // (two that call each other are needed where anything else asks for either)
    let first = Infinity;
    for (const { node } of binding.uses) {
      const other = inner.find(({ by }) => by !== binding.by && inside(node, by) && !inside(binding.by, by));
      first = Math.min(first, other ? this.firstNeed(other, inner) : node.start);
    }
    this.neededAt.set(binding, first);
    return first;
  }

  /** How many named functions deep what `node` holds goes, so that each is made after those it holds. */
  private rank(node: Node, over: Node[] = []): number {
    if (over.includes(node)) this.fail(node, 'named functions that hold each other');
    const held = this.lifted.get(node)!.holds.filter(({ by }) => this.madeAt.has(by));
    return Math.max(0, ...held.map(({ by }) => 1 + this.rank(by, [...over, node])));
  }

  private ups(fn: Fn | null): Fn[] {
    const out: Fn[] = [];
    for (; fn; fn = fn.up) out.push(fn);
    return out;
  }

  // --- what each one holds ----------------------------------------------------------------------------------------

  private capture(): void {
    for (const binding of this.names.bindings) {
      if (!binding.owner) continue;
      let early = false, held = false;
      for (const use of binding.uses) {
        for (let fn = use.within; fn && fn !== binding.owner; fn = fn.up) {
          const lift = this.lifted.get(fn.node);
          if (!lift || inside(binding.at, fn.node)) continue;
          held = true;
          if (!lift.holds.includes(binding)) lift.holds.push(binding);
          // (made before the variable has its value: `const effect = add({ update() { effect... } })`)
          const madeAt = this.madeAt.get(fn.node) ?? fn.node.start;
          if (binding.kind !== 'param' && madeAt < binding.by.end) early = true;
          if (binding.kind !== 'param' && madeAt < binding.by.start) this.ahead.add(binding);
        }
      }
      if (!held) continue;
      if (binding.kind === 'function') {
        if (binding.uses.some((use) => this.ups(use.within).some((fn) => fn.node === binding.by))) this.fail(binding.by, 'a named function that calls itself');
        continue;
      }
      const written = binding.uses.some((use) => use.written && !this.ofItsLoop(binding, use.node));
      if (early || written) this.boxed.add(binding);
    }
  }

  /** `for (let i = 0; i < n; i++)`: each turn has an `i` of its own, which only the loop's head writes. */
  private ofItsLoop(binding: Binding, at: Node): boolean {
    return binding.loop?.type === 'ForStatement' && !inside(at, binding.loop.body);
  }

  // --- the code written again -------------------------------------------------------------------------------------

  private edit(node: { start: number; end: number }, text: string, round = false): void {
    this.edits.push({ start: node.start, end: node.end, text, round });
  }

  private box(binding: Binding): void {
    const { name, at, by, kind } = binding;
    for (const use of binding.uses) this.edit(use.node, use.shorthand ? `${name}: ${name}.v` : `${name}.v`);
    const plain = `$${name}`;
    if (kind === 'param') {
      this.edit(at, binding.shorthand ? `${name}: ${plain}` : plain);
      if (by.body.type !== 'BlockStatement') this.fail(by, `${name} written in a function of one expression`);
      const start = by.body.start + 1;
      this.edit({ start, end: start }, `const ${name} = { v: ${plain} };`);
      return;
    }
    if (kind !== 'const' && kind !== 'let') this.fail(at, `a ${kind} written after it's held`);
    if (binding.loop) this.fail(binding.loop, `the loop's ${name} written in its body`);
    if (this.ahead.has(binding)) {
      const block = FUNCTIONS.has(binding.block.type) ? binding.block.body as Node : binding.block;
      if (block.type !== 'BlockStatement' || by.id !== at) this.fail(at, 'a variable held before it stands');
      const start = block.start + 1;
      this.edit({ start, end: start }, `const ${name} = { v: void 0 };`);
      this.edit(at, by.init ? `${plain} = ${name}.v` : plain);
    } else if (by.id !== at) {
      this.edit(at, binding.shorthand ? `${name}: ${plain}` : plain);
      this.edit({ start: by.end, end: by.end }, `, ${name} = { v: ${plain} }`);
    } else if (!by.init) this.edit(at, `${name} = { v: void 0 }`);
    else if ([...this.lifted].some(([node, { holds }]) => holds.includes(binding) && inside(node, by.init))) {
      this.edit(at, `${name} = { v: void 0 }, ${plain} = ${name}.v`);
    } else {
      this.edit({ start: by.init.start, end: by.init.start }, '{ v: ', true);
      this.edit({ start: by.init.end, end: by.init.end }, ' }', true);
    }
  }

  /** The text from `start` to `end` with its edits made, but for one that is the whole of it. */
  private written(start: number, end: number): string {
    let out = '', at = start;
    const edge = (edit: Edit) => (edit.start === start && edit.end === end) || (edit.round && (edit.start === start || edit.end === end));
    const within = this.edits.filter((edit) => edit.start >= start && edit.end <= end && !edge(edit));
    for (const edit of within) {
      if (edit.start < at) continue; // (inside one already made)
      out += this.code.slice(at, edit.start) + edit.text;
      at = edit.end;
    }
    return out + this.code.slice(at, end);
  }

  private order(): void {
    // An edit round others comes first and hides them. At one place, the insertions come before what they precede.
    this.edits.sort((a, b) => a.start - b.start || (a.end === a.start ? 0 : 1) - (b.end === b.start ? 0 : 1) || b.end - a.end
      || (a.rank ?? 0) - (b.rank ?? 0));
  }

  /** The code with every lasting closure made from the table, innermost first. */
  rewrite(): { code: string; makers: string[] } {
    for (const binding of this.boxed) this.box(binding);
    const all = [...this.lifted].sort(([a], [b]) => (a.end - a.start) - (b.end - b.start));
    for (const [node, { self }] of all) {
      if (!self) continue;
      for (const at of this.names.functions.get(node)!.self) if (!this.edits.some((edit) => edit.start === at.start)) this.edit(at, '$this');
    }
    for (const [node, { id, holds, self }] of all) {
      this.order();
      const fn = this.names.functions.get(node)!;
      const names = [...holds.map((binding) => binding.name)];
      const { parent } = fn, method = parent.type === 'Property' && parent.method;
      const text = this.written(node.start, node.end);
      const code = method ? `${node.async ? 'async ' : ''}function${node.generator ? '*' : ''} ${text.replace(/^async\s+/, '')}` : text;
      this.makers[id] = `(${[...(self ? ['$this'] : []), ...names].join(', ')}) => ${code.startsWith('{') ? `(${code})` : code}`;
      // (under another arrow that lasts, `this` is what that one holds)
      const outer = this.ups(fn.up);
      const lent = outer.slice(0, outer.findIndex((up) => !up.arrow) + 1 || undefined).some((up) => this.lifted.get(up.node)?.self);
      const call = `madeClosure(${[id, ...(self ? [lent ? '$this' : 'this'] : []), ...names].join(', ')})`;
      if (method && parent.computed) this.fail(parent, 'a method with a computed name');
      const at = this.madeAt.get(node);
      if (at !== undefined) {
        if (holds.some(({ by }) => (this.madeAt.get(by) ?? by.start) > at || by.start === at)) {
          this.fail(node, 'a named function made before what it holds');
        }
        this.edit(node, '');
        this.edits.push({ start: at, end: at, text: `const ${node.id.name} = ${call};\n`, rank: this.rank(node) });
      }
      else if (method) this.edit({ start: parent.start, end: parent.end }, `${this.code.slice(parent.key.start, parent.key.end)}: ${call}`);
      else this.edit(node, call);
    }
    this.order();
    return { code: this.written(0, this.code.length), makers: this.makers };
  }

  // --- the variables of the modules themselves ----------------------------------------------------------------------

  /** Every module's variable that its functions write, every value the script's top names, and those of them that
   *  hold state. */
  roots(): Record<'lets' | 'values' | 'holders', [string, string][]> {
    const lets: [string, string][] = [], values: [string, string][] = [], holders: [string, string][] = [];
    for (const [name, binding] of this.names.top) {
      // Dropping the last method that used a class or a table can leave its
      // declaration behind. Never pin it by adding its first read here.
      // An initializer with effects still runs in place.
      if (!binding.uses.length) continue;
      const module = this.moduleOf(binding.at.start);
      if (LEFT_OUT[module]?.includes(name.replace(/\$\d+$/, ''))) continue;
      if (binding.uses.some((use) => use.written && use.within)) {
        if (STATE.test(module) && !SCRATCH.test(name)) lets.push([name, module]);
        continue;
      }
      // A helper only used as f(...) can never be a value in the saved graph. Listing it
      // here also pins everything it imports even after the last call has been folded away.
      // Keep constructors (the prototype of a new object names them) and callbacks.
      const init = binding.by.init;
      if ((binding.kind === 'function' || FUNCTIONS.has(init?.type))
        && binding.uses.every(use => use.called && !use.constructed)) continue;
      // nameArena already numbers every holder. Keeping two roots for the same object
      // costs bytes in each room and visits it twice during setup.
      if (this.holds(binding) && STATE.test(module)) holders.push([name, module]);
      else if (binding.kind === 'function' || binding.kind === 'class' || !/Literal$/.test(init?.type ?? '')) {
        values.push([name, module]);
      }
    }
    return { lets, values, holders };
  }

  /** Whether a module's constant is something its functions can fill: a list, a map, an object of a class. */
  private holds({ name, by }: Binding): boolean {
    const init = by.init as Node | undefined;
    if (!init || SCRATCH.test(name)) return false;
    return /^(Array|Object)Expression$/.test(init.type) || (init.type === 'NewExpression' && !MATHS.has(init.callee.name));
  }

  get counts(): { closures: number; boxes: number } { return { closures: this.lifted.size, boxes: this.boxed.size }; }
}

/** The bundled fight with its lasting closures made from a table, and freeze.ts told of it and of the modules' state.
 *  `named` says each variable's name too, for a check to report. */
export function liftClosures(code: string, named = false): Lifted {
  const parsed = parseSync('fight.js', code);
  if (parsed.errors.length) throw new Error(parsed.errors[0].message);
  const body = factoryBody(parsed.program as unknown as Node);
  const pass = new Closures(code, body);
  const { lets, values, holders } = pass.roots();
  const { code: written, makers } = pass.rewrite();
  const last = written.lastIndexOf('return exports;');
  if (last < 0) throw new Error('The factory returns no exports');
  const rows = (list: [string, string][]) => named ? `, ${JSON.stringify(list.map(([name, module]) => `${module}:${name}`))}` : '';
  // The modules make closures as they load, so the table comes before them all. A maker reads its module's names only
  // once it's called.
  const table = `const closureMakers = [${makers.join(',\n')}];\n${MADE}\n`;
  const bind = [
    'bindFight(madeClosure,',
    `[() => __roll.random, ($) => __roll.random = $, ${lets.map(([name]) => `() => ${name}, ($) => ${name} = $`).join(', ')}],`,
    `[${values.map(([name]) => name).join(', ')}],`,
    `[${holders.map(([name]) => name).join(', ')}]${rows([['random', 'the room'], ...lets])}${rows(holders)});`,
  ].join('\n');
  const first = body.start + 1;
  return {
    code: `${written.slice(0, first)}\n${table}${written.slice(first, last)}${bind}\n${written.slice(last)}`,
    ...pass.counts,
  };
}
