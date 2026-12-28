import type { CastleSpeaker, Livery } from '../../data/castle';
import type { Proportions } from '../../entities/models/rig';
import { ARCHER, LOOKS, type Look } from './looks';

export type Role = CastleSpeaker | Livery;
export type Outfit = Look & { porter?: boolean };
export const PRACTICE = [0x2c5278, 0x912f2b] as const;

export function postOf(id: Role, x: number, up: number, moving: boolean, keep: boolean): number {
  return id === 'guard' ? (keep ? (up ? 7 : x < 0 ? 5 : 6) : up ? (x < 0 ? 3 : 4)
      : moving ? 2 : x < 0 ? 0 : 1) : (up || (id === 'cook' && !keep) ? 1 : 0);
}

/** the clothes of a guard with a bow, past the eight posts' */
export const ARCHERS_POST = 8;

export function outfit(id: Role, practiceColour?: number, post = 0): Outfit {
  const look: Outfit = { ...LOOKS[id] };
  if (practiceColour) {
    look.tunic = look.sleeve = practiceColour;
    look.helm = { plate: 0x788693, plume: practiceColour };
  }
  if (id === 'guard' && post === ARCHERS_POST) return { ...look, ...ARCHER };
  if (id === 'guard' && look.helm) {
    look.helm = { ...look.helm, plume: [0x2f5f9e, 0xb13732, 0xc39a4f, 0x267174, 0x793454, 0xe1ce97, 0x406393, 0x379881][post] };
    look.belt = post % 2 ? 0x583525 : 0x352d29;
  }
  if (post && id === 'page') look.sleeve = 0xb89b63;
  // Both porters wear the same short coat. Leave the apron and knife in
  // the store and keep the sleeves down against splinters from the bars.
  if (post === 2 && (id === 'carrier' || id === 'quartermaster')) {
    look.porter = true;
    look.tunic = look.sleeve = id === 'carrier' ? 0x355958 : 0x804734;
    look.hem = 0.645;
    look.flare = 0.025;
    look.rolled = false;
    look.over = undefined;
  }
  if (post && id === 'cook') {
    look.tunic = look.sleeve = 0x465948;
    look.hat = { kind: 'kerchief', colour: 0x9b553b };
  }
  return look;
}

export function proportions(look: Look): Partial<Proportions> {
  return { neckL: look.helm ? 0.071 : 0.066, shoulderW: look.woman ? 0.205 : 0.23 * Math.min(1.06, look.broad) };
}
