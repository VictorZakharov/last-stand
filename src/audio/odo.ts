// Local to the listener, like Hollis. Browsing and idle remarks never interrupt a reply.
import { offDuty, onErrand } from '../chess/villagers';
import { on } from '../events';
import { recording, type OdoLine } from './odo/poses';
import { hush, lineBag, playVoice, speaking } from './speech';

const browseLines = ['browse1', 'browse2', 'browse4', 'browse5', 'browse6'] as const;
const lines = {
  enter: lineBag<OdoLine>('enter1', 'enter2', 'enter3', 'enter4', 'enter5', 'enter6'),
  idle: lineBag<OdoLine>('idle1', 'idle2', 'idle3', 'idle4', 'idle5', 'idle6', 'idle7'),
  gear: lineBag<OdoLine>('gear1', 'gear2', 'gear3', 'gear4'),
  browse: lineBag<OdoLine>(...browseLines),
  largeFurniture: lineBag<OdoLine>(...browseLines, 'browse3'),
  deal: lineBag<OdoLine>('deal1', 'deal2', 'deal3'),
};
/** What he says while he's busy with his swords, in the place of the lines above (from Kenneth: "Have him say this when he
 *  usually says a line in the shop, but he is for example doing a task"): to whoever comes in, looks a curio over, or
 *  leaves. More takes of any of them only want adding here. */
const busyLines = {
  enter: { swords: lineBag<OdoLine>('busyblades', 'busysoon'), any: lineBag<OdoLine>('busysoon') },
  look: lineBag<OdoLine>('busysoon'),
  leave: lineBag<OdoLine>('busyleave'),
};
/** how his errand stands, as game/swordPickup.ts tells it: he's near enough to be heard and has a breath to spare, there
 *  are swords about yet, the donkey's at his door */
export const errand = { speaks: false, swords: false, donkey: false };
/** what he calls after whoever leaves him at it, or null: nothing but of the donkey they'd walk into */
export const busyGoodbye = (): OdoLine | null => (errand.speaks && errand.donkey ? busyLines.leave() : null);

let inside = false, idleIn = 0, quiet = 0;
let browsing: 'gear' | 'browse' | 'largeFurniture' | null = null;
let dwell = 0;

/** at his errand: bringing his swords in and racking them (from Kenneth: "he should not say the come in/take care phrases
 *  during this whole operation when inside") */
const errands = (): boolean => !offDuty('odo') && !!onErrand('odo');

function says(line: OdoLine): void {
  playVoice('odo', 'shop', recording(line));
  idleIn = 19 + Math.random() * 15;
  quiet = 5;
}
const remark = (group: keyof typeof lines): void => says(lines[group]());

on('roomShown', room => {
  inside = room === 'merchant';
  browsing = null;
  // (a greeting missed is not said later)
  if (!inside || offDuty('odo')) return;
  if (!errands()) remark('enter');
  else if (errand.speaks) says(busyLines.enter[errand.swords ? 'swords' : 'any']());
});

// A rapid run through the arrows counts as looking at the item where the player stops.
export function lookingAt(what: typeof browsing): void {
  browsing = what;
  dwell = 0.65;
}

export function shopStep(dt: number, atCounter: boolean, playing: boolean, departing: boolean): void {
  if (!inside) return;
  if (departing || playing || offDuty('odo')) {
    hush('shop');
    browsing = null;
    idleIn = 20;
    return;
  }
  if (speaking()) return;
  quiet -= dt;
  if (browsing) {
    dwell -= dt;
    if (dwell <= 0 && quiet <= 0) {
      if (!errands()) remark(browsing);
      else if (errand.speaks) says(busyLines.look());
      browsing = null;
    }
  } else if (errands()) idleIn = 20;
  else if (!atCounter && (idleIn -= dt) <= 0) remark('idle');
}

export function sold(): void {
  browsing = null;
  if (inside) remark('deal');
}

export function answer(node: string, left: number): void {
  browsing = null;
  idleIn = 22;
  quiet = 0;
  switch (node) {
    case 'start': playVoice('odo', 'talk', recording(left ? 'start' : 'sold')); break;
    case 'ask': case 'self': case 'village': case 'wares': case 'chess':
      playVoice('odo', 'talk', recording(node)); break;
    default: hush('talk');
  }
}
