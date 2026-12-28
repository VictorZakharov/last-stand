// Where the village dummy's head actually goes as a real skill hits it.
import { Vec3 } from './sceneApi.ts';
import { YARD_DUMMIES } from '../../../src/data/village';
import type { Enemy } from '../../../src/entities/enemy';
import { inYard } from '../../../src/game/village';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import type { Lab, Pictured, Report } from './lab';

/** Whether to plant the old behavior or capture the impact poses. */
export interface DummyHitOptions {
  canary: boolean;
  pictures: boolean;
}

const FROM_SIDES = [
  ['west', new Vec3(1, 0, 0)],
  ['east', new Vec3(-1, 0, 0)],
  ['north', new Vec3(0, 0, 1)],
  ['south', new Vec3(0, 0, -1)],
] as const;
const ATTACKS = { warrior: 'cleave', ranger: 'nockShot', mage: 'starfall' } as const;

/** How nearly the dummy is to tip straight away from the blow (1: exactly). A cut across takes it the way the weapon
 * goes, so
 *  it's only never to tip towards him. */
const AWAY = { shot: 0.93, cut: 0.1 } as const;

/** Launch a known skill and return the horizontal direction the dummy should move. */
function strike(lab: Lab, dummy: Enemy, outward: Vec3, attack: string): Vec3 {
  const hero = lab.player;
  const skill = hero.skillOf(attack);
  if (!skill) throw new Error(`lab: the ${hero.cls.id} does not know ${attack}`);
  const target = dummy.pos.clone();
  if (skill.def.impl === ATTACKS.mage) target.addScaledVector(outward, -1.6);
  else target.y = dummy.obj.position.y + dummy.height * 0.56;
  hero.energy = hero.stats.maxEnergy;
  hero.fire(skill, target);
  if (skill.def.impl !== ATTACKS.ranger) return outward;

  const arrow = G.projectiles.find((shot) => !shot.hostile && shot.alive);
  if (!arrow) throw new Error('lab: Nockshot did not launch an arrow');
  const flight = new Vec3(arrow.vel.x, 0, arrow.vel.z).normalize();
  if (flight.dot(outward) < 0.85) throw new Error('lab: the arrow did not fly in from the named side');
  // The archer changes sides after release. The dummy must still follow the arrow.
  const other = dummy.pos.clone().addScaledVector(outward, 1.6);
  other.y = groundHeight(other.x, other.z);
  hero.place(other, hero.facing);
  return flight;
}

/** Tap the Warrior's blow at the dummy, as a player does: told to fire with no button pressed, he never cuts. */
async function tap(lab: Lab, dummy: Enemy): Promise<void> {
  const aim = dummy.pos.clone();
  aim.y = dummy.obj.position.y + dummy.height * 0.56;
  await lab.step(3, () => ({ m0: true, aim }));
  await lab.step(1, () => ({ aim }));
}

/** Play four attacks on the middle yard dummy and measure the first swing, rebound and settling. */
export async function measureDummyHit(lab: Lab, { canary, pictures }: DummyHitOptions): Promise<Report> {
  if (G.mode !== 'menu' || G.arena.place !== 'village') throw new Error('lab: expected the village lobby');
  const [x, z] = YARD_DUMMIES[1];
  const dummy = G.enemies.find((foe) => foe.meter && Math.hypot(foe.pos.x - x, foe.pos.z - z) < 0.1);
  if (!dummy?.meter || !dummy.model.head) throw new Error('lab: no middle training dummy with a head and meter');
  const meter = dummy.meter;
  const head = dummy.model.head;
  await lab.until(() => !dummy.invulnerable, 150, 'the dummy never became targetable');
  const kick = dummy.model.impact;
  if (canary && !kick) throw new Error('lab: no directional impact to plant');
  if (canary) dummy.model.impact = () => kick!(0, 1);
  const attack: string = ATTACKS[lab.player.cls.id as keyof typeof ATTACKS];
  const cases = FROM_SIDES.map(([side, outward]) => ({ side, outward, attack }));
  if (attack === ATTACKS.mage && !canary) cases.push({ side: 'west', outward: FROM_SIDES[0][1],
    attack: 'glacialNova' });
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  let wrongWays = 0;
  try {
    for (const test of cases) {
      const { side, outward, attack } = test;
      const label = `${attack} from ${side}`;
      const stand = dummy.pos.clone().addScaledVector(outward, -1.6);
      // For the area attack, the caster is to the side of the blast's direction.
      if (attack === ATTACKS.mage) stand.add(new Vec3(-outward.z, 0, outward.x));
      if (!inYard(stand.x, stand.z)) throw new Error(`lab: the ${side} attack started outside the yard`);
      stand.y = groundHeight(stand.x, stand.z);
      lab.player.walkTo = null;
      lab.player.place(stand, Math.atan2(outward.x, outward.z));
      await lab.step(3);
      const atRest = head.getWorldPosition(new Vec3());
      const before = meter.burst;
      const expected = attack === ATTACKS.warrior ? outward : strike(lab, dummy, outward, attack);
      if (attack === ATTACKS.warrior) await tap(lab, dummy);
      await lab.until(() => meter.burst.hits !== before.hits || meter.burst.total !== before.total, 90,
        `the attack from ${side} never registered on the dummy's damage meter`);
      if (attack === 'glacialNova' && dummy.frozen <= 0) problems.push(`${label}: the dummy never froze`);

      const swing: Vec3[] = [head.getWorldPosition(new Vec3()).sub(atRest)];
      swing.push(...await lab.step(14, undefined, (frame) => {
        if (pictures && frame === 10 && (side === 'east' || side === 'west')) {
          moments.push(lab.picture(label, ['plan'], [], { at: atRest, distance: 3.8 }));
        }
        return head.getWorldPosition(new Vec3()).sub(atRest);
      }));
      const flat = (v: Vec3) => Math.hypot(v.x, v.z);
      const first = swing.find((offset) => flat(offset) > 0.03);
      if (!first) problems.push(`${label}: the hit did not visibly tip the dummy`);
      const alignment = first ? first.dot(expected) / flat(first) : 0;
      if (first && alignment < (attack === ATTACKS.warrior ? AWAY.cut : AWAY.shot)) {
        wrongWays++;
        if (!canary) problems.push(`${label}: the dummy did not tip away from the blow`);
      }
      const rebound = await lab.step(28, undefined, () => head.getWorldPosition(new Vec3()).sub(atRest));
      const reversed = rebound.some((offset) => offset.dot(first ?? expected) < -0.001);
      if (!reversed && attack !== ATTACKS.mage) problems.push(`${label}: the dummy did not rebound`);
      await lab.step(180);
      const drift = flat(head.getWorldPosition(new Vec3()).sub(atRest));
      if (drift > 0.01) problems.push(`${label}: the dummy did not settle back upright`);
      lines.push(`${label}: direction agreement ${alignment.toFixed(2)}, settled within ${(drift * 100).toFixed(2)} `
        + `cm`);
    }
  } finally {
    dummy.model.impact = kick;
  }
  if (canary) {
    if (wrongWays !== 3) problems.push(`the fixed-direction canary should fail three approaches, caught ${wrongWays}`);
    lines.push(`fixed-direction canary: ${wrongWays}/3 wrong directions detected`);
  }
  return { text: lines.join('\n'), problems, moments };
}
