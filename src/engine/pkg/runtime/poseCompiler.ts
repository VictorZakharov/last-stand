// Compile once for the native crowd, page and clip baker.
// joints by the indices of `nodes`, its inputs by slots (`PoseNames.inputs`), and its outputs by `outputs`.
//
// Statements, one a line or split by `;`:
//   let up = ramp(k, 0, h - 0.16)          a local (0 at the start of each run)
//   keep yaw = yaw + (aim - yaw) * 0.1     a number the body keeps from frame to frame (0 as it's made)
//   spine.rx += 0.35                        a joint's channel set, or moved by += -= *= (rx ry rz, px py pz, sx sy sz)
//   wingL.turn = (0.2, -0.9 + s, 0.3)      its angles set at once (`rotation.set`), `place` its place, `size` its size
//   chest.size = 1 + sin(t * 1.5) * 0.015  (one value: `setScalar`)
//   out crystal = 1.3 + sin(t * 2.4)       an output the game reads back
//   if (action == attack) { ... } else if (...) { ... } else { ... }
//   legsUpdate(dt, phase, dead)            the leg IK takes the legs over (weight and lean after, 1 by default)
//   legsReset()
// Expressions are JavaScript's, its evaluation order kept so a program's numbers are the hand-written pose's: numbers,
// inputs, locals, `PI`, constants, a joint's channel (`spine.rx`), + - * / ** (unary -), < <= > >= ==, && || (of
// comparisons), `c ? a : b`, and sin, cos, exp, abs, min, max, pow, atan2(y, x), hypot, either (`a ?? b`, an unset
// input NaN), ramp, pulse, bodyPhase(phase[, side]), thighForward(side), hipsTurn() (the leg IK's).
import { Expressions, type CompiledPose, type PoseNames } from './poseExpressions.ts';
import { CHANNELS, OP, type ChannelName } from './poseOps.ts';
export type { CompiledPose, PoseNames } from './poseExpressions.ts';

class Compiler extends Expressions {
  protected statement(): void {
    if (this.is(';')) {
      this.next();
      return;
    }
    const first = this.peek();
    if (first.kind !== 'name') this.fail(first, 'a statement expected');
    if (first.text === 'let') return this.letStatement();
    if (first.text === 'keep') return this.keepStatement();
    if (first.text === 'if') return this.ifStatement();
    if (first.text === 'out') return this.outStatement();
    if (first.text === 'legsUpdate') return this.legsUpdate();
    if (first.text === 'legsReset') {
      this.next();
      this.take('(');
      this.take(')');
      this.emit(OP.legsReset);
      return;
    }
    this.jointStatement();
  }

  private letStatement(): void {
    this.take('let');
    const local = this.name();
    this.take('=');
    this.expression();
    this.emit(OP.setLocal, this.slotOf(local));
  }

  private keepStatement(): void {
    this.take('keep');
    const name = this.name();
    this.take('=');
    if (!this.kept.has(name)) this.kept.set(name, this.kept.size);
    this.expression();
    this.emit(OP.setKept, this.kept.get(name));
  }

  private outStatement(): void {
    this.take('out');
    const output = this.name();
    this.take('=');
    this.expression();
    let index = this.outputs.indexOf(output);
    if (index < 0) index = this.outputs.push(output) - 1;
    this.emit(OP.output, index);
  }

  private legsUpdate(): void {
    this.take('legsUpdate');
    const count = this.arguments();
    if (count < 3 || count > 5) this.fail(this.peek(), 'legsUpdate takes dt, phase, dead[, weight[, lean]]');
    for (let given = count; given < 5; given++) this.emit(OP.const, 1);
    this.emit(OP.legsUpdate);
  }

  private block(): void {
    this.take('{');
    while (!this.is('}')) {
      if (this.peek().kind === 'end') this.fail(this.peek(), "'}' expected");
      this.statement();
    }
    this.take('}');
  }

  private ifStatement(): void {
    this.take('if');
    this.take('(');
    this.expression();
    this.take(')');
    const toElse = this.emit(OP.jumpIfZero);
    this.block();
    const back = this.at;
    while (this.is(';')) this.next();
    if (!this.is('else')) {
      this.at = back;
      this.land(toElse);
      return;
    }
    this.take('else');
    const toEnd = this.emit(OP.jump);
    this.land(toElse);
    if (this.is('if')) this.ifStatement();
    else this.block();
    this.land(toEnd);
  }

  private jointStatement(): void {
    const node = this.nodeOf(this.name());
    this.take('.');
    const member = this.next();
    const which = CHANNELS.indexOf(member.text as ChannelName);
    if (which >= 0) return this.channelStatement(node, which);
    const first = { turn: 0, place: 3, size: 6 }[member.text];
    if (first === undefined) this.fail(member, 'a channel, turn, place or size expected');
    this.take('=');
    this.threeAtOnce(node, first);
  }

  private channelStatement(node: number, channel: number): void {
    const how = this.next().text;
    const moved = { '+=': OP.add, '-=': OP.sub, '*=': OP.mul }[how];
    if (how !== '=' && moved === undefined) this.fail(this.peek(-1), "'=', '+=', '-=' or '*=' expected");
    if (moved !== undefined) this.emit(OP.get, node, channel);
    this.expression();
    if (moved !== undefined) this.emit(moved);
    this.emit(OP.set, node, channel);
  }

  /** `(a, b, c)` or one value for all three, each worked out before any is written (`rotation.set`, `setScalar`). */
  private threeAtOnce(node: number, first: number): void {
    const temps: number[] = [];
    if (this.is('(') && this.tupleAhead()) {
      this.take('(');
      for (let i = 0; i < 3; i++) {
        if (i) this.take(',');
        this.expression();
        temps.push(this.temp());
        this.emit(OP.setLocal, temps[i]);
      }
      this.take(')');
    } else {
      this.expression();
      temps.push(this.temp());
      this.emit(OP.setLocal, temps[0]);
      temps.push(temps[0], temps[0]);
    }
    for (let i = 0; i < 3; i++) {
      this.emit(OP.local, temps[i]);
      this.emit(OP.set, node, first + i);
    }
    this.release(...new Set(temps));
  }

  /** Whether the `(` here opens three values (a comma at its own depth before it closes). */
  private tupleAhead(): boolean {
    let depth = 0;
    for (let i = this.at; i < this.tokens.length; i++) {
      const text = this.tokens[i].text;
      if (text === '(') depth++;
      else if (text === ')' && --depth === 0) return false;
      else if (text === ',' && depth === 1) return true;
    }
    return false;
  }
}

const compiled = new Map<string, CompiledPose>();

/** `text` compiled with these names, once a text (a kind's bodies share their script). */
export function compilePose(text: string, names: PoseNames): CompiledPose {
  const key = `${names.inputs.join(',')}|${JSON.stringify(names.constants)}|${text}`;
  let pose = compiled.get(key);
  if (!pose) {
    pose = new Compiler(text, names).compile();
    compiled.set(key, pose);
  }
  return pose;
}
