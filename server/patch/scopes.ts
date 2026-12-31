// Who declares each name of a script and who reads it, for the closure pass (closures.ts): ESTree in, bindings with
// every use of them out. The bundle is modules' output alone, so `with`, `eval` and `var` in a nested function are
// refused where they'd matter instead of being followed.

/** A parser's node, read loosely. */
export type Node = { type: string; start: number; end: number } & Record<string, any>;

/** One use of a name. */
export interface Use {
  node: Node;
  /** the function it's in, null at the top */
  within: Fn | null;
  written: boolean;
  /** `{ name }`: the use is a property of its own too */
  shorthand: boolean;
  /** called as it stands: `name(...)` */
  called: boolean;
  /** A constructed object's prototype may have to be restored even if nobody passes its constructor around. */
  constructed: boolean;
  /** handed straight to an array's method: `rows.map(name)` */
  handed: boolean;
  /** an argument of any call: `later(name)` */
  given: boolean;
}

/** A declared name. */
export interface Binding {
  name: string;
  kind: 'const' | 'let' | 'var' | 'param' | 'function' | 'class' | 'caught';
  /** where it's declared */
  at: Node;
  /** its declarator, its function or its class */
  by: Node;
  /** the function whose variable it is, null for the script's own */
  owner: Fn | null;
  uses: Use[];
  /** what it can be named in: a block, a function, a loop */
  block: Node;
  /** declared in the head of this loop */
  loop: Node | null;
  shorthand: boolean;
}

/** A function, or a class field's initializer, which runs as one with a `this` of its own. */
export interface Fn {
  node: Node;
  up: Fn | null;
  parent: Node;
  arrow: boolean;
  /** its `this` read in it, or in an arrow function under it */
  self: Node[];
}

type Scope = { up: Scope | null; owner: Fn | null; block: Node; names: Map<string, Binding> };

export const FUNCTIONS = new Set(['ArrowFunctionExpression', 'FunctionExpression', 'FunctionDeclaration']);
const LOOPS = new Set(['ForStatement', 'ForInStatement', 'ForOfStatement']);
/** The arrays' and sets' methods that are done with what they're handed before they return. */
const AT_ONCE = new Set([
  'every', 'filter', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap', 'forEach', 'from', 'map', 'reduce',
  'some', 'sort', 'toSorted', 'traverse', 'replace',
]);

export function children(node: Node): Node[] {
  const out: Node[] = [];
  for (const key in node) {
    const value = node[key];
    if (!value || typeof value !== 'object') continue;
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item.type === 'string') out.push(item);
    } else if (typeof value.type === 'string') out.push(value);
  }
  return out;
}

/** Whether `node` is an argument of a call that's done with it before it returns. */
export const handedOver = (node: Node, parent: Node): boolean => parent.type === 'CallExpression'
  && parent.arguments.includes(node) && parent.callee.type === 'MemberExpression'
  && AT_ONCE.has(parent.callee.property.name);

/** A script's functions and names. */
export class Names {
  readonly bindings: Binding[] = [];
  readonly functions = new Map<Node, Fn>();
  private readonly scopes = new Map<Node, Scope>();
  private readonly program: Node;

  constructor(body: Node) {
    this.program = body;
    const top: Scope = { up: null, owner: null, block: body, names: new Map() };
    this.scopes.set(body, top);
    for (const node of children(body)) this.declareIn(node, body, top, null);
    for (const node of children(body)) this.read(node, body, top, null);
  }

  // --- what's declared -------------------------------------------------------------------------------------------

  private add(scope: Scope, at: Node, kind: Binding['kind'], by: Node, loop: Node | null = null, shorthand = false): void {
    const to = kind === 'var' ? this.functionScope(scope) : scope;
    if (to.names.has(at.name)) return;
    const binding: Binding = { name: at.name, kind, at, by, owner: to.owner, uses: [], block: to.block, loop, shorthand };
    to.names.set(at.name, binding);
    this.bindings.push(binding);
  }

  private functionScope(scope: Scope): Scope {
    while (scope.up && scope.up.owner === scope.owner) scope = scope.up;
    return scope;
  }

  private pattern(node: Node | null, each: (name: Node, shorthand: boolean) => void, shorthand = false): void {
    if (!node) return;
    switch (node.type) {
      case 'Identifier': each(node, shorthand); break;
      case 'AssignmentPattern': this.pattern(node.left, each, shorthand); break;
      case 'ArrayPattern': for (const item of node.elements) this.pattern(item, each); break;
      case 'ObjectPattern': for (const item of node.properties) this.pattern(item, each); break;
      case 'Property': this.pattern(node.value, each, node.shorthand); break;
      case 'RestElement': this.pattern(node.argument, each); break;
      default: // (a member written to: no name of its own)
    }
  }

  private enter(node: Node, scope: Scope, owner: Fn | null): Scope {
    const inner: Scope = { up: scope, owner, block: node, names: new Map() };
    this.scopes.set(node, inner);
    return inner;
  }

  private declareIn(node: Node, parent: Node, scope: Scope, within: Fn | null): void {
    if (FUNCTIONS.has(node.type)) {
      if (node.type === 'FunctionDeclaration') this.add(scope, node.id, 'function', node);
      const fn: Fn = { node, up: within, parent, arrow: node.type === 'ArrowFunctionExpression', self: [] };
      this.functions.set(node, fn);
      const inner = this.enter(node, scope, fn);
      if (node.type === 'FunctionExpression' && node.id) this.add(inner, node.id, 'function', node);
      for (const param of node.params) this.pattern(param, (name, shorthand) => this.add(inner, name, 'param', node, null, shorthand));
      for (const param of node.params) this.declareIn(param, node, inner, fn);
      if (node.body.type !== 'BlockStatement') this.declareIn(node.body, node, inner, fn);
      else for (const child of children(node.body)) this.declareIn(child, node.body, inner, fn);
      return;
    }
    let inner = scope;
    if (node.type === 'ClassDeclaration') this.add(scope, node.id, 'class', node);
    if (node.type === 'ClassExpression' && node.id) this.add(inner = this.enter(node, scope, within), node.id, 'class', node);
    if (node.type === 'PropertyDefinition' && node.value) {
      const fn: Fn = { node, up: within, parent, arrow: false, self: [] };
      this.functions.set(node, fn);
      if (node.computed) this.declareIn(node.key, node, scope, within);
      this.declareIn(node.value, node, this.enter(node, scope, fn), fn);
      return;
    }
    if (node.type === 'BlockStatement' || node.type === 'SwitchStatement' || LOOPS.has(node.type)) inner = this.enter(node, scope, within);
    if (node.type === 'CatchClause') {
      inner = this.enter(node, scope, within);
      this.pattern(node.param, (name) => this.add(inner, name, 'caught', node));
    }
    if (node.type === 'VariableDeclaration') {
      const loop = LOOPS.has(parent.type) && parent.body !== node ? parent : null;
      for (const each of node.declarations) {
        this.pattern(each.id, (name, shorthand) => this.add(scope, name, node.kind, each, loop, shorthand));
      }
    }
    for (const child of children(node)) this.declareIn(child, node, inner, within);
  }

  // --- what's read and written -------------------------------------------------------------------------------------

  private use(node: Node, parent: Node, scope: Scope, within: Fn | null, written: boolean, shorthand = false): void {
    let at: Scope | null = scope;
    while (at && !at.names.has(node.name)) at = at.up;
    const binding = at?.names.get(node.name);
    if (!binding || binding.at === node) return;
    const call = parent.type === 'CallExpression' || parent.type === 'NewExpression';
    binding.uses.push({
      node, within, written, shorthand, called: call && parent.callee === node,
      constructed: parent.type === 'NewExpression' && parent.callee === node,
      handed: handedOver(node, parent), given: call && parent.callee !== node,
    });
  }

  /** What an assignment writes to: names, or members whose own parts are read. */
  private target(node: Node | null, parent: Node, scope: Scope, within: Fn | null, shorthand = false): void {
    if (!node) return;
    switch (node.type) {
      case 'Identifier': this.use(node, parent, scope, within, true, shorthand); break;
      case 'AssignmentPattern':
        this.target(node.left, node, scope, within, shorthand);
        this.read(node.right, node, scope, within);
        break;
      case 'ArrayPattern': for (const item of node.elements) this.target(item, node, scope, within); break;
      case 'ObjectPattern': for (const item of node.properties) this.target(item, node, scope, within); break;
      case 'Property':
        if (node.computed) this.read(node.key, node, scope, within);
        this.target(node.value, node, scope, within, node.shorthand);
        break;
      case 'RestElement': this.target(node.argument, node, scope, within); break;
      default: this.read(node, parent, scope, within);
    }
  }

  /** A declaration's own names aren't uses, its defaults and computed keys are. */
  private declared(node: Node | null, scope: Scope, within: Fn | null): void {
    if (!node) return;
    switch (node.type) {
      case 'AssignmentPattern':
        this.declared(node.left, scope, within);
        this.read(node.right, node, scope, within);
        break;
      case 'ArrayPattern': for (const item of node.elements) this.declared(item, scope, within); break;
      case 'ObjectPattern': for (const item of node.properties) this.declared(item, scope, within); break;
      case 'Property':
        if (node.computed) this.read(node.key, node, scope, within);
        this.declared(node.value, scope, within);
        break;
      case 'RestElement': this.declared(node.argument, scope, within); break;
      default:
    }
  }

  private read(node: Node, parent: Node, scope: Scope, within: Fn | null, shorthand = false): void {
    const inner = this.scopes.get(node) ?? scope;
    if (FUNCTIONS.has(node.type)) {
      const fn = this.functions.get(node)!;
      for (const param of node.params) this.declared(param, inner, fn);
      if (node.body.type !== 'BlockStatement') this.read(node.body, node, inner, fn);
      else for (const child of children(node.body)) this.read(child, node.body, inner, fn);
      return;
    }
    switch (node.type) {
      case 'Identifier': this.use(node, parent, scope, within, false, shorthand); return;
      case 'ThisExpression': {
        let fn = within;
        for (; fn; fn = fn.up) {
          fn.self.push(node);
          if (!fn.arrow) break;
        }
        return;
      }
      case 'Super': throw new Error('A closure under a method that calls its parent');
      case 'MemberExpression':
        if (node.object.type !== 'Super') this.read(node.object, node, scope, within);
        if (node.computed) this.read(node.property, node, scope, within);
        return;
      case 'CallExpression':
        if (node.callee.type !== 'Super') this.read(node.callee, node, scope, within);
        for (const arg of node.arguments) this.read(arg, node, scope, within);
        return;
      case 'Property':
        if (node.computed) this.read(node.key, node, scope, within);
        this.read(node.value, node, scope, within, node.shorthand);
        return;
      case 'MethodDefinition':
        if (node.computed) this.read(node.key, node, scope, within);
        this.read(node.value, node, scope, within);
        return;
      case 'PropertyDefinition':
        if (node.computed) this.read(node.key, node, scope, within);
        if (node.value) this.read(node.value, node, inner, this.functions.get(node)!);
        return;
      case 'LabeledStatement': this.read(node.body, node, scope, within); return;
      case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
      case 'CatchClause':
        this.declared(node.param, inner, within);
        this.read(node.body, node, inner, within);
        return;
      case 'VariableDeclarator':
        this.declared(node.id, scope, within);
        if (node.init) this.read(node.init, node, scope, within);
        return;
      case 'AssignmentExpression':
        this.target(node.left, node, scope, within);
        // (`x += 1` reads it too, by the same edit)
        this.read(node.right, node, scope, within);
        return;
      case 'UpdateExpression': this.target(node.argument, node, scope, within); return;
      case 'ForInStatement': case 'ForOfStatement':
        if (node.left.type === 'VariableDeclaration') this.read(node.left, node, inner, within);
        else this.target(node.left, node, inner, within);
        this.read(node.right, node, inner, within);
        this.read(node.body, node, inner, within);
        return;
      case 'ClassDeclaration': case 'ClassExpression':
        if (node.superClass) this.read(node.superClass, node, inner, within);
        this.read(node.body, node, inner, within);
        return;
      default: for (const child of children(node)) this.read(child, node, inner, within);
    }
  }

  /** The names declared by the script itself. */
  get top(): Map<string, Binding> { return this.scopes.get(this.program)!.names; }
}
