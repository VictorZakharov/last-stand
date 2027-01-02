import type { Proportions } from '../../entities/models/rig';
import { ARCHER, LOOKS, type Look, type Role } from './looks';

export type { Role } from './looks';
export type Outfit = Look & { porter?: boolean; yoked?: boolean };
/** Personal dyes applied to an existing cut. The shared role and its work gear stay untouched. */
export type Palette = Pick<Look, 'tunic' | 'sleeve' | 'hose'> & { apron?: number; hat?: number };
export const PRACTICE = [0x2c5278, 0x912f2b] as const;
export const HALL_WATCH_POST = 3;
export const PORTER_POST = { ward: 2, cellar: 3, kitchen: 4 } as const;
export const SUPPLY_POST = 3;

export function postOf(id: Role, x: number, up: number, moving: boolean, keep: boolean): number {
  return id === 'guard' ? (keep ? (up ? 7 : x < 0 ? 5 : 6) : up ? (x < 0 ? 3 : 4)
      : moving ? 2 : x < 0 ? 0 : 1) : (up || (id === 'cook' && !keep) ? 1 : 0);
}

/** the clothes of a guard with a bow, past the eight posts' */
export const ARCHERS_POST = 8;

export function outfit(id: Role, practiceColour?: number, post = 0, dyes?: Palette): Outfit {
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
  if (post === SUPPLY_POST && id === 'chronicler') {
    // Match the collar to the coat. A working hem clears the knees on
    // the walk between the scales, the mill and the driver.
    look.tunic = 0x663841;
    look.sleeve = 0x59343b;
    look.hem = 0.584;
    look.flare = 0.041;
    look.hat = { kind: 'cap', colour: 0xa25b31 };
  }
  if (id === 'carrier' && !post) look.yoked = true;
  // Both porters wear the same short coat. Leave the apron and knife in
  // the store and keep the sleeves down against splinters from the bars.
  if (post >= PORTER_POST.ward && (id === 'carrier' || id === 'quartermaster')) {
    look.porter = true;
    // The same household blue and linen sleeves as the hall servants.
    const { tunic, sleeve, hose, boots, belt } = LOOKS.page;
    Object.assign(look, { tunic, sleeve, hose, boots, belt });
    look.hem = 0.645;
    look.flare = 0.04;
    look.rolled = false;
    look.over = undefined;
    if (post === PORTER_POST.cellar) {
      // Dark working sleeves and a woollen hood rolled at the collar.
      look.sleeve = 0x636657;
      look.hat = { kind: 'hood', colour: 0x582e25 };
      look.hose = 0x433624;
    } else if (post === PORTER_POST.kitchen) {
      // Clean linen next to the food. Both keep their hair tied back.
      look.sleeve = 0xd3b997;
      look.hat = { kind: 'kerchief', colour: 0x9b7844 };
    }
  }
  if (post && id === 'cook') {
    look.tunic = look.sleeve = 0x465948;
    look.hat = { kind: 'kerchief', colour: 0x9b553b };
  }
  if (dyes) {
    look.tunic = dyes.tunic;
    look.sleeve = dyes.sleeve;
    look.hose = dyes.hose;
    if (look.over && dyes.apron != null) look.over = { ...look.over, colour: dyes.apron };
    if (look.hat && dyes.hat != null) look.hat = { ...look.hat, colour: dyes.hat };
  }
  return look;
}

export function proportions(look: Look): Partial<Proportions> {
  return { neckL: look.helm ? 0.071 : 0.066, shoulderW: look.woman ? 0.205 : 0.23 * Math.min(1.06, look.broad) };
}
