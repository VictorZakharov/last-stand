// Local to the listener, like Hollis. Browsing and idle remarks never interrupt a reply.
import { offDuty } from '../chess/villagers';
import { on } from '../events';
import { recording, type OdoLine } from './odo/poses';
import { hush, playVoice, speaking } from './speech';

const lines = {
  enter: ['enter1', 'enter2', 'enter3', 'enter4', 'enter5', 'enter6'],
  idle: ['idle1', 'idle2', 'idle3', 'idle4', 'idle5', 'idle6', 'idle7'],
  gear: ['gear1', 'gear2', 'gear3', 'gear4'],
  browse: ['browse1', 'browse2', 'browse3', 'browse4', 'browse5', 'browse6'],
  deal: ['deal1', 'deal2', 'deal3'],
  leave: ['leave1', 'leave2', 'leave3', 'leave4', 'leave5'],
} satisfies Record<string, OdoLine[]>;
type Group = keyof typeof lines;
const bags = new Map<Group, OdoLine[]>();
const last = new Map<Group, OdoLine>();

function pick(group: Group): OdoLine {
  let bag = bags.get(group);
  if (!bag?.length) {
    bag = [...lines[group]];
    bags.set(group, bag);
  }
  let index = Math.floor(Math.random() * bag.length);
  if (bag[index] === last.get(group)) index = (index + 1) % bag.length;
  const [line] = bag.splice(index, 1);
  last.set(group, line);
  return line;
}

let inside = false, idleIn = 0, quiet = 0;
let browsing: 'gear' | 'browse' | null = null;
let dwell = 0;

function remark(group: Group): void {
  playVoice('odo', group === 'leave' ? 'farewell' : 'shop', recording(pick(group)));
  idleIn = 19 + Math.random() * 15;
  quiet = 5;
}

on('roomShown', room => {
  const leaving = inside;
  inside = room === 'merchant';
  browsing = null;
  hush('farewell');
  if (inside) remark('enter');
  else if (leaving) {
    hush('shop');
    if (!room) remark('leave');
  }
});

// A rapid run through the arrows counts as looking at the item where the player stops.
export function lookingAt(what: typeof browsing): void {
  browsing = what;
  dwell = 0.65;
}

export function shopStep(dt: number, atCounter: boolean, playing: boolean): void {
  if (!inside) return;
  if (playing || offDuty('odo')) {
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
