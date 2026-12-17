// `lab trialtunnel`'s fog through a switch of views: at the steps' head, from over his shoulder up to above and back
// down, frame by frame, the chamber's fog must be whole on every frame the room has anything cut away (from play:
// "switching views briefly reveals everything": the fog eased in and out with the camera's glide while the cut took
// the cavern's walls away at its own pace, and the waterfall and the far cave showed). Each frame reads the fog's
// strength as handed to the engine (`SIGHT.uSightOn`) against what the room cuts (`RoomSight.cut`), and the frame's
// light round each spot he can't see that's on screen. Its canary (`--canary glide`) eases the fog with the glide again
// (`ROOM_FOG.eased`). Settled back over his shoulder the fog must be off (from play: "fog of war should not apply in
// 3rd person or 1st, only top down"); its canary (`--canary third`) holds it in every view (`ROOM_FOG.always`).
import type { Lab } from './lab';
import { SIGHT } from '../../../src/core/sight';
import { viewShare } from '../../../src/core/renderer';
import type { Room } from '../../../src/world/rooms';
import { fogRead } from './trialFog';

/** the village's harness switch, where the tree has it (an A/B's other side may not: a named import would stop it) */
const VILLAGE_MODULES = import.meta.glob<{ ROOM_FOG?: { eased: boolean; always?: boolean; greys?: boolean } }>(
  '../../../src/game/village.ts', { eager: true },
);

/** the frames read after each switch (the glide is some 0.45 s, the cut's fades about as long) */
const FRAMES = 60;
/** the fog's least strength on a frame the room has anything cut */
const WHOLE = 0.999;
/** the most light the frame may have round a spot he can't see (as `trialFog.ts`'s) */
const DARK_MOST = 0.01;

/** What a glide read: the frames with the room cut and the fog short of whole, the most light round an unseen spot. */
interface Glided { frames: number; short: number; weakest: number; lightest: number; cutLast: string[] }

/** A canary of the room's fog: eased with the glide, held in every view, or none (as the game has it). */
export type FogCanary = 'eased' | 'always' | 'greys' | null;

/** The room's fog as `canary` plays it. */
export function playRoomFog(canary: FogCanary): void {
  for (const module of Object.values(VILLAGE_MODULES)) {
    if (!module.ROOM_FOG) continue;
    module.ROOM_FOG.eased = canary === 'eased';
    module.ROOM_FOG.always = canary === 'always';
    module.ROOM_FOG.greys = canary === 'greys';
  }
}

/** Whether anything of the room is cut while the view glides to or from above, or the cut eases. */
const cutInGlide = (room: Room): boolean =>
  room.cutNow().length > 0 && (viewShare('top') > 0 || !!room.sight?.cut?.());

/** Frame by frame after a switch to `view`, the fog against the room's cut. */
async function glideRead(lab: Lab, room: Room, view: 'top' | 'third'): Promise<Glided> {
  const glided: Glided = { frames: 0, short: 0, weakest: 1, lightest: 0, cutLast: [] };
  await lab.useView(view);
  for (let frame = 0; frame < FRAMES; frame++) {
    await lab.step(1);
    if (!cutInGlide(room)) continue;
    glided.frames++;
    const on = SIGHT.uSightOn.value;
    glided.weakest = Math.min(glided.weakest, on);
    if (on < WHOLE) glided.short++;
    for (const read of await fogRead(lab, room, false)) {
      if (!read.spot.seen && read.light !== null) glided.lightest = Math.max(glided.lightest, read.light);
    }
  }
  glided.cutLast = room.cutNow();
  return glided;
}

/** A glide's line. */
function glideLine(what: string, glided: Glided): string {
  const lightest = glided.lightest.toFixed(3);
  const cut = glided.cutLast.join(', ') || 'none';
  return `${what}: ${glided.frames} frames with the room cut, the fog short of whole in ${glided.short} `
    + `(at weakest ${glided.weakest.toFixed(2)}), the most light round a spot he can't see ${lightest}; `
    + `cut as it ends: ${cut}`;
}

/** A glide's problems. */
function glideWrongs(what: string, glided: Glided): string[] {
  const wrongs: string[] = [];
  if (glided.short > 0) wrongs.push(`${what}: the fog short of whole in ${glided.short} frames with the room cut`);
  if (glided.lightest > DARK_MOST) {
    wrongs.push(`${what}: a spot he can't see drawn at ${glided.lightest.toFixed(3)} of white`);
  }
  return wrongs;
}

/** What the switches read: their lines, and what's wrong in them. */
export interface GlidesRead { lines: string[]; wrongs: string[] }

/** the fog's most strength settled over his shoulder */
const OFF_MOST = 0.001;

/**
 * Up to above and back down from over his shoulder where he stands (the view over his shoulder settled), each read
 * frame by frame, then the fog settled over his shoulder; the fog played as `canary` has it.
 */
export async function fogGlides(lab: Lab, room: Room, canary: FogCanary): Promise<GlidesRead> {
  playRoomFog(canary);
  try {
    const up = await glideRead(lab, room, 'top');
    const down = await glideRead(lab, room, 'third');
    const glides = [['over his shoulder to above', up], ['above to over his shoulder', down]] as const;
    await lab.step(FRAMES);
    const settled = SIGHT.uSightOn.value;
    const lines = glides.map(([what, glided]) => glideLine(what, glided));
    lines.push(`settled over his shoulder: the fog at ${settled.toFixed(2)}`);
    const wrongs = glides.flatMap(([what, glided]) => glideWrongs(what, glided));
    if (settled > OFF_MOST) wrongs.push(`settled over his shoulder the fog is on, at ${settled.toFixed(2)}`);
    return { lines, wrongs };
  } finally {
    playRoomFog(null);
  }
}
