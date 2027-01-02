// Temporary residents of the Ember & Oak. Only one line is shown at once, above whoever is speaking.
import { LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { PEG_RAIL, pegX, type Supper } from '../data/farmSupper';
import { TABLES } from '../data/tavern';
import { keeperTalk } from '../world/tavernKeeper';
import type { Seat } from '../world/seatKit';
import { SaidOverhead } from '../ui/saidOverhead';
import { G } from '../state';

const furnished = new WeakSet<Node>();
function pegs(room: Node) {
  if (furnished.has(room)) return;
  furnished.add(room);
  const oak = new LitMaterial({ color: 0x623418, roughness: 0.82 });
  const brass = new LitMaterial({ color: 0xbf8438, roughness: 0.38, metalness: 0.64 });
  const rail = part(shapes.roundedBox(1.36, 0.154, 0.072, 3, 0.016), oak, room, 1.475, 1.46, PEG_RAIL);
  rail.name = 'hat pegs';
  for (const x of [pegX(false), pegX(true)]) {
    part(shapes.cylinder(0.018, 0.022, 0.135, 12).rotateX(-1.41), brass, rail, x - 1.475, 0, -0.086);
    part(shapes.sphere(0.027, 12, 8), brass, rail, x - 1.475, 0.014, -0.152);
    for (const s of [-1, 1]) part(shapes.sphere(0.009, 8, 6), brass, rail, x - 1.475 + s * 0.173, 0, -0.035);
  }
}
const benches = new Set<Seat>();
const anchor = new Vec3();
let last = '';
export const tableTalk = { line: '', speaker: null as Node | null, remaining: 0 };
const words = new SaidOverhead(() => {
  if (!tableTalk.speaker || G.arena.room !== 'tavern') return null;
  tableTalk.speaker.getWorldPosition(anchor);
  anchor.y += 0.42;
  return anchor;
});

export function openSupper(room?: Node): void {
  tableTalk.line = '';
  tableTalk.speaker = null;
  keeperTalk.supper = false;
  if (room) pegs(room);
}

export function guestAtSupper(visit: Supper, head: Node): void {
  if (visit.stop === 'approach' || visit.stop === 'order') keeperTalk.supper = true;
  if (!visit.line || keeperTalk.talking) return;
  tableTalk.line = visit.line;
  tableTalk.remaining = visit.remaining;
  tableTalk.speaker = head;
}

export function showSupper(occupied: boolean, dt: number): void {
  if (!occupied && benches.size) {
    for (const seat of benches) seat.reserved = false;
    benches.clear();
  } else if (occupied && !benches.size) {
    const { x, z } = TABLES.longTable;
    for (const seat of G.arena.seats) {
      if (seat.reserved || Math.abs(Math.abs((seat.ax + seat.bx) / 2 - x) - 0.75) > 0.05
        || Math.abs((seat.az + seat.bz) / 2 - z) > 0.05) continue;
      seat.reserved = true;
      benches.add(seat);
    }
  }
  const { line } = tableTalk;
  if (line !== last) {
    last = line;
    if (line) words.say(line, tableTalk.remaining);
    else words.hush();
  }
  words.step(dt);
}
