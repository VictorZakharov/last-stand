// The Marble Bust readied ahead of the room it stands in (#1506): the mage's head grown for it (person/growing.ts), and its
// stone parts carved and painted by a worker of its own (bustStone.worker.ts), kept as if made here (`keepBust`), so the
// bust built on the page as the room is dressed paints no vein there.
import type { Geometry } from '../engine/api/index.ts';
import { grownFace } from '../entities/models/person/growing';
import { keepBust } from './decor/bust';
import { bustFaceOf, type BustFace } from './bustHead';
import { unpackStone, type PackedStone } from './bustStonesPacked';

/** `face`'s bust's stone parts made by a worker, or null where none could make them (the bust then paints them as it's
 *  built). */
function stonesOf(face: BustFace): Promise<Geometry[] | null> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./bustStone.worker.ts', import.meta.url), { type: 'module', name: 'bust' });
    } catch {
      resolve(null);
      return;
    }
    worker.onmessage = ({ data }: MessageEvent<PackedStone[]>) => resolve(data.map(unpackStone));
    worker.onerror = () => {
      worker.terminate();
      resolve(null);
    };
    worker.postMessage(face);
  });
}

let asked: Promise<void> | null = null;
/** The bust readied as its room is built, once: resolved with it carved, or where no head could be grown for it. */
export function preloadBust(): Promise<void> {
  return asked ??= grownFace('mage', 'far').then(async (grown) => {
    if (!grown) {
      asked = null;
      return;
    }
    const face = bustFaceOf(grown);
    keepBust(face, await stonesOf(face));
  });
}
