// `lab ui`'s `bookClicks` state: the skill book open over the bag's key bar in the training yard, where skills are cast
// (from play: "it triggers the ability instead of clicking which ability to switch"). A key clicked must be picked, a
// skill clicked must go onto it, and neither, nor a click on the ground, nor a skill's key pressed, may cast. With the
// book shut again the same key must cast, or the check measured nothing. Its canary lets him cast with the book open.
import { G } from '../../../../src/state';
import { SKILL_KEYS } from '../../../../src/loot/loadout';
import { barLayout } from '../../../../src/ui/menus';
import { yardToWorld } from '../../../../src/data/village';
import { showPanels, panelsBack } from '../lobbyPanels';
import { caught, type Found, type Steps } from '../uiKit';
import { middleOf, type Lab, type PagePoint, type Pictured } from '../lab';
import type { SkillKey } from '../../../../src/types';

/** the key clicked, and the frames each press is held and followed */
const BOUND: SkillKey = 'mouse0';
const HELD = 6;
/** a skill's key on the keyboard, pressed with the book open and shut */
const CAST_KEY: SkillKey = '1';
const PLANT = 'the skill book open';

let kept: { x: number; z: number; loadout: Record<string, string | null> } | null = null;

/** the screen as each press is held: on a broken build he is swinging in them */
let pictures: Pictured[] = [];

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: bookClicks: no ${selector}`);
  return found;
};

/** Whether the hero is casting, channelling or aiming anything now. */
const casting = (): boolean => !!(G.player.casting || G.player.channel || G.player.aiming);

/** Whether the left button pressed and held at `at` had him cast. */
async function pressCasts(lab: Lab, at: PagePoint, name: string): Promise<boolean> {
  await lab.mouseDown(at);
  const held = await lab.step(HELD, undefined, casting);
  pictures.push(await lab.screen(name));
  await lab.mouseUp(at);
  const after = await lab.step(HELD, undefined, casting);
  return [...held, ...after].includes(true);
}

/** Whether `CAST_KEY` held had him cast. */
async function keyCasts(lab: Lab): Promise<boolean> {
  const held = await lab.step(HELD, () => ({ keys: [CAST_KEY] }), casting);
  const after = await lab.step(HELD, undefined, casting);
  return [...held, ...after].includes(true);
}

const STATE: Steps = {
  order: 175,
  async open(lab) {
    pictures = [];
    const hero = G.player;
    kept = { x: hero.pos.x, z: hero.pos.z, loadout: { ...hero.loadout } };
    const [x, z] = yardToWorld(0, 0);
    hero.pos.set(x, hero.pos.y, z);
    await showPanels(lab, 'inventory');
    await lab.step(20);
    if (!hero.armed) throw new Error('lab: ui: bookClicks: he stands where no skill is cast');
    if (barLayout()) await lab.clickOn(element('#bb-toggle'));
    await lab.step(4);
  },
  async close(lab) {
    const hero = G.player;
    if (barLayout() && document.querySelector('#hud.book-open')) element('#bb-toggle').click();
    if (kept) {
      for (const key of SKILL_KEYS) hero.bind(key, kept.loadout[key] ?? null);
      hero.pos.set(kept.x, hero.pos.y, kept.z);
    }
    kept = null;
    panelsBack();
    await lab.step(3);
  },
  async check(canary, lab): Promise<Found> {
    if (!barLayout()) return { lines: ['  one panel at a time: no key bar to click in the yard'], problems: [] };
    const hero = G.player;
    const problems: string[] = [];
    if (canary)
      Object.defineProperty(hero, 'rebinding', { configurable: true, get: () => false, set: () => undefined });
    try {
      const wanted = [...document.querySelectorAll<HTMLElement>('#spellbook .slot:not(.unusable)')]
        .find((slot) => slot.dataset.impl && slot.dataset.impl !== hero.loadout[BOUND]);
      const skill = wanted?.dataset.impl;
      if (!wanted || !skill) throw new Error('lab: ui: bookClicks: no other skill in the book');
      const key = element('#hotbar').children[SKILL_KEYS.indexOf(BOUND)];
      if (await pressCasts(lab, middleOf(key), 'book-key')) {
        problems.push(`${PLANT}: a click on a key cast its skill`);
      }
      if (!key.classList.contains('picking')) problems.push('a click on a key didn\'t pick it');
      if (await pressCasts(lab, middleOf(wanted), 'book-skill')) problems.push(`${PLANT}: a click on a skill cast one`);
      if (hero.loadout[BOUND] !== skill) problems.push(`${skill} clicked, the key holds ${hero.loadout[BOUND]}`);
      if (await pressCasts(lab, { x: innerWidth * 0.3, y: innerHeight * 0.35 }, 'book-ground')) {
        problems.push(`${PLANT}: a click on the ground cast a skill`);
      }
      if (await keyCasts(lab)) problems.push(`${PLANT}: key ${CAST_KEY} cast its skill`);
      await lab.clickOn(element('#bb-toggle'));
      await lab.step(4);
      const shut = await keyCasts(lab);
      if (!shut && !canary)
        problems.push(`the book shut, key ${CAST_KEY} casts nothing: this check measured nothing`);
      return {
        lines: [`  ${skill} put on the left button by two clicks; the book shut, key ${CAST_KEY} casts: ${shut}`],
        problems,
      };
    } finally {
      if (canary) {
        Reflect.deleteProperty(hero, 'rebinding');
        hero.rebinding = false;
      }
    }
  },
  async pictures() {
    return pictures;
  },
  canary: caught({ name: PLANT, what: 'casting let on with the book open' }),
};
export default STATE;
