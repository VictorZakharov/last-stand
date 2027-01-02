// The village's animals sculpted by a worker as the lobby loads: 2 s of work, which the live lobby's frames took a
// piece at a time, so that on a busy PC they came long after the hero had walked by (from Victor's play: "animals
// sometimes not there on load, but on lower load, its there").
import type { Geometry } from '../../engine/api/index.ts';
import { unpacked } from '../../entities/models/form/packed';
import { distantAs } from './bodies';
import type { Skin } from './quadruped';
import type { PackedSkin } from './skins.worker';

let asked: Promise<Map<string, Skin> | null> | null = null;

function unpackedSkin({ bodies }: PackedSkin): Skin {
  const made: Geometry[] = [];
  for (const body of bodies) made.push(typeof body === 'number' ? made[body] : unpacked(body));
  const [near, far, off, speck] = made;
  const skin = { near, far };
  distantAs(skin, [off, speck]);
  return skin;
}

/** Every animal's skin by `<kind> <coat>`, asked of the worker once; null where it could not make them. */
export function skinsAhead(): Promise<Map<string, Skin> | null> {
  asked ??= new Promise((resolve) => {
    if (typeof Worker === 'undefined') return resolve(null);
    let worker: Worker;
    try {
      worker = new Worker(new URL('./skins.worker.ts', import.meta.url), { type: 'module', name: 'beasts' });
    } catch {
      return resolve(null);
    }
    const skins = new Map<string, Skin>();
    worker.onmessage = ({ data }: MessageEvent<PackedSkin | null>) => {
      if (data) { skins.set(data.key, unpackedSkin(data)); return; }
      worker.terminate();
      resolve(skins);
    };
    worker.onerror = () => { worker.terminate(); resolve(null); };
  });
  return asked;
}

/** The skins let go, to be made afresh (a harness's). */
export function forgetSkins(): void {
  asked = null;
}
