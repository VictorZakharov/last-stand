// How a crossbow's shots leave (tools/lab `crossbow --parts tap,spread`; Victor's second review of #1685). Tapped, each
// must be loosed at once and whole in every view, and go where he aims even with his back to it ("make LMB release an
// arrow right away"). Held, Full Auto must spray wider as it fires ("max spread at 2sec firing... so you cannot land
// all headshots in a row"): bolts sent at a still foe's head, the share that strikes it early and late, and after the
// trigger is let go for a moment. A headshot is read off the foe's hits: with his crit chance at none, only a head
// makes a critical hit.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { ViewMode } from '../../../src/core/renderer';
import type { SkillKey } from '../../../src/types';
import type { Enemy } from '../../../src/entities/enemy';
import { G } from '../../../src/state';
import { bindKnown } from './cast';
import { ahead, frameTime, press, stand } from './crossbowSkills';
import { headAim, headJoint } from './headshots';

const VIEWS: ViewMode[] = ['top', 'third', 'first'];
const TAPPED: { weapon: string; key: SkillKey; impl: string }[] = [
  { weapon: 'Crossbow', key: 'mouse0', impl: 'nockShot' },
  { weapon: 'Crossbow', key: '2', impl: 'powderhead' },
  { weapon: 'Crossbow', key: '1', impl: 'piercingShot' },
  { weapon: 'Crossbow', key: '3', impl: 'snarebloom' },
  // (a bow's draws first: said beside them, held to nothing)
  { weapon: 'Hunting Bow', key: 'mouse0', impl: 'nockShot' },
];
/** the longest a crossbow's shot may take to leave once the button is up (ms: two frames) */
const AT_ONCE = 34;
const FAR = 12;
const LIVING = 1e6;

/** A husk that stands still at `at` with life to spare, each hit on it told. */
async function mark(lab: Lab, at: Vec3, hit: (critical: boolean) => void): Promise<{ foe: Enemy; hold: () => void }> {
  const foe = lab.spawnFoe('husk', at);
  Object.assign(foe, { def: { ...foe.def, ai: 'idle', evade: undefined } });
  const take = foe.takeDamage.bind(foe);
  foe.takeDamage = (amount, info) => {
    hit(!!info?.crit);
    return take(amount, info);
  };
  await lab.until(() => foe.spawning <= 0, 120, 'the husk never rose');
  const hold = (): void => {
    foe.pos.set(at.x, foe.pos.y, at.z);
    foe.life = LIVING;
    foe.cd = 99;
    G.player.stats.crit = 0;
    G.player.energy = G.player.stats.maxEnergy;
  };
  return { foe, hold };
}

/** One tap of a frame: the ms from the button let go to the shot, and its power (null: it never left). */
async function tapped(lab: Lab, key: SkillKey, aim: Vec3,
  hold?: () => void): Promise<{ ms: number; power: number } | null> {
  const hero = G.player, fire = hero.fire.bind(hero);
  let shot: { frame: number; power: number } | null = null, frame = 0;
  hero.fire = (known, target, power = 1) => {
    shot ??= { frame, power };
    fire(known, target, power);
  };
  for (; frame < 60; frame++) {
    await lab.step(1, () => ({ ...(frame === 0 ? press(key) : {}), aim, sight: aim }), hold);
  }
  const left = shot as { frame: number; power: number } | null;
  return left && { ms: left.frame * frameTime() * 1000, power: left.power };
}

/** Each shot tapped in each view, then one tapped from above with his back to its foe. */
export async function tapPart(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  for (const { weapon, key, impl } of TAPPED) {
    const said: string[] = [];
    for (const view of VIEWS) {
      await stand(lab, weapon, view);
      bindKnown(impl);
      const aim = G.player.pos.clone().addScaledVector(ahead(), FAR);
      await lab.step(20, () => ({ aim, sight: aim }));
      const shot = await tapped(lab, key, aim);
      said.push(`${view} ${shot ? `${shot.ms.toFixed(0)} ms at ${Math.round(shot.power * 100)}%` : 'never'}`);
      if (!shot) problems.push(`${weapon}: ${impl} tapped in the ${view} view never left`);
      else if (weapon === 'Crossbow' && (shot.ms > AT_ONCE || shot.power < 0.99)) problems.push(`${
        impl} tapped in the ${view} view leaves ${shot.ms.toFixed(0)} ms after the click at ${
        Math.round(shot.power * 100)}%, not at once and whole`);
    }
    lines.push(`${weapon}, ${impl} tapped: ${said.join(', ')}`);
  }
  await stand(lab, 'Crossbow', 'top');
  bindKnown('nockShot');
  let struck = 0;
  const front = G.player.pos.clone().addScaledVector(ahead(), FAR);
  const at = G.player.pos.clone().setY(0).addScaledVector(ahead(), -5);
  const { hold } = await mark(lab, at, () => { struck++; });
  await lab.step(20, () => ({ aim: front, sight: front }), hold);
  await tapped(lab, 'mouse0', at.clone().setY(1), hold);
  lines.push(`tapped at a foe behind him, from above: ${struck ? 'struck' : 'missed'}`);
  if (!struck) problems.push('a tap at a foe behind him missed it');
}

const SPREAD = { off: 8, rounds: 8, hold: 4, early: 0.5, late: 2, rest: 2, gap: 0.25, again: 0.6 };
/** what the shares must be. A stream that never strays strikes the head two times in three (the husk flinches from
 *  under the next bolt), so the early bolts are held to near that and the late ones to well under it. */
const MEANT = { early: 0.38, late: 0.35, lateLeast: 0.06, fall: 0.6 };

interface Bolt { at: number; head: boolean }

/** Full Auto held `held` s at `foe`'s head: every bolt, by the time since the first, and whether it struck the head. */
async function burst(lab: Lab, held: number, foe: Enemy, hold: () => void,
  hits: Bolt[]): Promise<Bolt[]> {
  const bolts: Bolt[] = [], hero = G.player, joint = headJoint(foe), was = new Vec3();
  const point = headAim(foe) ?? new Vec3();
  joint?.getWorldPosition(was);
  const off = point.clone().sub(was);
  hits.length = 0;
  let seen = 0;
  for (let t = 0; t < held + 0.4; t += frameTime()) {
    const aim = joint!.getWorldPosition(new Vec3()).add(off);
    await lab.step(1, () => ({ ...(t < held ? press('mouse2') : {}), aim, sight: aim }), hold);
    const shots = (hero.channel?.state as { shots?: number } | undefined)?.shots ?? seen;
    if (shots > seen) bolts.push({ at: G.time, head: false });
    seen = Math.max(seen, shots);
  }
  for (const hit of hits) {
    // (each bolt is in the air some 0.12 s, the next 0.2 s behind it)
    const bolt = bolts.filter((each) => each.at < hit.at - 0.04).pop();
    if (bolt && hit.head) bolt.head = true;
  }
  const first = bolts[0]?.at ?? 0;
  return bolts.map((bolt) => ({ at: bolt.at - first, head: bolt.head }));
}

const share = (bolts: Bolt[]): number => bolts.filter((bolt) => bolt.head).length / Math.max(1, bolts.length);
const percent = (part: number): string => `${Math.round(part * 100)}%`;

/** Full Auto's headshots early, late and after a short let-go. `canary`: its stray never grown,
 *  which must be caught. */
export async function spreadPart(lab: Lab, canary: boolean, lines: string[], problems: string[]): Promise<void> {
  const def = G.player.cls.skills.find((skill) => skill.impl === 'rattlebox')!;
  const strays = def.strays!, most = strays.most;
  const found: string[] = [];
  if (canary) strays.most = def.spread!;
  try {
    await stand(lab, 'Crossbow', 'third');
    bindKnown('rattlebox');
    const hits: Bolt[] = [];
    const at = G.player.pos.clone().setY(0).addScaledVector(ahead(), SPREAD.off);
    const { foe, hold } = await mark(lab, at, (head) => { hits.push({ at: G.time, head }); });
    const aim = at.clone().setY(1.6).copy(headAim(foe) ?? at), rest = (time: number): Promise<unknown> =>
      lab.step(Math.round(time / frameTime()), () => ({ aim, sight: aim }), hold);
    await rest(0.5);
    const all: Bolt[] = [], again: Bolt[] = [];
    for (let round = 0; round < SPREAD.rounds; round++) {
      all.push(...await burst(lab, SPREAD.hold, foe, hold, hits));
      // (0.4 s of the let-go is the last bolts' flight: the next hold's own)
      if (SPREAD.gap > 0.4) await rest(SPREAD.gap - 0.4);
      again.push(...(await burst(lab, 0.4 + SPREAD.again, foe, hold, hits)).slice(0, 3));
      await rest(SPREAD.rest);
    }
    const early = all.filter((bolt) => bolt.at <= SPREAD.early), late = all.filter((bolt) => bolt.at >= SPREAD.late);
    const [e, l, a] = [share(early), share(late), share(again)];
    lines.push(`Full Auto at a husk's head ${SPREAD.off} m off, over ${SPREAD.rounds} holds: ${
      percent(e)} headshots in the first ${SPREAD.early} s (${early.length} bolts), ${
      percent(l)} after ${SPREAD.late} s (${late.length}), ${
      percent(a)} in the first three bolts after letting go for 0.4 s (${again.length})`);
    if (early.length < 16 || late.length < 50) found.push('too few bolts were loosed (measured nothing)');
    if (e < MEANT.early) found.push(`only ${percent(e)} of the first bolts strike the head aimed at`);
    if (l > MEANT.late || l > e * MEANT.fall) {
      found.push(`${percent(l)} of the bolts after ${SPREAD.late} s are still headshots`);
    }
    if (l < MEANT.lateLeast) found.push(`only ${percent(l)} of the late bolts strike the head: it's no use held`);
    if (a > (e + l) / 2 + 0.2) found.push(`letting go for a moment gives ${percent(a)} headshots back`);
  } finally {
    strays.most = most;
  }
  if (!canary) problems.push(...found);
  else {
    const caught = found.some((said) => said.includes('still headshots'));
    lines.push(`canary: a stray that never grows ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('the canary\'s true stream went unseen');
  }
}
