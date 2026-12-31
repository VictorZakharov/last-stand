// The live fight as plain rows, and made again from them. Its arena is built from the run's own start, so both sides
// hold the same objects in the same order: those are named by number, and only what changed in them is written. What
// the fight made since is written whole, a row an object. A foe's body is built again by its kind with its combat contacts.
// Closures are written as closures.ts made them, by number with what they hold.
//
// A row can only name what this file knows how to make again. Anything else is a `problem`: the save is refused, the
// last good one stays, and the tests fail on it.
import { Geometry, InstancedMesh, Material, Mesh, Node, Texture } from '../../src/engine/api/index.ts';
import { WatchedEuler, WatchedQuat, WatchedVec3 } from '../../src/engine/api/scene/watched.ts';
import type { Model } from '../../src/types';
import { Fields } from './pack.ts';
import { Wall } from '../../src/world/wall.ts';

type Thing = object;
type Made = ((...args: unknown[]) => unknown) & { held?: unknown[] };
/** a value in a row: a plain one as it is, `[]` undefined, `[i]` row `i`, `[i, part]` a part of the body or the node
 *  that row makes, `[-1 - n]` the arena's own thing `n`, `['NaN']` a number JSON has no word for, `['g']` a shape
 *  made in the fight, which is only drawn */
export type Cell = null | boolean | number | string | Cell[];
export interface Frozen<Row = Cell[]> {
  /** each class and its fields, once: its constructor's cell (0 a plain object), then the names */
  shapes: Cell[][];
  rows: Row[];
  /** the arena's own things that changed: a number, then what each holds now */
  changed: Cell[][];
  /** the modules' variables */
  lets: Cell[];
  /** each weak map's or set's entries: its place among the holders, then keys (and a map's values) */
  weak: Cell[][];
}

let makeClosure: (id: number, ...held: unknown[]) => Made;
let lets: (() => unknown)[] = [];
let values: Thing[] = [];
let holders: Thing[] = [];
let names: string[][] = [];

/** Told by the build what closures.ts found: what makes each closure, a reader and a writer for each module's variable,
 *  what the modules name, and those of them that hold state (and their names, for a check). */
export function bindFight(make: typeof makeClosure, variables: (() => unknown)[], named: Thing[], holding: Thing[], ...said: string[][]): void {
  makeClosure = make;
  lets = variables;
  values = named;
  holders = holding;
  names = said;
  holders.forEach(track);
}

// --- what both sides already have -------------------------------------------------------------------------------------

const isThing = (value: unknown): value is Thing => (typeof value === 'object' && value !== null) || typeof value === 'function';
/** What can't be listed: its entries are found from what else there is. */
const isWeak = (thing: Thing): thing is WeakMap<Thing, unknown> | WeakSet<Thing> => thing instanceof WeakMap || thing instanceof WeakSet;
// A key can occur in several weak collections. Index writes once instead of probing every collection for
// every reachable object at every checkpoint. Keep no strong keys. A deleted entry is checked before use.
type Weak = WeakMap<Thing, unknown> | WeakSet<Thing>;
const weakKeys = new WeakMap<Thing, number[]>();
const weakHolders: number[] = [];
function remember(key: Thing, at: number): void {
  const list = weakKeys.get(key);
  if (!list) weakKeys.set(key, [at]);
  else if (!list.includes(at)) {
    list.push(at);
    list.sort((a, b) => a - b);
  }
}

function track(map: Thing, at: number): void {
  if (!isWeak(map)) return;
  weakHolders.push(at);
  if (map instanceof WeakMap) {
    map.set = (key, value) => {
      remember(key, at);
      return WeakMap.prototype.set.call(map, key, value);
    };
  } else {
    map.add = key => {
      remember(key, at);
      return WeakSet.prototype.add.call(map, key);
    };
  }
}

/** What's only drawn, or read as it was made. */
const isLook = (thing: Thing): boolean => thing instanceof Geometry || thing instanceof Material || thing instanceof Texture;
const isPlace = (thing: Thing): thing is WatchedVec3 | WatchedQuat | WatchedEuler =>
  thing instanceof WatchedVec3 || thing instanceof WatchedQuat || thing instanceof WatchedEuler;

/** What `thing` holds, in an order both sides agree on. */
function holds(thing: Thing): unknown[] {
  if (typeof thing === 'function') return (thing as Made).held ?? [];
  if (Array.isArray(thing)) return thing;
  if (thing instanceof Map) {
    const values: unknown[] = [];
    for (const [key, value] of thing) values.push(key, value);
    return values;
  }
  if (thing instanceof Set) return [...thing];
  if (thing instanceof WatchedVec3) return [thing.x, thing.y, thing.z];
  if (thing instanceof WatchedQuat) return [thing.x, thing.y, thing.z, thing.w];
  if (thing instanceof WatchedEuler) return [thing.x, thing.y, thing.z, thing.order];
  if (ArrayBuffer.isView(thing) || isLook(thing)) return [];
  return Object.values(thing);
}

/** The arena's own things by number. */
let numberOf = new WeakMap<Thing, number>();
let things: Thing[] = [];
/** A thing the fight may write to, as it was: what it held, and by what names. */
interface Was { thing: Thing; at: number; was: unknown[]; keys: string[] }
/** Of the arena's, those the fight may write to. */
let kept: Was[] = [];
/** The nodes among them that move, an AI hero's (made as the run is set to begin): nothing else of the arena does. */
let moving: { node: Node; at: number; was: Place }[] = [];
const moves = (node: Node | null): boolean => !!node && (node.userData.mover === true || moves(node.parent));

/** Where each of the arena's own things was found, for a check to report. */
const arenaNames = new WeakMap<Thing, string>();

/** The names of what a thing holds, one list for all that hold the same (none for a list, a map or a place). */
const keyLists = new Map<string, string[]>();
const NO_KEYS: string[] = [];
function keysOf(thing: Thing): string[] {
  if (Array.isArray(thing) || isPlace(thing) || thing instanceof Map || thing instanceof Set) return NO_KEYS;
  const keys = Object.keys(thing), text = keys.join();
  let list = keyLists.get(text);
  if (!list) keyLists.set(text, list = keys);
  return list;
}

/** Everything there is once the arena stands and the run is set to begin, named. In slices, for a load that has a
 *  tick's time at a time. */
export function* nameArena(slice = 6000): Generator<void> {
  numberOf = new WeakMap();
  things = [];
  kept = [];
  moving = [];
  bodies = new WeakMap();
  records = new WeakMap();
  priorSize = 0;
  rowHint = new WeakMap();
  arrayRows = new WeakMap();
  const waiting: unknown[] = [...values, ...holders];
  for (let i = 0; i < lets.length; i += 2) waiting.push(lets[i]());
  for (let done = 0; waiting.length; done++) {
    // Count repeated references too. A continue at a boundary used to skip an entire yield.
    if (done && done % slice === 0) yield;
    const thing = waiting.pop();
    if (!isThing(thing) || numberOf.has(thing)) continue;
    numberOf.set(thing, things.length);
    things.push(thing);
    // (a node's place is in its own fields, and its owner leads back to it)
    if (isPlace(thing)) continue;
    if (thing instanceof Node && moves(thing)) moving.push({ node: thing, at: things.length - 1, was: placed(thing) });
    for (const held of holds(thing)) if (isThing(held)) waiting.push(held);
  }
  yield;
  const seen = new Set<Thing>(), state: unknown[] = [...holders];
  for (let i = 0; i < lets.length; i += 2) state.push(lets[i]());
  const from = names.length ? new Map<unknown, string>(state.map((thing, i) => [thing, [...names[1], ...names[0]][i]])) : null;
  for (let done = 0; state.length; done++) {
    if (done && done % slice === 0) yield;
    const thing = state.pop();
    if (!isThing(thing) || seen.has(thing)) continue;
    seen.add(thing);
    if (from) {
      const keys = Array.isArray(thing) || isPlace(thing) ? null : Object.keys(thing);
      holds(thing).forEach((held, i) => {
        if (isThing(held) && !from.has(held)) from.set(held, `${from.get(thing)}.${keys?.[i] ?? i}`);
      });
      arenaNames.set(thing, from.get(thing)!);
    }
    // (a cast marks the wall's parts as it passes them, and no later one reads the marks: 23,000 of the forest's 24,000)
    if (isWeak(thing) || thing instanceof Wall || thing instanceof Node || isLook(thing) || ArrayBuffer.isView(thing)) continue;
    const was = [...holds(thing)];
    if (typeof thing !== 'function') {
      kept.push({ thing, at: numberOf.get(thing)!, was, keys: keysOf(thing) });
      // Include entries already present when the modules finished loading, before bindFight.
      for (const at of weakHolders) if ((holders[at] as Weak).has(thing)) remember(thing, at);
    }
    if (!isPlace(thing)) state.push(...was);
  }
  yield;
}

/** A foe's body as it was built: everything it's made of, by number. */
interface Body { kind: string; parts: Thing[]; nodes: { node: Node; was: Place }[]; kept: Was[] }
let bodies = new WeakMap<Thing, Body>();
const partOf = new WeakMap<Thing, [Thing, number]>();
const placesOf = (node: Node) => [node.position, node.quaternion, node.rotation, node.scale];

/** `model` named, just built as `kind`. */
export function nameBody(kind: string, model: Model): Model {
  const body: Body = { kind, parts: [], nodes: [], kept: [] };
  if (model.pose) throw Error('A server body cannot have a pose program: ' + kind);
  const waiting: unknown[] = [model];
  const name = (thing: Thing): number => {
    partOf.set(thing, [model, body.parts.length]);
    return body.parts.push(thing) - 1;
  };
  while (waiting.length) {
    const thing = waiting.pop();
    if (!isThing(thing) || partOf.has(thing) || numberOf.has(thing)) continue;
    const at = name(thing);
    if (thing instanceof Node) {
      placesOf(thing).forEach(name);
      body.nodes.push({ node: thing, was: placed(thing) });
      waiting.push(thing.userData, thing.parent, ...thing.children);
      if (thing instanceof Mesh) waiting.push(thing.geometry, thing.material);
      continue;
    }
    if (isLook(thing) || ArrayBuffer.isView(thing) || isPlace(thing)) continue;
    const was = [...holds(thing)];
    if (typeof thing !== 'function') body.kept.push({ thing, at, was, keys: keysOf(thing) });
    waiting.push(...was);
  }
  bodies.set(model, body);
  return model;
}

/** Where a node stands, its turn (the side of it written last), its size, and whether it shows. */
type Place = (number | string | boolean)[][];
function placed(node: Node): Place {
  const { position: p, quaternion: q, rotation: r, scale: s } = node;
  const turn = r.stale ? [q.x, q.y, q.z, q.w] : r.order === 'XYZ' ? [r.x, r.y, r.z] : [r.x, r.y, r.z, r.order];
  return [[p.x, p.y, p.z], turn, [s.x, s.y, s.z], [node.visible]];
}
/** Where one just made stands. */
const UNMOVED: Place = [[0, 0, 0], [0, 0, 0], [1, 1, 1], [true]];

function place(node: Node, part: number, to: unknown[]): void {
  const [a, b, c, d] = to as [number, number, number, number | Node['rotation']['order'] | undefined];
  if (part === 0) node.position.set(a, b, c);
  else if (part === 2) node.scale.set(a, b, c);
  else if (part === 3) node.visible = to[0] as boolean;
  else if (typeof d === 'number') node.quaternion.set(a, b, c, d);
  else node.rotation.set(a, b, c, d ?? 'XYZ');
}

// Most captures see the same field names in the same order. Check that order without making
// another keys array for each record. An inherited field cannot replace a deleted own field.
function sameKeys(thing: Thing, keys: readonly string[]): boolean {
  let at = 0;
  for (const key in thing) {
    if (Object.hasOwn(thing, key) && keys[at++] !== key) return false;
  }
  return at === keys.length;
}

function same(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}

/** How many of the arena's things a save looks through, and where each was found, for a check to report. */
export const watched = (): string[] => kept.map(({ thing }) => arenaNames.get(thing) ?? '');
/** Where the arena's own thing `number` was found, for a check to report. */
export const nameOf = (number: number): string | undefined => arenaNames.get(things[number]);
export const thingOf = (number: number): object => things[number];

// --- the fight written down ----------------------------------------------------------------------------------------------

const PLAIN = 0;
const ARRAYS = [Float32Array, Float64Array, Int8Array, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array] as const;

// Encoded records outlive a save only while the fight itself still holds the object. No reference to
// another live object goes in a record, only its number in the current traversal.
interface RecordState { keys: string[]; id: number; signature: string; fields: Fields | Cell[] }
let records = new WeakMap<Thing, RecordState>();
// The last traversal's index is only a hint. A hit must point at this very object in the
// current queue. Neither table keeps dead combat objects alive between captures.
let rowHint = new WeakMap<Thing, number>();
let arrayRows = new WeakMap<Thing, Cell[]>();
// Size the two work lists from the last fight snapshot. Never keep the queue itself alive.
let priorSize = 0;
const missing: Cell[] = [];
const links: Cell[][] = [], arenaLinks: Cell[][] = [];

class Freezer {
  readonly out: Frozen<Cell[] | Fields> = {
    shapes: [], rows: new Array(priorSize), changed: [], lets: [], weak: [],
  };
  readonly problems: string[] = [];
  private readonly queue: Thing[] = new Array(priorSize);
  private queued = 0;
  private written = 0;
  private readonly shapeOf = new Map<string, number>();
  private readonly recent: RecordState[] = [];
  /** what each thing was met in, for a problem's report */
  private readonly from = new Map<Thing, string>();
  private at = '';

  cell(value: unknown): Cell {
    if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0) ? value : [Object.is(value, -0) ? '-0' : String(value)];
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
    if (value === undefined) return missing;
    if (!isThing(value)) {
      this.problems.push(`${this.at}: a ${typeof value}`);
      return null;
    }
    const number = numberOf.get(value);
    if (number !== undefined) return arenaLinks[number] ??= [-1 - number];
    const part = partOf.get(value);
    if (part) return [this.row(part[0]), part[1]];
    if (value instanceof Geometry) return ['g'];
    if (isPlace(value)) {
      const { node } = value.owner as unknown as { node: Node };
      return [this.row(node), placesOf(node).indexOf(value)];
    }
    const id = this.row(value);
    return links[id] ??= [id];
  }

  private cells(list: readonly unknown[]): Cell[] {
    const out: Cell[] = new Array(list.length);
    for (let i = 0; i < list.length; i++) out[i] = this.cell(list[i]);
    return out;
  }

  private row(thing: Thing): number {
    const prior = rowHint.get(thing);
    if (prior !== undefined && this.queue[prior] === thing) return prior;
    const row = this.queued++;
    if (row !== prior) rowHint.set(thing, row);
    this.queue[row] = thing;
    if (names.length) this.from.set(thing, this.at);
    return row;
  }

  /** Everything met and not yet written, written. */
  private drain(): void {
    while (this.written < this.queued) {
      const i = this.written++;
      const thing = this.queue[i];
      if (names.length) this.at = `${this.from.get(thing)} > ${(thing as { constructor?: { name: string } }).constructor?.name}`;
      this.out.rows[i] = this.write(thing);
    }
  }

  private write(thing: Thing): Cell[] | Fields {
    if (typeof thing === 'function') {
      const { held } = thing as Made;
      if (!held) this.problems.push(`${this.at}: a closure with no maker: ${String(thing).slice(0, 80)}`);
      const row: Cell[] = ['f'];
      if (held) for (let i = 0; i < held.length; i++) row.push(this.cell(held[i]));
      return row;
    }
    const body = bodies.get(thing);
    if (body) return this.writeBody(body);
    if (Array.isArray(thing)) {
      let row = arrayRows.get(thing);
      if (!row) {
        row = ['a'];
        arrayRows.set(thing, row);
      }
      if (row.length !== thing.length + 1) row.length = thing.length + 1;
      for (let i = 0; i < thing.length; i++) row[i + 1] = this.cell(thing[i]);
      return row;
    }
    // Most dynamic rows are plain combat records. They need no class dispatch.
    const proto = Object.getPrototypeOf(thing) as { constructor: Thing } | null;
    if (proto === Object.prototype) return this.writeFields(thing, PLAIN);
    if (thing instanceof Map) {
      const row: Cell[] = ['m'];
      for (const [key, value] of thing) row.push(this.cell(key), this.cell(value));
      return row;
    }
    if (thing instanceof Set) {
      const row: Cell[] = ['s'];
      for (const value of thing) row.push(this.cell(value));
      return row;
    }
    if (thing instanceof Node) return this.writeNode(thing);
    if (isLook(thing)) return this.writeLook(thing);
    if (ArrayBuffer.isView(thing)) {
      const type = ARRAYS.findIndex((each) => thing instanceof each);
      if (type < 0) this.problems.push(`${this.at}: an array of a kind not kept`);
      return ['t', type, ...this.cells([...thing as Float32Array])];
    }
    const id = proto ? numberOf.get(proto.constructor) : undefined;
    if (id === undefined || isWeak(thing)) this.problems.push(`${this.at}: no way to make one again`);
    // Constructor zero is distinct from a record with Object.prototype.
    return this.writeFields(thing, -1 - (id ?? 0));
  }

  /** A material or a texture is never drawn here: its class, and the uniforms its owner writes to. */
  private writeLook(look: Thing): Cell[] {
    const made = this.cell(look.constructor);
    return 'uniforms' in look ? ['l', made, this.cell(look.uniforms)] : ['l', made];
  }

  private writeFields(thing: Thing, type: number): Fields | Cell[] {
    let state = records.get(thing);
    if (!state || type !== state.id || !sameKeys(thing, state.keys)) {
      const keys = Object.keys(thing);
      // Tiny records (vectors, handles) consist mostly of links and doubles. They already fit
      // the short-list header, so an extra bitmap there would only make the save larger.
      const fields = keys.length < 12 ? new Array<Cell>(keys.length + 1) : new Fields(keys.length);
      // New foes arrive in packs. Share the ordered names and signature for the same layout,
      // never the mutable fields. A different order or constructor is a different shape.
      const last = this.recent[keys.length];
      state = last && last.id === type && same(keys, last.keys)
        ? { keys: last.keys, id: type, signature: last.signature, fields }
        : { keys, id: type, signature: type + JSON.stringify(keys), fields };
      records.set(thing, state);
    }
    const { keys, signature, fields } = state;
    this.recent[keys.length] = state;
    let shape = this.shapeOf.get(signature);
    if (shape === undefined) {
      this.shapeOf.set(signature, shape = this.out.shapes.length);
      this.out.shapes.push([type === PLAIN ? PLAIN : [type], ...keys]);
    }
    const source = thing as Record<string, unknown>;
    if (Array.isArray(fields)) {
      fields[0] = shape;
      for (let i = 0; i < keys.length; i++) {
        const cell = this.cell(source[keys[i]]);
        if (fields[i + 1] !== cell) fields[i + 1] = cell;
      }
      return fields;
    }
    fields.begin(shape);
    for (let i = 0; i < keys.length; i++) fields.set(i, this.cell(source[keys[i]]));
    fields.finish();
    return fields;
  }

  /** A node, or a mesh with what it's drawn by. One drawn many times over is its room for them: where each lies is
   *  drawn alone. */
  private writeNode(node: Node): Cell[] {
    const mesh = node instanceof Mesh, many = node instanceof InstancedMesh;
    if (![Node, Mesh, InstancedMesh].includes(node.constructor as typeof Node)) {
      this.problems.push(`${this.at}: a ${node.type} of the fight's own`);
    }
    return ['n', this.moved(node, UNMOVED) ?? 0, node.name, this.cell(node.parent), this.cell(node.userData),
      ...(mesh ? [this.cell(node.geometry), this.cell(node.material)] : []),
      ...(many ? [node.instanceMatrix.count] : [])];
  }

  /** A body: its kind, its parts that changed, the nodes that moved, and where it hangs. */
  private writeBody(body: Body): Cell[] {
    const model = body.parts[0] as Model, root = model.root;
    const parts: Cell[] = [], nodes: Cell[] = [];
    // (what one the pass left as it was holds is out of sight, and so out of the save)
    for (let i = 0; i < body.parts.length; i++) {
      const part = body.parts[i];
      if (typeof part !== 'function' || (part as Made).held) continue;
      this.problems.push(`${body.kind}: a function that doesn't say what it holds: ${String(part).slice(0, 80)}`);
    }
    for (let i = 0; i < body.kept.length; i++) {
      const was = body.kept[i];
      const now = this.content(was);
      if (now) parts.push(was.at, now);
    }
    for (let i = 0; i < body.nodes.length; i++) {
      const { node, was } = body.nodes[i];
      const now = this.moved(node, was);
      if (now) nodes.push(i, now);
    }
    return ['b', body.kind, this.cell(root.parent), parts, nodes];
  }

  /** How a node stands otherwise than it did: which parts (a bit each), then their numbers. */
  private moved(node: Node, was: Place): Cell[] | null {
    // Compare components in place. Only changed nodes need storage. Reading a stale Euler angle
    // would overwrite its quaternion, so compare the same side as placed() did at construction.
    const { position: p, rotation: r, scale: s } = node;
    const [pos, turn, size, shown] = was;
    const moved = !Object.is(p.x, pos[0]) || !Object.is(p.y, pos[1]) || !Object.is(p.z, pos[2]);
    const scaled = !Object.is(s.x, size[0]) || !Object.is(s.y, size[1]) || !Object.is(s.z, size[2]);
    const q = r.stale ? node.quaternion : null;
    const angle = q ?? r, length = q || r.order !== 'XYZ' ? 4 : 3;
    const fourth = q ? q.w : r.order;
    const turned = turn.length !== length || (length === 4 && !Object.is(fourth, turn[3]))
      || !Object.is(angle.x, turn[0]) || !Object.is(angle.y, turn[1]) || !Object.is(angle.z, turn[2]);
    const bits = (moved ? 1 : 0) | (turned ? 2 : 0) | (scaled ? 4 : 0) | (node.visible !== shown[0] ? 8 : 0);
    if (!bits) return null;
    const out: Cell[] = [bits];
    if (moved) out.push(this.cell(p.x), this.cell(p.y), this.cell(p.z));
    if (turned) {
      out.push(length, this.cell(angle.x), this.cell(angle.y), this.cell(angle.z));
      if (length === 4) out.push(this.cell(fourth));
    }
    if (scaled) out.push(this.cell(s.x), this.cell(s.y), this.cell(s.z));
    if (bits & 8) out.push(node.visible);
    return out;
  }

  /** What a thing the other side has too holds otherwise than it did: a place and its cell each, a list's length
   *  first. Whole where its names changed, or for a map, a set or a place. */
  private content({ thing, was, keys }: Was): Cell[] | null {
    // Stable body records dominate. Check their fields without allocating a values
    // array or joining the same names on every save. A new key or order still
    // needs the full shape, even when a value happened to stay the same.
    if (keys !== NO_KEYS) {
      const fields = thing as Record<string, unknown>;
      if (!sameKeys(fields, keys)) return [Object.keys(fields), ...this.cells(Object.values(fields))];
      let changed: Cell[] | null = null;
      for (let i = 0; i < keys.length; i++) {
        const value = fields[keys[i]];
        if (!Object.is(value, was[i])) (changed ??= []).push(i, this.cell(value));
      }
      return changed;
    }
    const now = holds(thing);
    if (same(now, was)) return null;
    if (thing instanceof Map || thing instanceof Set || isPlace(thing)) return this.cells(now);
    const out: Cell[] = Array.isArray(thing) ? [now.length] : [];
    for (let i = 0; i < now.length; i++) if (i >= was.length || !Object.is(now[i], was[i])) out.push(i, this.cell(now[i]));
    return out;
  }

  run(): Frozen<Cell[] | Fields> {
    const { out } = this;
    const say = (list: string[] | undefined, i: number) => { if (list) this.at = list[i]; };
    for (let i = 0; i < lets.length; i += 2) {
      say(names[0], i / 2);
      out.lets.push(this.cell(lets[i]()));
    }
    for (let i = 0; i < kept.length; i++) {
      const was = kept[i];
      if (names.length) this.at = arenaNames.get(was.thing)!;
      const now = this.content(was);
      if (now) { now.unshift(was.at); out.changed.push(now); }
    }
    for (let i = 0; i < moving.length; i++) {
      const { node, at, was } = moving[i];
      const now = this.moved(node, was);
      if (now) { now.unshift(at); out.changed.push(now); }
    }
    this.drain();
    this.writeWeak();
    out.rows.length = this.queued;
    priorSize = this.queued;
    return out;
  }

  /** The weak maps' and sets' entries for what the fight holds, which may bring more of them. */
  private writeWeak(): void {
    const rows: Cell[][] = [];
    // Drain immediately, in key then holder order. A weak value may itself bring another key into reach.
    for (let i = -kept.length; i < this.queued; i++) {
      const key = i < 0 ? kept[kept.length + i].thing : this.queue[i];
      const list = weakKeys.get(key);
      if (!list || typeof key !== 'object' || !keysOf(key).length) continue;
      for (const at of list) {
        const map = holders[at] as Weak;
        if (!map.has(key)) continue;
        const row = rows[at] ??= [at];
        row.push(this.cell(key));
        if (map instanceof WeakMap) row.push(this.cell(map.get(key)));
        this.drain();
      }
    }
    for (const at of weakHolders) if (rows[at]) this.out.weak.push(rows[at]);
  }
}

/** The fight as it stands, or why it can't be written. */
export function freeze(): { save: Frozen<Cell[] | Fields>; problems: string[] } {
  const freezer = new Freezer();
  const save = freezer.run();
  return { save, problems: freezer.problems };
}

// --- and made again -------------------------------------------------------------------------------------------------------

const NUMBERS: Record<string, number> = { 'NaN': NaN, 'Infinity': Infinity, '-Infinity': -Infinity, '-0': -0 };

/** The fight of `save`, on an arena built and named from the same start: a few combat bodies at a time. */
export function* thaw(save: Frozen, build: (kind: string) => Model): Generator<void> {
  const { shapes, rows } = save;
  const all: Thing[] = new Array(rows.length);
  const blank = new Geometry();

  const read = (cell: Cell): unknown => {
    if (!Array.isArray(cell)) return cell;
    const [first, part] = cell;
    if (first === undefined) return undefined;
    if (first === 'g') return blank;
    if (typeof first === 'string') return NUMBERS[first];
    const at = first as number;
    if (at < 0) {
      if (!(-1 - at in things)) throw new Error('A save names something the arena has not');
      return things[-1 - at];
    }
    const thing = all[at] ?? closure(at);
    if (part === undefined) return thing;
    return thing instanceof Node ? placesOf(thing)[part as number] : bodies.get(thing)!.parts[part as number];
  };
  const closure = (at: number): Thing => {
    const row = rows[at];
    if (row?.[0] !== 'f') throw new Error('A save names a row it has not');
    return all[at] = makeClosure(row[1] as number, ...row.slice(2).map(read));
  };

  const stand = (node: Node, [parts, ...cells]: Cell[]): void => {
    for (let part = 0, k = 0; part < 4; part++) {
      if (!((parts as number) & 1 << part)) continue;
      const many = part === 1 ? cells[k++] as number : part === 3 ? 1 : 3;
      place(node, part, cells.slice(k, k += many).map(read));
    }
  };

  // First everything there is, empty, so any of them can hold any other. A closure is made as it's first held.
  const shell = (row: Cell[]): Thing | undefined => {
    const [kind] = row;
    if (typeof kind === 'number') {
      const [of] = shapes[kind];
      return of === PLAIN ? {} : Object.create((read(of) as { prototype: object }).prototype) as object;
    }
    switch (kind) {
      case 'a': return [];
      case 'm': return new Map();
      case 's': return new Set();
      case 'l': return new (read(row[1]) as new () => Material | Texture)();
      case 'n':
        if (row.length > 7) return new InstancedMesh(blank, new Material(), row[7] as number);
        return row.length > 5 ? new Mesh(blank) : new Node();
      case 't': return new ARRAYS[row[1] as number](row.length - 2);
      case 'b': return build(row[1] as string);
      case 'f': return undefined;
      default: throw new Error(`A save has a row of no kind: ${String(kind)}`);
    }
  };
  // Keep every new shell reachable before wiring any back-references. Bound both passes, including
  // saves with no bodies, then apply the arena and weak entries while the fight is still private.
  const slice = 4096;
  let left = slice;
  for (let i = 0; i < rows.length; i++) {
    const thing = shell(rows[i]);
    if (thing) all[i] = thing;
    // Combat shells have no pose program. At most four per slice, or 512 ordinary shells.
    left -= rows[i][0] === 'b' ? slice / 4 : 8;
    if (left <= 0) {
      yield;
      left = slice;
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i], [kind] = row, thing = all[i];
    if ((left -= row.length + 1) <= 0) {
      yield;
      left = slice;
    }
    if (typeof kind === 'number') {
      const keys = shapes[kind];
      for (let k = 1; k < keys.length; k++) (thing as Record<string, unknown>)[keys[k] as string] = read(row[k]);
    } else if (kind === 'a' || kind === 'm' || kind === 's') fill(thing, row.slice(1).map(read));
    else if (kind === 't') (thing as Float32Array).set(row.slice(2).map(read) as number[]);
    else if (kind === 'l') {
      if (row.length > 2) (thing as { uniforms: unknown }).uniforms = read(row[2]);
    } else if (kind === 'n') {
      const [, stands, name, parent, userData, geometry, material] = row;
      const node = thing as Mesh;
      if (stands) stand(node, stands as Cell[]);
      node.name = name as string;
      node.userData = read(userData) as Record<string, unknown>;
      if (geometry !== undefined) {
        node.geometry = read(geometry) as Geometry;
        node.material = read(material) as Material;
      }
      (read(parent) as Node | null)?.add(node);
    } else if (kind === 'b') {
      const [, , parent, parts, nodes] = row as [string, string, Cell, Cell[], Cell[]];
      const body = bodies.get(thing)!;
      for (let k = 0; k < parts.length; k += 2) refill(body.parts[parts[k] as number], parts[k + 1] as Cell[], read);
      for (let k = 0; k < nodes.length; k += 2) stand(body.nodes[nodes[k] as number].node, nodes[k + 1] as Cell[]);
      (read(parent) as Node | null)?.add((thing as Model).root);
    }
  }

  for (const [number, ...content] of save.changed) {
    if ((left -= content.length + 1) <= 0) {
      yield;
      left = slice;
    }
    const thing = things[number as number];
    if (thing instanceof Node) stand(thing, content);
    else refill(thing, content, read);
  }
  yield;
  save.lets.forEach((cell, i) => (lets[i * 2 + 1] as (value: unknown) => void)(read(cell)));
  // (an entry of the arena's own that the fight took out is one the save doesn't name)
  for (const { thing } of kept) {
    if (!--left) {
      yield;
      left = slice;
    }
    const list = weakKeys.get(thing);
    if (list) for (const at of list) (holders[at] as Weak).delete(thing);
  }
  for (const [at, ...entries] of save.weak) {
    const map = holders[at as number];
    for (let k = 0; k < entries.length;) {
      if (!--left) {
        yield;
        left = slice;
      }
      const key = read(entries[k++]) as Thing;
      if (map instanceof WeakSet) map.add(key);
      else (map as WeakMap<Thing, unknown>).set(key, read(entries[k++]));
    }
  }
}

function fill(thing: Thing, content: unknown[]): void {
  if (Array.isArray(thing)) {
    thing.length = 0;
    for (const value of content) thing.push(value);
  } else if (thing instanceof Set) {
    thing.clear();
    for (const value of content) thing.add(value);
  } else if (thing instanceof Map) {
    thing.clear();
    for (let k = 0; k < content.length; k += 2) thing.set(content[k], content[k + 1]);
  }
}

/** A thing both sides have, holding what the save says. */
function refill(thing: Thing, cells: Cell[], read: (cell: Cell) => unknown): void {
  if (isPlace(thing)) {
    (thing.set as (...to: unknown[]) => void)(...cells.map(read));
    return;
  }
  if (thing instanceof Map || thing instanceof Set) {
    fill(thing, cells.map(read));
    return;
  }
  if (Array.isArray(thing)) {
    thing.length = cells[0] as number;
    for (let k = 1; k < cells.length; k += 2) thing[cells[k] as number] = read(cells[k + 1]);
    return;
  }
  const to = thing as Record<string, unknown>;
  if (Array.isArray(cells[0])) {
    const [names, ...content] = cells as [string[], ...Cell[]];
    for (const key of Object.keys(to)) delete to[key];
    names.forEach((key, i) => { to[key] = read(content[i]); });
    return;
  }
  const keys = Object.keys(to);
  for (let k = 0; k < cells.length; k += 2) to[keys[cells[k] as number]] = read(cells[k + 1]);
}
