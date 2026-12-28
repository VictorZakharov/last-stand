// The donkey's geometry (donkeyForm.ts its body and hair, donkeyTack.ts its harness), made by a worker as the game loads
// (`askDonkey`; donkey.worker.ts) and kept for the next visit: two seconds of the page's own time otherwise, and with it
// built behind the lobby the donkey came 13 s after the village opened.
import { Attribute, floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import { DonkeyForm, hideSteps, trimSteps } from './donkeyForm';
import { tugFit } from './donkeyHitch';
import { tackSteps } from './donkeyTack';

/** how fine its hide's grid is (m) */
const CELL = 0.0125;
const SKINS = ['hide', 'horn', 'hair', 'leather', 'steel'] as const;
type SkinOf = typeof SKINS[number];
const HOLDS = { position: 3, normal: 3, uv: 2, color: 3, skinIndex: 4, skinWeight: 4 } as const;

/** Its five skins, the foot of the ring its lead is tied to and the saddle's ring its other end is (its own frame). */
export type DonkeyParts = Record<SkinOf, Geometry> & { lead: Vec3; hook: Vec3 };
/** and as a worker posts them */
export interface PackedDonkey { skins: Record<SkinOf, { index: Uint32Array; holds: Record<string, Float32Array> }>; lead: number[]; hook: number[] }

/** All of it made, a piece at a time. */
export function* donkeyPartsSteps(tugX?: number): Generator<void, DonkeyParts, undefined> {
  const form = new DonkeyForm();
  const hide = yield* hideSteps(form, CELL);
  yield;
  const { horn, hair } = yield* trimSteps(form);
  yield;
  const { leather, steel, lead, hook } = yield* tackSteps(form, tugX);
  return { hide, horn, hair, leather, steel, lead, hook };
}

export function packDonkey(parts: DonkeyParts): PackedDonkey {
  const skins = Object.fromEntries(SKINS.map((name) => {
    const g = parts[name], holds = Object.fromEntries(Object.keys(HOLDS).map((key) => [key, Float32Array.from(g.attributes[key].array)]));
    return [name, { index: Uint32Array.from(g.index!.array), holds }];
  })) as PackedDonkey['skins'];
  return { skins, lead: parts.lead.toArray(), hook: parts.hook.toArray() };
}

function unpack({ skins, lead, hook }: PackedDonkey): DonkeyParts {
  const made = Object.fromEntries(SKINS.map((name) => {
    const g = new Geometry();
    for (const [key, size] of Object.entries(HOLDS)) g.setAttribute(key, floats(skins[name].holds[key], size));
    // As with floats() above, copy the worker's array for each new skin.
    g.setIndex(new Attribute(skins[name].index.slice(), 1));
    return [name, g];
  })) as Record<SkinOf, Geometry>;
  return { ...made, lead: new Vec3().fromArray(lead), hook: new Vec3().fromArray(hook) };
}

const asked = new Map<string, Promise<void>>();
const came = new Map<string, PackedDonkey>();

/** Ask once per fit. The two widths can be in flight at the same time. */
export function askDonkey(tugX?: number): Promise<void> {
  const { key, x } = tugFit(tugX);
  const pending = asked.get(key);
  if (pending) return pending;
  const ready = new Promise<void>(done => {
    if (typeof Worker === 'undefined') { done(); return; }
    let worker: Worker;
    try { worker = new Worker(new URL('./donkey.worker.ts', import.meta.url), { type: 'module' }); } catch { done(); return; }
    worker.onmessage = ({ data }: MessageEvent<PackedDonkey | null>) => {
      if (data) came.set(key, data);
      done();
    };
    worker.onerror = () => { worker.terminate(); done(); };
    worker.postMessage(x);
  });
  asked.set(key, ready);
  return ready;
}

/** The worker's, or else made here with the same fit. */
export function* donkeyMade(tugX?: number): Generator<void, DonkeyParts, undefined> {
  const packed = came.get(tugFit(tugX).key);
  return packed ? unpack(packed) : yield* donkeyPartsSteps(tugX);
}
