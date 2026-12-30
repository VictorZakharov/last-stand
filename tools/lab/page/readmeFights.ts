// tools/lab readme: the README's pictures of three boss fights, seen from the ground beside them: the Stag of Ash
// breathing fire over its own wave at the hero in the Thornwood, the Ossuary Twins with their chain hauled tight and
// him between them, and the Trial's Guardian aiming its beam at him in the Deep under the village. The camera is the
// developer mode's (src/dev/freeCam.ts), as photo mode opens in no fight, and the frame is saved by Take photo, its
// panels hidden. Each attack is the game's own, up to its moment; the hero and the wave are kept where they
// stand. The README's are the warrior at the Stag, the mage at the other two.
import { Vec3 } from './sceneApi.ts';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { G } from '../../../src/state';
import type { EnemyId } from '../../../src/data/enemies';
import type { Enemy } from '../../../src/entities/enemy';
import { endTrial } from '../../../src/game/trialFight';
import { trialsOf } from '../../../src/game/trialsQuest';
import { inObstacle } from '../../../src/world/collision';
import { pastWall } from '../../../src/world/edge';
import { groundHeight } from '../../../src/world/ground';
import { lineClear } from '../../../src/world/navigation';
import * as bossFight from './boss';
import { onLane, sideLane } from './bossStag';
import { pressing, skillNamed } from './cast';
import { intoChamber } from './intoChamber';
import type { Frame, Lab, Pictured } from './lab';
import { taken } from './readmePhotos';
import { fromVillage } from './readmeStart';
import { outOfRooms } from './roomsEntered';
import { begun, foesOf } from './trialFight';
import * as twinsFight from './twins';
import { eitherSide } from './twinsHaul';

/** the wave either fight is had on */
const WAVE = 15;
/** the hero's life held through a picture (share of it whole): in a fight, and alive at its end */
const LIFE = 0.6;

/** The floor under `at`, `up` m over it. */
export const over = (at: Vec3, up: number): Vec3 => new Vec3(at.x, groundHeight(at.x, at.z) + up, at.z);

/** the page's class photo mode hides every panel by (ui/styles/_photo.scss) */
const NO_PANELS = 'photo';

/** `label` pictured by the free camera at `eye` looking at `look`, no panel over it, after `frames` more of the fight,
 *  `held` run on each. */
export async function filmed(
  lab: Lab, label: string, note: string, eye: Vec3, look: Vec3, frames: number, held: () => Frame,
): Promise<Pictured> {
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: readme: the free camera never came on (a dev build has it)');
  const way = look.clone().sub(eye);
  placeFreeCam(eye, Math.atan2(-way.x, -way.z), Math.atan2(way.y, Math.hypot(way.x, way.z)));
  document.body.classList.add(NO_PANELS);
  try {
    await lab.step(frames, held);
    return await taken(lab, label, note, held);
  } finally {
    document.body.classList.remove(NO_PANELS);
    setFreeCam(false);
  }
}

/** The run's wave made `WAVE`, with no more of it to come. */
function onlyThis(): void {
  const run = G.run!;
  run.wave = WAVE;
  run.queue = [];
  run.phase = 'fighting';
}

/** The hero kept at `at` facing `facing`, alive: a frame's input, none. */
function standing(at: Vec3, facing: number): Frame {
  const hero = G.player;
  hero.place(at, facing);
  hero.life = hero.stats.maxLife * LIFE;
  return {};
}

/** the ground between the Stag and the hero (m), and the frames from its breath's start to the picture: the fire over
 *  him, and a moment on (116) its light alone on the floor */
const STAG_AWAY = 7;
const BREATHED = 104;
/** the frame of those he starts his attack at (the warrior's axe up by the picture) */
const STRIKES_AT = 70;
/** the camera on the Stag, behind his shoulder: along its way at him, across it and over the ground, and the point on
 *  that way looked at (m) */
const STAG_EYE = { along: 11.8, across: -5.4, up: 1.8 };
const STAG_LOOK = { along: 4.3, up: 2.7 };
/** its wave, closing on him: each foe's kind, and where from him along the Stag's way and across it (m) */
const STAG_WAVE: [kind: EnemyId, along: number, across: number][] = [
  ['thornling', -2.4, 1.4], ['thornling', -2.6, -1.6], ['thornling', -1.2, -3], ['mossback', -3.2, 3.2],
  ['thornling', -0.4, 2.4], ['sporecaller', -4.4, -3.8], ['thornling', -4, 0.2],
];
/** what he attacks with, by class (the rest their first skill) */
const STRIKES: Record<string, string> = { warrior: 'Steel Tempest' };

/** The Stag of Ash breathing fire at the hero, its wave between them. */
export async function stag(lab: Lab): Promise<Pictured> {
  const fixture = { view: 'top' as const };
  await bossFight.standIn(lab, fixture, 'forest');
  const lane = sideLane();
  const boss = await onLane(lab, { fixture, canary: false }, lane);
  onlyThis();
  const { way } = lane;
  const across = new Vec3(way.z, 0, -way.x);
  const at = boss.pos.clone().addScaledVector(way, boss.radius + G.player.radius + STAG_AWAY).setY(0);
  const facing = Math.atan2(-way.x, -way.z);
  const wave = STAG_WAVE.map(([kind, along, aside]) => {
    const spot = at.clone().addScaledVector(way, along).addScaledVector(across, aside);
    return { spot, foe: lab.spawnFoe(kind, spot) };
  });
  const held = (): Frame => {
    // (its breath alone: charging, it left the picture)
    boss.brain.chargeT = 99;
    return standing(at, facing);
  };
  await lab.until(() => wave.every(({ foe }) => foe.spawning <= 0), 300, 'the Stag\'s wave never rose', held);
  // (kept where they are by hand: dazed, they stood with stars over their heads)
  const waveHeld = (): Frame => {
    for (const { foe, spot } of wave) {
      foe.pos.x = spot.x;
      foe.pos.z = spot.z;
    }
    return held();
  };
  Object.assign(boss, { dazed: 0, cd: 0 });
  await lab.until(() => boss.action?.name === 'breath', 300, 'the Stag never breathed', () => {
    boss.brain.breathT = 0;
    return waveHeld();
  });
  const { key } = skillNamed(STRIKES[G.player.cls.id] ?? 'mouse0');
  let frame = 0;
  const striking = (): Frame => {
    frame += 1;
    const still = waveHeld();
    return frame < STRIKES_AT ? still : pressing(key, boss.pos, true);
  };
  const eye = boss.pos.clone().addScaledVector(way, STAG_EYE.along).addScaledVector(across, STAG_EYE.across);
  const look = boss.pos.clone().addScaledVector(way, STAG_LOOK.along);
  return filmed(lab, 'stag', 'the Stag of Ash breathing fire at the hero over its wave', over(eye, STAG_EYE.up),
    over(look, STAG_LOOK.up), BREATHED, striking);
}

/** where the hero stands between the Twins: south of the Crypt's dais, the moon over them; and the way from Slab to
 *  Reliquary (a step of 1 m) */
const BETWEEN = new Vec3(0.2, 0, -7.5);
const ALONG = new Vec3(1, 0, 0);
/** how far off that spot a clear one is looked for (m), as the arena's props are laid */
const TRIED = [0, 1, -1, 2, -2, 3, -3];
/** the camera on them from the hero: how far, the way (rad), how high, and how high over him it looks (m) */
const TWINS_EYE = { away: 8.4, turn: 2.88, up: 1.5, look: 2.25 };
/** the way he faces, and frames from the haul's start to the chain slack again, the Twins drawn in (a frame sooner
 *  the hit's red is over the picture) */
const TWINS_FACING = 3.78;
const HAULED = 74;

/** Whether the Twins fit either side of `at` with nothing between any of the three and `eye`. */
function clearFor(at: Vec3, eye: Vec3): boolean {
  if (pastWall('crypt', eye.x, eye.z, new Vec3()).by > -1 || inObstacle(eye, 0.8) || inObstacle(at, 2)) return false;
  const [slab, reliquary] = [-5, 5].map((along) => at.clone().addScaledVector(ALONG, along));
  if (inObstacle(slab, 1.6) || inObstacle(reliquary, 1.6)) return false;
  return [slab, at, reliquary].every((spot) => lineClear(eye.x, eye.z, spot.x, spot.z, 0.7));
}

/** The Ossuary Twins, the hero caught between them on their chain. */
export async function twins(lab: Lab): Promise<Pictured> {
  await twinsFight.standIn(lab, { view: 'top' }, 'crypt');
  const { slab, reliquary } = await twinsFight.pairAt(lab, 9, false);
  onlyThis();
  const back = new Vec3(Math.sin(TWINS_EYE.turn), 0, Math.cos(TWINS_EYE.turn)).multiplyScalar(TWINS_EYE.away);
  const spots = TRIED.flatMap((x) => TRIED.map((z) => BETWEEN.clone().add(new Vec3(x, 0, z))));
  const at = spots.find((spot) => clearFor(spot, spot.clone().add(back)));
  if (!at) throw new Error('lab: readme: no clear ground by the Crypt\'s dais for the Twins');
  G.player.place(at, TWINS_FACING);
  slab.pos.copy(at).addScaledVector(ALONG, -9);
  eitherSide(slab, reliquary);
  const eye = over(at.clone().add(back), TWINS_EYE.up);
  return filmed(lab, 'twins', 'the Ossuary Twins, their chain hauled with the hero between them', eye,
    over(at, TWINS_EYE.look), HAULED, () => standing(at, TWINS_FACING));
}

/** where the Guardian and the hero stand in the Deep, its altar between them (x, z), and the camera beside them */
const GUARDIAN_AT = new Vec3(0, 0, -10);
const FACED_FROM = new Vec3(3.4, 0, 0);
const DEEP_EYE = new Vec3(-3.8, 1.5, 4.2);
const DEEP_LOOK = new Vec3(1.3, 3.7, -8);
/** the frames from its beam's start to the picture: aimed and bright, just short of let go, when its glare hides him */
const AIMED = 104;
/** the turn of its attacks that brings the beam next, and the most frames its four guards and its own rise may take */
const BEFORE_BEAM = 0;
const GUARDS_MOST = 1500;

/** The Guardian on its feet: each of its guards struck down as it wakes, as it comes once all are. */
async function guardianUp(lab: Lab): Promise<Enemy> {
  await lab.until(() => {
    const [guardian] = foesOf('deepstone');
    return Boolean(guardian) && guardian.action?.name !== 'dormant' && guardian.action?.name !== 'wake';
  }, GUARDS_MOST, 'the Guardian never came', () => {
    G.player.life = G.player.stats.maxLife;
    for (const guard of foesOf('sentinel')) {
      if (guard.alive && guard.brain.dormant !== 1 && !guard.action) guard.takeDamage(guard.maxLife * 4);
    }
    return {};
  });
  return foesOf('deepstone')[0];
}

/** The Trial's Guardian aiming its beam at the hero across the altar of the Deep. */
export async function deep(lab: Lab): Promise<Pictured> {
  await fromVillage(lab);
  const quest = { ...trialsOf() };
  const { bestWave } = G.profile.records;
  await intoChamber(lab);
  const seen = { lines: [], problems: [] as string[], moments: [] };
  if (!await begun(lab, seen)) throw new Error(`lab: readme: ${seen.problems.join('; ')}`);
  const guardian = await guardianUp(lab);
  const facing = Math.atan2(GUARDIAN_AT.x - FACED_FROM.x, GUARDIAN_AT.z - FACED_FROM.z);
  const held = (): Frame => {
    guardian.pos.copy(GUARDIAN_AT);
    return standing(FACED_FROM, facing);
  };
  guardian.cancelAction();
  await lab.step(30, held);
  Object.assign(guardian.brain, { turn: BEFORE_BEAM, close: 2 });
  guardian.cd = 0;
  await lab.until(() => guardian.action?.name === 'beam', 240, 'the Guardian never aimed its beam', held);
  const pictured = await filmed(lab, 'deep', 'the Trial\'s Guardian aiming its beam at the hero in the Deep', DEEP_EYE,
    DEEP_LOOK, AIMED, held);
  // (the quest given back: its card would stand in the shots after it)
  endTrial();
  outOfRooms();
  Object.assign(trialsOf(), quest);
  G.profile.records.bestWave = bestWave;
  await lab.step(30);
  return pictured;
}
