// The heads grown for the village's folk, asked of their worker (grow.worker.ts), once a visit in each fineness, and in
// the coarsest alone where they must be light. They're the only heads the three have.
import type { FewerHairs } from './fewerHairs';
import type { QualityLevel } from '../../../data/quality';
import { qualityLevel } from '../../../core/quality';
import { RUST } from '../../../engine/index';
import { isApples } from '../../../engine/looksPicked';
import { DEVICE_ASKED } from '../../../engine/pipelinesAside';
import type { PartLevels } from './bodyLevels';
import type { Grows, HeroWho, LookGroup, Who } from './who';

/** How finely he's grown, by how near he's seen: the three of Bulwark's people (`Detail`, its
 *  people.rs). */
export type Fineness = 'near' | 'middle' | 'far';

/** A piece of him as triangles. */
export interface PartMesh {
  positions: Float32Array; normals: Float32Array; colors: Float32Array; uv: Float32Array; indices: Uint32Array;
}

/** One kind of piece: what his shader calls it (1 skin, 4 hair, 6 his mouth, 7 an eye, 8 his spectacles' frame, 10 a lens), the
 *  shader's numbers for it, and its meshes, a large one in several (pieces.ts); his skin's points each by how far it
 *  follows his head, and which are round the foot of his neck (their numbers). */
export interface GrownPart {
  kind: number; what: string; numbers: number[]; follow?: Float32Array; foot?: Uint32Array; meshes: PartMesh[];
}

/** A head alone, as a hero wears one on the body the game builds him. */
export interface GrownFace {
  who: Grows; fineness: Fineness; marks: Uint8Array; marksSize: number; parts: GrownPart[]; ms: number;
  /** his hair with fewer hairs, a hero's: what he's drawn with but close by, and what casts its shadow (the coarsest's last) */
  fewer?: FewerHairs[];
  /** his body in its clothes, a hero's where his class has an outfit */
  body?: GrownBody;
}
export interface GrownHead extends GrownFace {
  who: Who;
  /** his body in its clothes */
  body: GrownBody;
}
/** A part of his body: 2 clothes, 3 shoes, 9 skin; each point's four bones and their weights, and its picture. */
export interface GrownBodyPart {
  /** `hands`: what a hands item covers, a part of its own over the same points as the one before it */
  slot?: 'hands';
  kind: number; numbers: number[]; mesh: PartMesh; joints: Uint16Array; weights: Float32Array; map: Uint8Array; side: number;
}
/** His body as the module makes it: its joints by name, where each is in him stood straight with his arms down, each
 *  one's inverse bind, what his hanging cloth is made from (empty for none), and how long it took (ms). */
export interface GrownBody {
  names: string[]; rest: Float32Array; inverses: Float32Array; cloth: Float32Array; parts: GrownBodyPart[]; ms: number;
}

/** What the worker is asked for. `told`: what a hero wears otherwise than his outfit has it (`Outfit::told`, as text). */
export interface Asked { who: Grows; fineness: Fineness; told?: string }

/** What the worker sends: first the per-group looks he's drawn by (the WGSL of each group's hooks) and the table of how
 *  faces move, then for each it was asked for, him or why not. */
export type Grown = { looks: Record<LookGroup, string>; face?: undefined } | { face: Uint8Array; looks?: undefined }
  | Asked & { looks?: undefined; face?: undefined; head?: GrownHead | GrownFace; failed?: string; levels?: undefined }
  | Asked & { looks?: undefined; face?: undefined; head?: undefined; failed?: undefined; levels: PartLevels[] };

/** Which of them a level draws him in, first the one he's put on in: grown in a second, and close to the finest. */
const DRAWN: Record<QualityLevel, Fineness[]> = {
  high: ['middle', 'near', 'far'], medium: ['middle', 'far'], low: ['middle', 'far'], verylow: ['far'],
};
/** What he's grown in where there's less to spend, whatever the level: about 70k triangles and 5 MB, and close up it
 *  looks almost the finest (`lab scholar --grown`'s `levels`). */
const LEAST: Fineness[] = ['far'];

/** Whether he's grown finer than `LEAST` where the level draws him so. Off on the lab's pages till a command that looks
 *  close asks: there his room waits for that one, however long it takes, and every run draws the same man; the finer
 *  ones' own time would say on which of its frames he changed. */
export const GROWING = { finest: !('__labClock' in globalThis) };

/** What he's grown in here now, in the order it's put on: on a phone or tablet, on a GPU of Apple's and on WebGL2 the
 *  coarsest alone (the finer ones are tens of MB of hair, never timed on one; and WebGL2 has no list of the lamps near
 *  a point, so his skin and every hair go through them all: Bertram and Odo talked to take 0.6 ms each of the GPU of
 *  a laptop's RTX 3060 so, `lab folkheads --webgl2 --cost`). */
export function finenesses(): Fineness[] {
  if (typeof Worker === 'undefined') return [];
  const small = !GROWING.finest || RUST.backend !== 'webgpu' || matchMedia('(pointer: coarse)').matches
    || isApples(DEVICE_ASKED.gpu, navigator.userAgent);
  return small ? LEAST : DRAWN[qualityLevel()];
}

/** the most a door waits for its man's head (ms), and a hero's own for his to be shown: past it a villager's room is shown
 *  without him, a hero without a head, and it comes as it's ready. Rarely met: each is asked for well ahead */
export const HELD_MOST = 8000;

type Key = `${Grows} ${Fineness}${string}`;
const keyOf = ({ who, fineness, told }: Asked): Key => `${who} ${fineness}${told ? ` ${told}` : ''}`;
const asked = new Map<Key, Promise<GrownFace | null>>();
const come = new Map<Key, GrownFace>();
/** what's told as each comes */
const waiting = new Map<Key, (head: GrownFace | null) => void>();
/** The worker, and how long it's kept with nothing asked of it (ms): it opens the head they all share as it begins
 *  (~0.2 s). Kept briefly across adjacent house visits (42 MB after a `near` head), then released once idle. */
let worker: Worker | null = null;
const KEPT_IDLE = 15000;
let lettingGo = 0;
let looksCome: (hooks: Record<LookGroup, string>) => void;
/** The per-group looks he's drawn by, once his worker is begun: in the module that grows him, which the page never loads. */
export const LOOKS = new Promise<Record<LookGroup, string>>((done) => { looksCome = done; });
let faceCome: (table: Uint8Array) => void;
/** How every face moves (`FACE_WIDE` texels across, 4 bytes each, plain numbers): the second map of skin and of hair. */
export const FACE = new Promise<Uint8Array>((done) => { faceCome = done; });
export const FACE_WIDE = 1024;

/** `who` in the first fineness he's put on in here that has come by now. */
export function grownNow(who: Who): GrownHead | null {
  for (const fineness of finenesses()) {
    const head = come.get(`${who} ${fineness}`);
    if (head) return head as GrownHead;
  }
  return null;
}

/** The face prepared for the Hall, without starting work for a missing head or another outfit. */
export const heroFaceNow = (who: HeroWho): GrownFace | undefined => come.get(`${who} far`);

/** The worker begun where it isn't, and kept. */
function kept(): Worker {
  clearTimeout(lettingGo);
  return worker ??= started();
}
function letGo(): void {
  worker?.terminate();
  worker = null;
}
/** Let go in a while, with nothing waited for. */
function letGoLater(): void {
  clearTimeout(lettingGo);
  if (!waiting.size) lettingGo = self.setTimeout(letGo, KEPT_IDLE);
}

/** The worker begun, where any is grown here: the head they share opened, and the looks they're drawn by told (`LOOKS`). */
export function openAhead(): void {
  if (!finenesses().length) return;
  kept();
  letGoLater();
}

/** how many are kept of heroes in other clothes than their outfit's own: some 20 MB each at the finest, and one more for every
 *  item tried on (whoever wears one has it still) */
const TOLD_KEPT = 6;

/** what's told as each part's levels come, and those that have */
const levelsWaited = new WeakMap<GrownBodyPart | GrownPart, ((levels: PartLevels) => void)[]>();
const levelsHad = new WeakMap<GrownBodyPart | GrownPart, PartLevels>();
/** how many bodies' levels are still to come (the lab waits for them) */
export const LEVELS = { coming: 0 };
/** `then` told `part`'s levels, now where they have come. */
export function withLevels(part: GrownBodyPart | GrownPart, then: (levels: PartLevels) => void): void {
  const had = levelsHad.get(part);
  if (had) return then(had);
  levelsWaited.set(part, [...levelsWaited.get(part) ?? [], then]);
}
function levelsOver(key: Key, levels: readonly PartLevels[]): void {
  LEVELS.coming--;
  const head = come.get(key), parts = head?.body ? [...head.body.parts, ...head.parts.filter(({ follow }) => follow)] : [];
  for (const [at, part] of parts.entries()) {
    if (!levels[at]) continue;
    levelsHad.set(part, levels[at]);
    for (const then of levelsWaited.get(part) ?? []) then(levels[at]);
    levelsWaited.delete(part);
  }
}

/** One come as `head`, or not to come (null). */
function over(key: Key, head: GrownFace | null): void {
  if (head) come.set(key, head);
  // (asked for again: a man with no head isn't seen)
  else asked.delete(key);
  const told = [...come.keys()].filter((each) => each.includes('{'));
  for (const old of told.slice(0, -TOLD_KEPT)) { come.delete(old); asked.delete(old); }
  if (head) performance.mark(`people come ${key}`);
  waiting.get(key)?.(head);
  waiting.delete(key);
  letGoLater();
}

function started(): Worker {
  const made = new Worker(new URL('./grow.worker.ts', import.meta.url), { type: 'module', name: 'people' });
  made.onmessage = ({ data }: MessageEvent<Grown>) => {
    if (data.looks !== undefined) return looksCome(data.looks);
    if (data.face !== undefined) return faceCome(data.face);
    const key = keyOf(data);
    if (data.levels) return levelsOver(key, data.levels);
    const { who, fineness, head, failed } = data;
    if (head?.body) LEVELS.coming++;
    if (failed) console.warn(`${who}'s ${fineness} head wasn't grown: ${failed}`);
    over(key, head ?? null);
  };
  made.onerror = (error) => {
    console.warn(`the folk's heads weren't grown: ${error.message}`);
    for (const key of [...waiting.keys()]) over(key, null);
    letGo();
  };
  return made;
}

/** `who` in `fineness` (the first he's put on in here, where it's not said), asked for once; null where it isn't drawn
 *  here now, or it failed. */
export function grownHead(who: Who, fineness?: Fineness): Promise<GrownHead | null> {
  // (the worker sends one of the village's folk with his body, always)
  return grown(who, fineness) as Promise<GrownHead | null>;
}
/** A hero's head alone, asked for as `grownHead` is. */
export const grownFace = (who: HeroWho, fineness: Fineness, told?: string): Promise<GrownFace | null> => grown(who, fineness, told);

function grown(who: Grows, fineness: Fineness | undefined = finenesses()[0], told?: string): Promise<GrownFace | null> {
  const key = keyOf({ who, fineness, told }), had = asked.get(key);
  if (had) return had;
  if (!finenesses().includes(fineness)) return Promise.resolve(null);
  const coming = new Promise<GrownFace | null>((done) => { waiting.set(key, done); });
  asked.set(key, coming);
  kept().postMessage({ who, fineness, told } satisfies Asked);
  return coming;
}
