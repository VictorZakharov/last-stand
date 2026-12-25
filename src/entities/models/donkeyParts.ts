// The donkey's geometry (donkeyForm.ts its body and hair, donkeyTack.ts its harness), made by a worker as the game loads
// (`askDonkey`; donkey.worker.ts) and kept for the next visit: two seconds of the page's own time otherwise, and with it
// built behind the lobby the donkey came 13 s after the village opened.
import { Attribute, floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import { DonkeyForm, hideSteps, trimSteps } from './donkeyForm';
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
export function* donkeyPartsSteps(): Generator<void, DonkeyParts, undefined> {
  const form = new DonkeyForm();
  const hide = yield* hideSteps(form, CELL);
  yield;
  const { horn, hair } = yield* trimSteps(form);
  yield;
  const { leather, steel, lead, hook } = yield* tackSteps(form);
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
    g.setIndex(new Attribute(skins[name].index, 1));
    return [name, g];
  })) as Record<SkinOf, Geometry>;
  return { ...made, lead: new Vec3().fromArray(lead), hook: new Vec3().fromArray(hook) };
}

let asked: Promise<PackedDonkey | null> | null = null;
let came: PackedDonkey | null = null;

/** Its geometry asked of a worker, once; told when it's here, or that the page is left to make it. */
export function askDonkey(): Promise<unknown> {
  return asked ??= new Promise<PackedDonkey | null>((done) => {
    if (typeof Worker === 'undefined') { done(null); return; }
    let worker: Worker;
    try { worker = new Worker(new URL('./donkey.worker.ts', import.meta.url), { type: 'module' }); } catch { done(null); return; }
    worker.onmessage = ({ data }: MessageEvent<PackedDonkey | null>) => { came = data; done(data); };
    worker.onerror = () => { worker.terminate(); done(null); };
  });
}

/** The worker's, or else made here. */
export function* donkeyMade(): Generator<void, DonkeyParts, undefined> {
  if (!came) return yield* donkeyPartsSteps();
  const parts = unpack(came);
  came = null;
  return parts;
}
