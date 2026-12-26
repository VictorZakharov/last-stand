// `lab roomviews`: a house's room pictured from named eyes, each where a player's camera stood as a fault was reported
// (the library's: Kenneth's pictures in #1795 to #1798), so a change is looked at from the same places before and
// after (`--ab=<commit>`). The room's walls are cut away for each eye as the game cuts them.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import type { RoomId } from '../../../src/data/houses';
import { setAloft } from '../../../src/world/ground';
import { putAway } from '../../../src/perf/consent';
import { shot, type Aim } from './decorShots';
import { toVillage } from './village';
import { viewAs } from './houses';

/** An eye: where it stands and what it looks at (the room's frame, m), and its field of view (degrees). */
export interface Eye {
  from: [number, number, number];
  to: [number, number, number];
  fov?: number;
  /** on the room's upper floor */
  up?: boolean;
}

/** each room's eyes, a file a room (`roomEyes/<room>.ts`) */
const EYES = import.meta.glob<Record<string, Eye>>('./roomEyes/*.ts', { eager: true, import: 'EYES' });

/** the field of view of an eye that names none: the game's over the shoulder, near enough (degrees) */
const FOV = 60;

/** What `lab roomviews` is asked for. */
export interface RoomViewsOptions {
  room: RoomId;
  /** the eyes pictured, by name or the start of one (all of the room's by default) */
  views: string[] | null;
}

/** `eye` as the shots take it. */
function aimOf(eye: Eye): Aim {
  const from = new Vec3(...eye.from);
  const at = new Vec3(...eye.to);
  const back = from.clone().sub(at);
  return { at, from: back, distance: back.length(), fov: eye.fov ?? FOV };
}

/** The room pictured from its eyes, one picture an eye. */
export async function roomViews(lab: Lab, { room, views }: RoomViewsOptions): Promise<Report> {
  const eyes = EYES[`./roomEyes/${room}.ts`];
  if (!eyes) throw new Error(`roomviews: no eyes for "${room}": page/roomEyes/${room}.ts names them`);
  const names = Object.keys(eyes).filter((name) => !views || views.some((view) => name.startsWith(view)));
  if (!names.length) throw new Error(`roomviews: ${room} has no eye named ${views}: ${Object.keys(eyes).join(', ')}`);
  await toVillage(lab);
  lab.drawing = true;
  enterRoom(room);
  await lab.until(() => G.arena.room === room, 600, `roomviews: the ${room} never opened`);
  await viewAs(lab, 'third');
  putAway();
  await lab.step(30);
  const moments = [];
  for (const name of names) {
    setAloft(Boolean(eyes[name].up));
    await lab.step(4);
    moments.push(shot(lab, `${room} ${name}`, [], { [name]: aimOf(eyes[name]) }));
  }
  setAloft(false);
  return { text: `${room}: ${names.length} eyes pictured`, problems: [], moments };
}
