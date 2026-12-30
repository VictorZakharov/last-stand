// tools/lab readme: the README's picture of the Ranger with a crossbow: a Powderhead of his going off in the pack that
// came at him in the Crypt, seen from the ground at his right. The shot, its fuse and its blast are the game's own; the
// pack is held where it stands until the blast, then left to fly. The camera is the boss fights' (readmeFights.ts).
import { Vec3 } from './sceneApi.ts';
import type { EnemyId } from '../../../src/data/enemies';
import { G } from '../../../src/state';
import { clearFloaters } from '../../../src/ui/floaters';
import { groundHeight } from '../../../src/world/ground';
import { pressing, skillNamed } from './cast';
import type { Frame, Lab, Pictured } from './lab';
import { laneClear, waysOf } from './lanes';
import { standIn } from './light';
import { filmed, over } from './readmeFights';

/** where he's stood: the clear spot nearest this one (x, z), looked for this far round it (m) by these steps, facing
 *  this way (deg), so the moon and the chapel stand behind the pack and no gate's light by the blast */
const NEAR: [number, number] = [-9, 8];
const LOOKED_FOR = 5;
const LOOKED_BY = 0.5;
const FACING = 275;
/** the ground that must be clear of props: from behind him past the pack, and either side of it (m) */
const BEHIND = 1.5;
const LANE = { long: 9, wide: 2.2 };
/** frames he's given to come to rest there */
const SETTLE = 30;
/** the pack: how far ahead of him its middle stands, and each foe's kind and place from that, ahead and to his right
 *  (m), all within the blast's 3 m */
const PACK_AHEAD = 4.7;
const PACK: [kind: EnemyId, along: number, across: number][] = [
  ['husk', 0, 0], ['husk', -1.1, 1.4], ['imp', -1, -1.6], ['husk', 0.7, -1.8], ['husk', 1.4, 1], ['imp', 0.4, 2.3],
  ['husk', 2.1, -0.6],
];
/** how high on the pack's middle foe he aims (m) */
const AIMED_AT = 1;
/** the frames the key is held, past the crossbow's raise, and the most the rise, the shot and the fuse may take */
const PRESSED = 24;
const RISE_FRAMES = 300;
const SHOT_FRAMES = 200;
/** the frames from the blast to the picture: its spikes out and the pack in the air, before the smoke */
const BLASTED = 3;
/** the camera from him: ahead, to his right and over the ground, and the point ahead of him it looks at (m) */
const EYE = { along: -0.1, across: 2.9, up: 1.4 };
const LOOK = { along: 2.1, up: 1.35 };
/** the charge on the bolt's head, in the scene from the shot till it goes off (combat/skills/powderhead.ts) */
const CHARGE = 'powder charge';

/** Whether a Powderhead is in flight or fizzing. */
const charged = (): boolean => Boolean(G.scene.getObjectByName(CHARGE));

/** The clear spot nearest `NEAR`, as the Crypt's props are laid. */
function clearSpot(): [number, number] {
  const facing = FACING * Math.PI / 180;
  const { forward } = waysOf(facing);
  const spots: [number, number][] = [];
  for (let x = -LOOKED_FOR; x <= LOOKED_FOR; x += LOOKED_BY) {
    for (let z = -LOOKED_FOR; z <= LOOKED_FOR; z += LOOKED_BY) spots.push([NEAR[0] + x, NEAR[1] + z]);
  }
  const off = ([x, z]: [number, number]): number => Math.hypot(x - NEAR[0], z - NEAR[1]);
  const found = spots.sort((one, other) => off(one) - off(other))
    .find(([x, z]) => laneClear([x - BEHIND * forward.x, z - BEHIND * forward.z], facing, LANE));
  if (!found) throw new Error('lab: readme: no clear ground in the Crypt for the crossbow');
  return found;
}

/** The Ranger's Powderhead going off in a pack. */
export async function crossbow(lab: Lab): Promise<Pictured> {
  if (G.player.cls.id !== 'ranger') throw new Error('lab: readme: a crossbow is the Ranger\'s: --class ranger');
  // (a plain one: a rarity's glow hid the crossbow's wood, and what he was holding)
  const plain = { gear: 'twoHanded', weapon: 'Crossbow', rarity: 'common' } as const;
  await standIn(lab, { biome: 'crypt', view: 'top', facing: FACING, ...plain });
  lab.letWavesCome();
  Object.assign(G.run!, { queue: [], phase: 'fighting' });

  const hero = G.player;
  const [x, z] = clearSpot();
  hero.place(new Vec3(x, groundHeight(x, z), z), FACING * Math.PI / 180);
  await lab.step(SETTLE);
  const { forward, left } = waysOf(hero.facing);
  const from = (along: number, across: number): Vec3 =>
    hero.pos.clone().addScaledVector(forward, along).addScaledVector(left, -across);
  const pack = PACK.map(([kind, along, across]) => {
    const spot = from(PACK_AHEAD + along, across);
    return { spot, foe: lab.spawnFoe(kind, spot) };
  });
  const aim = over(from(PACK_AHEAD, 0), AIMED_AT);
  let struck = false;
  // (whole until the bolt is in one of them, then with so little life left that the blast throws them all)
  const held = (): Frame => {
    struck ||= pack.some(({ foe }) => foe.life < foe.maxLife);
    hero.life = hero.stats.maxLife;
    for (const { foe, spot } of pack) {
      foe.pos.x = spot.x;
      foe.pos.z = spot.z;
      foe.cd = 99;
      foe.life = struck ? 1 : foe.maxLife;
    }
    return { aim };
  };
  const risen = (): boolean => pack.every(({ foe }) => foe.spawning <= 0);
  await lab.until(risen, RISE_FRAMES, 'the crossbow\'s pack never rose', held);

  const { key } = skillNamed('Powderhead');
  let frame = 0;
  await lab.until(charged, SHOT_FRAMES, 'the Powderhead was never shot', () => {
    held();
    frame += 1;
    return pressing(key, aim, frame <= PRESSED);
  });
  await lab.until(() => !charged(), SHOT_FRAMES, 'the Powderhead never went off', held);
  const standing = pack.filter(({ foe }) => foe.alive).length;
  if (standing) throw new Error(`lab: readme: the Powderhead left ${standing} of its pack standing`);
  return filmed(lab, 'crossbow', 'the Ranger\'s Powderhead going off in a pack in the Crypt',
    over(from(EYE.along, EYE.across), EYE.up), over(from(LOOK.along, 0), LOOK.up), BLASTED, () => {
      // (seven hits' numbers at once hid the pack)
      clearFloaters();
      return { aim };
    });
}
