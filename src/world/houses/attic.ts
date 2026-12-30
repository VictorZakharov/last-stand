// The Hall of Heroes' attic, dressed: what three generations carried up the ladder and forgot. Its shell is
// atticRoof.ts's; the light is the hall's, up through the hatch, and the round window's once its shutters are back.
import { PointLight, type Node } from '../../engine/api/index.ts';
import { BOUNCES, HOUSE } from '../../data/houses/attic';
import { HATCH } from '../../data/ladders';
import { atticRoof } from '../atticRoof';
import { staticShadow } from '../propKit';
import { atticDen } from '../atticDen';
import { atticThings } from '../atticThings';
import { begin, built, ROOM_LOOK } from '../rooms';

/** Ten lights, two of them casting, as every place has (world/arena.ts): the hall's candles up through the hatch, the
 *  sky's through the round window and the found light's (named: world/atticMoves.ts turns them), and the rest unlit. */
function lights(g: Node): void {
  const lamp = (color: number, strength: number, reach: number, fall: number, x: number, y: number, z: number): PointLight => {
    const l = new PointLight(color, strength, reach, fall);
    l.position.set(x, y, z);
    g.add(l);
    return l;
  };
  staticShadow(lamp(0xffb469, 9, 6, 1.6, HATCH.x, -0.75, HATCH.z + 0.55));
  const sky = lamp(0xcfe0ff, 0, 15, 1.2, 0, 1.95, HOUSE.half[1] - 0.3);
  sky.name = 'window light';
  staticShadow(sky);
  lamp(0xffc46a, 0, 7, 1.4, 0.3, 1.45, -5.8).name = 'found light';
  // (what the window's light gives back off the boards, down the room and into the den: by itself it burned whoever
  // opened the shutters white and left the rest black)
  BOUNCES.forEach(([x, y, z], k) => { lamp(0xd8cdb8, 0, 10, 1.1, x, y, z).name = `bounce ${k}`; });
  for (let k = BOUNCES.length; k < 7; k++) lamp(0xffb469, 0, 1, 2, 0, 1, 0);
}

export function build(group: Node) {
  const room = begin('attic', group, 1396, atticRoof);
  const { g, obstacles } = room;
  lights(g);
  atticThings(room);
  atticDen(room);
  // (nobody walks into the hatch: its hole is the ladder's alone. Its near edge is left open to the stand before it)
  for (const at of [0.46, 0.78, 1.06]) for (const side of [-0.3, 0.3]) obstacles.push({ x: HATCH.x + side, z: HATCH.z + at, r: 0.26, h: 0.5 });
  const look = { ...ROOM_LOOK, hemi: { sky: 0x8fa3c4, ground: 0x5b4233, intensity: 3.4 }, envIntensity: 0.6 };
  return built('attic', room, { look }, undefined);
}
