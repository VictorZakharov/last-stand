// Pose language token stream, stack slots and expression code generation.
import { lex, type Token } from './poseLexer.ts';
import { BODY_SIDE, CHANNELS, OP, OP_NUMBERS, type ChannelName } from './poseOps.ts';

/** What a script's names mean: its input slots in order, and named constants (an action's number). */
export interface PoseNames {
  inputs: readonly string[];
  constants: Readonly<Record<string, number>>;
}

/** A compiled pose: its instructions on the wire, the joints and outputs they name by index, whether it walks. */
export interface CompiledPose {
  numbers: Float64Array;
  nodes: readonly string[];
  outputs: readonly string[];
  /** how many numbers each body keeps from run to run */
  kept: number;
  walks: boolean;
}

const LEG_OPS: readonly number[] = [OP.legsUpdate, OP.legsReset, OP.legsBodyPhase, OP.legsThighForward, OP.legsHipsTurn];

/** Compiles one script: a token at a time, each expression's instructions pushing its value. */
export abstract class Expressions {
  protected abstract statement(): void;
  protected readonly tokens: Token[];
  protected at = 0;
  protected readonly ops: number[] = [];
  protected readonly locals = new Map<string, number>();
  protected readonly kept = new Map<string, number>();
  protected readonly free: number[] = [];
  protected slots = 0;
  protected readonly nodes: string[] = [];
  protected readonly outputs: string[] = [];

  protected readonly names: PoseNames;
  constructor(text: string, names: PoseNames) {
    this.names = names;
    this.tokens = lex(text);
    // (a kept number is read before the line that keeps it, on its first run 0: every one is known from the start)
    this.tokens.forEach((token, i) => {
      const name = this.tokens[i + 1];
      if (token.text === 'keep' && name?.kind === 'name' && !this.kept.has(name.text)) {
        this.kept.set(name.text, this.kept.size);
      }
    });
  }

  compile(): CompiledPose {
    while (this.peek().kind !== 'end') this.statement();
    const numbers = Float64Array.from(this.ops);
    const walks = this.codes().some((code) => LEG_OPS.includes(code));
    return { numbers, nodes: this.nodes, outputs: this.outputs, kept: this.kept.size, walks };
  }

  protected codes(): number[] {
    const codes: number[] = [];
    for (let i = 0; i < this.ops.length; i += OP_NUMBERS) codes.push(this.ops[i]);
    return codes;
  }

  // ---- words

  protected peek(ahead = 0): Token {
    return this.tokens[Math.min(this.at + ahead, this.tokens.length - 1)];
  }

  protected next(): Token {
    const token = this.peek();
    this.at++;
    return token;
  }

  protected is(text: string): boolean {
    const token = this.peek();
    return token.kind !== 'number' && token.text === text;
  }

  protected take(text: string): void {
    const token = this.next();
    if (token.text !== text || token.kind === 'number') this.fail(token, `'${text}' expected`);
  }

  protected name(): string {
    const token = this.next();
    if (token.kind !== 'name') this.fail(token, 'a name expected');
    return token.text;
  }

  protected fail(token: Token, why: string): never {
    throw new Error(`pose script, line ${token.line}, at '${token.text}': ${why}`);
  }

  // ---- instructions

  protected emit(code: number, a = 0, b = 0): number {
    this.ops.push(code, a, b);
    return this.ops.length / OP_NUMBERS - 1;
  }

  /** The next instruction's index, where a jump lands. */
  protected here(): number {
    return this.ops.length / OP_NUMBERS;
  }

  protected land(jump: number): void {
    this.ops[jump * OP_NUMBERS + 1] = this.here();
  }

  protected slotOf(local: string): number {
    let slot = this.locals.get(local);
    if (slot === undefined) {
      slot = this.slots++;
      this.locals.set(local, slot);
    }
    return slot;
  }

  protected temp(): number {
    return this.free.pop() ?? this.slots++;
  }

  protected release(...temps: number[]): void {
    this.free.push(...temps);
  }

  protected nodeOf(name: string): number {
    let index = this.nodes.indexOf(name);
    if (index < 0) index = this.nodes.push(name) - 1;
    return index;
  }

  // ---- expressions, by JavaScript's precedence

  protected expression(): void {
    this.logicalOr();
    if (!this.is('?')) return;
    this.next();
    const toOther = this.emit(OP.jumpIfZero);
    this.expression();
    this.take(':');
    const toEnd = this.emit(OP.jump);
    this.land(toOther);
    this.expression();
    this.land(toEnd);
  }

  protected logicalOr(): void {
    this.logicalAnd();
    while (this.is('||')) {
      this.next();
      this.logicalAnd();
      this.emit(OP.max);
    }
  }

  protected logicalAnd(): void {
    this.comparison();
    while (this.is('&&')) {
      this.next();
      this.comparison();
      this.emit(OP.min);
    }
  }

  protected comparison(): void {
    this.additive();
    const code = { '<': OP.less, '<=': OP.lessOrEqual, '>': OP.greater, '>=': OP.greaterOrEqual, '==': OP.equal }[
      this.peek().text
    ];
    if (code === undefined || this.peek().kind !== 'mark') return;
    this.next();
    this.additive();
    this.emit(code);
  }

  protected additive(): void {
    this.multiplicative();
    while (this.is('+') || this.is('-')) {
      const code = this.next().text === '+' ? OP.add : OP.sub;
      this.multiplicative();
      this.emit(code);
    }
  }

  protected multiplicative(): void {
    this.unary();
    while (this.is('*') || this.is('/')) {
      const code = this.next().text === '*' ? OP.mul : OP.div;
      this.unary();
      this.emit(code);
    }
  }

  protected unary(): void {
    if (!this.is('-')) return this.power();
    this.next();
    // (a literal's minus is its own: `-0.7` is the number, as JavaScript reads it)
    const token = this.peek();
    if (token.kind === 'number' && this.peek(1).text !== '**') {
      this.next();
      this.emit(OP.const, -token.value);
      return;
    }
    this.unary();
    this.emit(OP.neg);
  }

  protected power(): void {
    this.primary();
    if (!this.is('**')) return;
    this.next();
    this.unary();
    this.emit(OP.pow);
  }

  protected primary(): void {
    const token = this.next();
    if (token.kind === 'number') {
      this.emit(OP.const, token.value);
      return;
    }
    if (token.text === '(') {
      this.expression();
      this.take(')');
      return;
    }
    if (token.kind !== 'name') this.fail(token, 'a value expected');
    if (this.is('(')) return this.call(token);
    if (this.is('.')) {
      this.next();
      const channel = CHANNELS.indexOf(this.next().text as ChannelName);
      if (channel < 0) this.fail(this.peek(-1), 'a channel expected');
      this.emit(OP.get, this.nodeOf(token.text), channel);
      return;
    }
    if (token.text === 'PI') {
      this.emit(OP.const, Math.PI);
      return;
    }
    const input = this.names.inputs.indexOf(token.text);
    if (input >= 0) {
      this.emit(OP.input, input);
      return;
    }
    const local = this.locals.get(token.text);
    if (local !== undefined) {
      this.emit(OP.local, local);
      return;
    }
    const kept = this.kept.get(token.text);
    if (kept !== undefined) {
      this.emit(OP.kept, kept);
      return;
    }
    const constant = this.names.constants[token.text];
    if (constant === undefined) this.fail(token, 'no input, local or constant of that name');
    this.emit(OP.const, constant);
  }

  /** The arguments of a call, each pushed in turn: how many. */
  protected arguments(): number {
    this.take('(');
    let count = 0;
    while (!this.is(')')) {
      if (count) this.take(',');
      this.expression();
      count++;
    }
    this.take(')');
    return count;
  }

  /** A number written as itself (a side), not worked out. */
  protected literal(): number {
    const token = this.next();
    if (token.kind !== 'number') this.fail(token, 'a number expected');
    return token.value;
  }

  protected call(fn: Token): void {
    const simple: Record<string, [number, number]> = {
      sin: [1, OP.sin], cos: [1, OP.cos], exp: [1, OP.exp], abs: [1, OP.abs],
      min: [2, OP.min], max: [2, OP.max], pow: [2, OP.pow], either: [2, OP.orIfNaN],
      atan2: [2, OP.atan2], hypot: [2, OP.hypot],
    };
    const known = simple[fn.text];
    if (known) {
      if (this.arguments() !== known[0]) this.fail(fn, `${fn.text} takes ${known[0]}`);
      this.emit(known[1]);
      return;
    }
    if (fn.text === 'ramp' || fn.text === 'pulse') return this.shareCall(fn);
    if (fn.text === 'bodyPhase') {
      this.take('(');
      this.expression();
      let side = BODY_SIDE;
      if (this.is(',')) {
        this.next();
        side = this.literal();
      }
      this.take(')');
      this.emit(OP.legsBodyPhase, side);
      return;
    }
    if (fn.text === 'thighForward') {
      this.take('(');
      const side = this.literal();
      this.take(')');
      this.emit(OP.legsThighForward, side);
      return;
    }
    if (fn.text === 'hipsTurn') {
      this.take('(');
      this.take(')');
      this.emit(OP.legsHipsTurn);
      return;
    }
    this.fail(fn, 'no function of that name');
  }

  /** `ramp(t, a, b)` and `pulse(t, a, b)` as `rig.ts` has them, each argument worked out once. */
  protected shareCall(fn: Token): void {
    this.take('(');
    const [t, a, b] = [this.temp(), this.temp(), this.temp()];
    for (const [i, slot] of [t, a, b].entries()) {
      if (i) this.take(',');
      this.expression();
      this.emit(OP.setLocal, slot);
    }
    this.take(')');
    // (t - a) / (b - a)
    const share = (): void => {
      this.emit(OP.local, t);
      this.emit(OP.local, a);
      this.emit(OP.sub);
      this.emit(OP.local, b);
      this.emit(OP.local, a);
      this.emit(OP.sub);
      this.emit(OP.div);
    };
    if (fn.text === 'ramp') {
      // Math.min(1, Math.max(0, share))
      this.emit(OP.const, 1);
      this.emit(OP.const, 0);
      share();
      this.emit(OP.max);
      this.emit(OP.min);
    } else {
      // t <= a || t >= b ? 0 : Math.sin(share * Math.PI)
      this.emit(OP.local, t);
      this.emit(OP.local, a);
      this.emit(OP.lessOrEqual);
      this.emit(OP.local, t);
      this.emit(OP.local, b);
      this.emit(OP.greaterOrEqual);
      this.emit(OP.max);
      const toSine = this.emit(OP.jumpIfZero);
      this.emit(OP.const, 0);
      const toEnd = this.emit(OP.jump);
      this.land(toSine);
      share();
      this.emit(OP.const, Math.PI);
      this.emit(OP.mul);
      this.emit(OP.sin);
      this.land(toEnd);
    }
    this.release(t, a, b);
  }
}
