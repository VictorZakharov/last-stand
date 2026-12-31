// Attack/block regression (#399), driven through the real input and independent touch captures.
import type { Lab, Report, Pictured } from './lab';
import { middleOf } from './lab';
import { G } from '../../../src/state';
import { input } from '../../../src/core/input';
import { hurtPlayer } from '../../../src/combat/damage';
import { element, showTouchControls } from './touchStick';
import type { Player } from '../../../src/entities/player';

/** Plant a guard that fails to lower and require the regression to detect it. */
export interface GuardOptions {
  canary: boolean;
}

const blocking = (hero: Player): boolean => Boolean(hero.channel?.skill.def.block);
const shieldHeld = () => ({ m2: true });

/** the two blows the raised shield is tried with, as shares of the most it holds: one within it, one past it */
const WITHIN = 2 / 3;
const PAST = 1.5;

/** The most of one blow his raised shield holds, as the game works it out: nothing with it lowered. */
const heldBy = (hero: Player): number => hero.stats.blockAmount * (hero.channel?.skill.def.block ?? 0);

type Check = (condition: boolean, message: string) => void;
type GuardView = 'third' | 'first';

interface GuardCase {
  lab: Lab;
  hero: Player;
  check: Check;
  moments: Pictured[];
}

interface ViewCase extends GuardCase {
  view: GuardView;
}

interface TouchCase extends GuardCase {
  shield: HTMLElement;
  attack: HTMLElement;
}

async function checkAttackWindow(scenario: ViewCase): Promise<void> {
  const { lab, hero, check, moments, view } = scenario;
  await lab.step(20, shieldHeld);
  check(blocking(hero), `${view}: shield was never raised`);
  // (drawn as it stands: `screen` steps frames of its own with no button held, and the shield was down for the blow)
  moments.push(await lab.screenNow(`${view}-guard`));
  const blow = heldBy(hero) * WITHIN;
  checkHeldBlow(scenario, 'raised guard', blow);

  await lab.step(1, () => ({ m0: true, m2: true }));
  check(hero.casting?.skill.def.impl === 'cleave', `${view}: attack could not begin while blocking`);
  check(!blocking(hero), `${view}: raised block remained active during the swing`);
  check(hurtPlayer(hero, blow) === blow, `${view}: swing did not expose the hero to a frontal hit`);
  let protectedSwingFrames = 0;
  const watchSwing = (): void => {
    if (hero.casting && blocking(hero)) protectedSwingFrames++;
  };
  await lab.step(7, shieldHeld, watchSwing);
  moments.push(await lab.screenNow(`${view}-swing-shield-down`));
  for (let frame = 0; frame < 120 && hero.casting; frame++) await lab.step(1, shieldHeld, watchSwing);
  check(!hero.casting, `${view}: swing never finished`);
  check(blocking(hero), `${view}: shield did not return in the update that ended the attack`);
  await lab.step(15, shieldHeld);
  check(protectedSwingFrames === 0, `${view}: shield protected an unfinished swing`);
  moments.push(await lab.screenNow(`${view}-guard-returned`));
  hero.guardUntil = 0;
  checkHeldBlow(scenario, 'resumed guard', blow);
}

/** A blow the raised shield holds: none of it reaches him, and the shield stays up. */
function checkHeldBlow({ hero, check, view }: ViewCase, guard: string, blow: number): void {
  const holds = heldBy(hero);
  const taken = hurtPlayer(hero, blow);
  const said = `${taken.toFixed(1)} of ${blow.toFixed(1)} taken, the shield holding ${holds.toFixed(1)}`;
  check(holds > 0 && taken === 0, `${view}: ${guard} did not block the frontal hit (${said})`);
  check(blocking(hero), `${view}: ${guard} fell to a blow it holds`);
}

/** A blow past what the raised shield holds: the rest reaches him and his guard breaks, until he has recovered. */
async function checkBrokenGuard({ lab, hero, check, view }: ViewCase): Promise<void> {
  const holds = heldBy(hero);
  const past = holds * (PAST - 1);
  const taken = hurtPlayer(hero, holds * PAST);
  check(holds > 0 && Math.abs(taken - past) < 0.01,
    `${view}: a blow past the shield let ${taken.toFixed(1)} through, not ${past.toFixed(1)}`);
  check(!blocking(hero) && hero.guardBroken > G.time, `${view}: a blow past the shield did not break the guard`);
  await lab.step(2, shieldHeld);
  check(!blocking(hero), `${view}: a broken guard was raised again at once`);
  hero.guardBroken = 0;
  await lab.step(1, shieldHeld);
  check(blocking(hero), `${view}: the guard never came back once he had recovered`);
}

function checkFailedCasts(scenario: ViewCase): void {
  const { hero, check, view } = scenario;
  // A failed Iron Bellow must leave the current channel and its visual ward alone.
  const bellow = hero.known.get('ironBellow')!;
  const original = hero.channel;
  hero.cooldowns.set('ironBellow', 5);
  check(!hero.tryCast(bellow, '4') && hero.channel === original, `${view}: cooldown failure dropped the guard`);
  hero.cooldowns.delete('ironBellow');
  const energy = hero.energy;
  hero.energy = 0;
  check(!hero.tryCast(bellow, '4') && hero.channel === original, `${view}: energy failure dropped the guard`);
  hero.energy = energy;
}

async function checkGuardRecovery(scenario: ViewCase): Promise<void> {
  const { lab, hero, check, view } = scenario;
  const energy = hero.energy;
  // No free re-raise when the swing ends with too little energy, or while the guard is broken.
  await lab.step(1, () => ({ m0: true, m2: true }));
  const ending = hero.casting;
  check(Boolean(ending), `${view}: low-energy case never started a swing`);
  if (ending) ending.t = ending.dur - window.__labClock.frame / 2000;
  const regeneration = hero.stats.energyRegen;
  hero.stats.energyRegen = 0;
  hero.energy = 0;
  await lab.step(1, shieldHeld);
  check(!hero.casting && !blocking(hero), `${view}: guard resumed without energy`);
  hero.energy = energy;
  hero.guardBroken = G.time + 1;
  await lab.step(2, shieldHeld);
  check(!blocking(hero), `${view}: staggered hero raised a guard`);
  hero.guardBroken = 0;
  hero.stats.energyRegen = regeneration;
  await lab.step(1, shieldHeld);
  check(blocking(hero), `${view}: recovered guard did not resume`);
}

async function checkReleasedBlock(scenario: ViewCase): Promise<void> {
  const { lab, hero, check, view } = scenario;
  // Let block go while the sword is still in motion: it must not resume itself.
  await lab.step(1, () => ({ m0: true, m2: true }));
  check(Boolean(hero.casting), `${view}: release case never started an attack`);
  await lab.until(() => !hero.casting, 120, 'released-block swing never ended');
  check(!blocking(hero), `${view}: released guard came back`);
  const tempest = hero.known.get('tempest')!;
  hero.startChannel(tempest, '1');
  check(!hero.tryCast(hero.known.get('cleave')!, 'mouse0'), `${view}: another channel became interruptible`);
  hero.stopChannel();
}

async function checkCanary(scenario: GuardCase): Promise<void> {
  const { lab, hero, check } = scenario;
  await lab.step(1, shieldHeld);
  const stop = hero.stopChannel;
  hero.stopChannel = () => {};
  let caught = false;
  try {
    hero.tryCast(hero.known.get('cleave')!, 'mouse0');
    caught = Boolean(hero.casting) && blocking(hero);
  } finally {
    delete (hero as { stopChannel?: unknown }).stopChannel;
    stop.call(hero);
  }
  check(caught, 'canary: a guard that stayed raised during the swing was missed');
  await lab.until(() => !hero.casting, 120, 'canary swing never finished');
}

/** Run each combat case in order, with the same fixture and pose history as the original regression. */
async function checkView(lab: Lab, view: GuardView, check: Check, moments: Pictured[], canary: boolean): Promise<void> {
  await lab.setup({ gear: 'shield', view });
  const hero = lab.player;
  hero.sandbox = false;
  hero.stats.block = 0;
  hero.stats.blockAmount = 20;
  hero.stats.armor = 0;
  hero.guardUntil = 0;
  const scenario = { lab, hero, view, check, moments };
  await checkAttackWindow(scenario);
  await checkBrokenGuard(scenario);
  checkFailedCasts(scenario);
  await checkGuardRecovery(scenario);
  await checkReleasedBlock(scenario);
  if (canary) await checkCanary(scenario);
}

async function checkTouchAttack(scenario: TouchCase): Promise<void> {
  const { lab, hero, check, shield, attack, moments } = scenario;
  await lab.touchDown(middleOf(shield), 1);
  await lab.step(5);
  check(blocking(hero), 'touch: shield did not take its hold');
  await lab.touchDown(middleOf(attack), 2);
  await lab.step(1);
  check(input.touch.has('mouse0') && input.touch.has('mouse2'), 'touch: second skill finger displaced the shield');
  check(Boolean(hero.casting) && !blocking(hero), 'touch: attack did not lower the shield');
  await lab.touchUp(2);
  await lab.until(() => !hero.casting, 120, 'touch attack never finished');
  check(blocking(hero), 'touch: held shield did not return after attack');
  moments.push(await lab.screen('touch-guard-returned'));
}

async function checkTouchRelease(scenario: TouchCase): Promise<void> {
  const { lab, hero, check, attack } = scenario;
  await lab.touchDown(middleOf(attack), 2);
  await lab.step(1);
  await lab.touchUp(1);
  await lab.touchUp(2);
  await lab.until(() => !hero.casting, 120, 'touch release attack never finished');
  check(!blocking(hero) && input.touch.size === 0, 'touch: released fingers left a held guard or attack');
}

async function checkLostCapture(scenario: TouchCase): Promise<void> {
  const { lab, hero, check, shield } = scenario;
  let captured = -1;
  shield.addEventListener('pointerdown', (event) => { captured = event.pointerId; }, { once: true });
  await lab.touchDown(middleOf(shield), 1);
  await lab.step(2);
  check(captured >= 0 && blocking(hero), 'touch: cancellation control never held a shield');
  let lost = false;
  shield.addEventListener('lostpointercapture', () => { lost = true; }, { once: true });
  // (the capture lost as the browser loses it, an element gone or a system gesture: its own capture let go by the
  // page, Chrome never told a touch's press, before its next event or after, and this check failed since it was
  // written; what it checks is the game letting the shield go as the loss comes)
  if (captured >= 0) {
    const loss = { pointerId: captured, pointerType: 'touch', bubbles: true };
    shield.dispatchEvent(new PointerEvent('lostpointercapture', loss));
  }
  await window.__labClock.realFrame();
  await lab.step(1);
  const held = `the key ${input.touch.has('mouse2') ? 'held' : 'let go'}, ` +
    `${blocking(hero) ? 'blocking' : 'not blocking'}`;
  const heard = lost ? 'its loss heard' : 'its loss never heard';
  check(!input.touch.has('mouse2') && !blocking(hero), `touch: lost capture left block held (${held}; ${heard})`);
  await lab.touchUp(1);
}

async function checkTouch(lab: Lab, check: Check, moments: Pictured[]): Promise<void> {
  await lab.setup({ gear: 'shield', view: 'third' });
  await showTouchControls(lab);
  const scenario = {
    lab,
    hero: lab.player,
    check,
    moments,
    shield: element('#touch-skills .tk-mouse2'),
    attack: element('#touch-skills .tk-mouse0'),
  };
  await checkTouchAttack(scenario);
  await checkTouchRelease(scenario);
  await checkLostCapture(scenario);
}

/** Check the guard's combat window, release/cost failures, touch path and existing pose transitions. */
export async function guard(lab: Lab, options: GuardOptions): Promise<Report> {
  if (lab.player.cls.id !== 'warrior') throw new Error('guard needs --class warrior');
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const check: Check = (condition, message) => {
    if (!condition) problems.push(message);
  };
  for (const view of ['third', 'first'] as const) {
    await checkView(lab, view, check, moments, options.canary && view === 'third');
  }
  await checkTouch(lab, check, moments);
  return {
    text: 'third/first person: blows the shield holds and one past it, attack window, immediate guard return, release, '
      + 'failed casts and channel isolation; two touch fingers: hold, attack, resume and release checked',
    problems,
    moments,
  };
}
