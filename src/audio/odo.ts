// Local to the listener, like Hollis. Browsing and idle remarks never interrupt a reply.
import { offDuty } from '../chess/villagers';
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

let inside = false, idleIn = 0, quiet = 0;
let browsing: 'gear' | 'browse' | 'largeFurniture' | null = null;
let dwell = 0;

function remark(group: keyof typeof lines): void {
  playVoice('odo', 'shop', recording(lines[group]()));
  idleIn = 19 + Math.random() * 15;
  quiet = 5;
}

on('roomShown', room => {
  inside = room === 'merchant';
  browsing = null;
  if (inside) remark('enter');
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
      remark(browsing);
      browsing = null;
    }
  } else if (!atCounter && (idleIn -= dt) <= 0) remark('idle');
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
