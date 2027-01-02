// Local to the listener, like Hollis. Browsing and idle remarks never interrupt a reply.
import { offDuty, onErrand } from '../chess/villagers';
import { volumeSettings } from '../core/audio';
import { on } from '../events';
import { dialogueReader } from './dialogueReader';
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
/** each of them, and how long it is (s): the others of a party are told which by its place here, and he slows at his work
 *  as long on every game */
export const BUSY_LINES: readonly { line: OdoLine; long: number }[] = [{ line: 'busysoon', long: 2.64 }, { line: 'busyblades', long: 3 }, { line: 'busyleave', long: 2.81 }];
/** how his errand stands, as game/swordPickup.ts tells it: he's near enough to be heard and has a breath to spare, there
 *  are swords about yet, the donkey's at his door; and told what he says to the hero here (its place in `BUSY_LINES`) */
export const errand = { speaks: false, swords: false, donkey: false, said: (_line: number): void => {} };
const told = (line: OdoLine): OdoLine => { errand.said(BUSY_LINES.findIndex((busy) => busy.line === line)); return line; };
/** what he calls after whoever leaves him at it, or null: nothing but of the donkey they'd walk into */
export const busyGoodbye = (): OdoLine | null => (errand.speaks && errand.donkey ? busyLines.leave() : null);
/** That goodbye said: the rest of the party's told. */
export const saysGoodbye = (line: OdoLine): void => { told(line); };
/** What he says to a partner's hero, heard here too where this hero's in the shop with them. */
export function overhears(line: number): void {
  const heard = BUSY_LINES[line];
  if (heard && inside && errands() && !speaking()) says(heard.line);
}

let inside = false, idleIn = 0, quiet = 0;
let browsing: 'gear' | 'browse' | 'largeFurniture' | null = null;
let dwell = 0;
let awaiting: (() => boolean) | undefined;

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
  awaiting = undefined;
  browsing = null;
  // (a greeting missed is not said later)
  if (!inside || offDuty('odo')) return;
  if (!errands()) remark('enter');
  else if (errand.speaks) says(told(busyLines.enter[errand.swords ? 'swords' : 'any']()));
});

// A rapid run through the arrows counts as looking at the item where the player stops.
export function lookingAt(what: typeof browsing): void {
  browsing = what;
  dwell = 0.65;
}

export function shopStep(dt: number, atCounter: boolean, playing: boolean, departing: boolean): void {
  if (!inside) return;
  if (awaiting) {
    if (!dialogueReader.active('shop')) awaiting = undefined;
    else if (!awaiting()) hush('shop');
  }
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
      else if (errand.speaks) says(told(busyLines.look()));
      browsing = null;
    }
  } else if (errands()) idleIn = 20;
  else if (!atCounter && (idleIn -= dt) <= 0) remark('idle');
}

export function sold(): void {
  browsing = null;
  if (inside) remark('deal');
}

/** The receipt and the recorded order confirmation use the same wording. */
export const deliveryLine = (furniture: boolean) => furniture
  ? 'We crate it at the warehouse. My pack donkey takes it to your Homestead.'
  : 'We wrap it at the warehouse. My pack donkey takes it to your Homestead.';

export function orderPlaced(furniture: boolean, pending: () => boolean): void {
  browsing = null;
  if (!inside || offDuty('odo') || !pending()) return;
  hush();
  idleIn = 22;
  quiet = 5;
  awaiting = pending;
  dialogueReader.read('shop', 'shopCounter', false, deliveryLine(furniture), volumeSettings());
}

export function answer(node: string, left: number): void {
  hush('shop');
  browsing = null;
  idleIn = 22;
  quiet = 0;
  switch (node) {
    case 'start': playVoice('odo', 'talk', recording(left ? 'start' : 'sold')); break;
    case 'ask': case 'self': case 'village': case 'wagon': case 'wares': case 'chess':
      playVoice('odo', 'talk', recording(node)); break;
    default: hush('talk');
  }
}
