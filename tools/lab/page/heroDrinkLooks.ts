// The hero's drink as the player sees it (`lab tavern --looks --moments heroDrink`, Kenneth's notes): sat on a bar
// stool by E with a mug in hand, the mug kept held and undrunk as he sits, and walking while he drinks.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { BAR, BAR_STOOL_X, BAR_STOOLS } from '../../../src/data/tavern';
import { drinkChoice } from '../../../src/game/drinkChoice';
import { tavernLink } from '../../../src/net/tavernLink';
import { satWhole } from './sit';
import { framesUntil } from './keeperKit';
import { builtRoom } from './roomFrame';

/** The hero's moments: E on a bar stool with a mug in hand (he sits, nothing drunk), and walking as he drinks. */
export async function heroDrinkLooks(lab: Lab, tv: TavernKeeper, problems: string[]): Promise<Pictured[]> {
  const out: Pictured[] = [];
  const room = builtRoom('tavern').group, myId = tavernLink.self() || 'me';
  const give = async (): Promise<number> => {
    const id = tv.mugs.mugs.find((m) => m.place.at === 'shelf')?.id;
    if (id === undefined) return -1;
    tv.mugs.move(id, { at: 'hero', who: myId }, { full: 1, dirty: false, held: true });
    for (let f = 0; f < 60 && !drinkChoice.shown; f++) await lab.step(1);
    return id;
  };
  // (a mug in hand, the pointer on a bar stool, E: he goes to sit)
  const stoolZ = BAR_STOOLS[3];
  G.player.walkTo = null;
  G.player.place(room.localToWorld(new Vec3(BAR_STOOL_X - 0.9, 0, stoolZ + 0.6)), Math.PI / 2);
  G.player.sits = true;
  await lab.step(20);
  const held = await give();
  const stool = room.localToWorld(new Vec3(BAR_STOOL_X, 0.72, stoolZ));
  for (let f = 0; f < 40; f++) await lab.step(1, () => ({ aim: stool }));
  const lit = G.player.sitting.pointed;
  await lab.step(1, () => ({ keys: ['e'], aim: stool }));
  // (the mug read every frame till he's sat: still his, held at the lift, undrunk)
  let lost = '';
  const keeps = (): boolean => {
    const mug = held >= 0 ? tv.mugs.get(held) : undefined;
    if (!lost && (!mug || mug.place.at !== 'hero' || mug.held !== true || mug.full < 0.99)) {
      lost = mug ? `${mug.place.at}, ${mug.held ? 'held' : 'not held'}, full ${mug.full.toFixed(2)}` : 'no mug';
    }
    return satWhole(G.player.sitting.pose);
  };
  const sat = await framesUntil(lab, keeps, 600, () => ({ aim: stool }));
  await lab.step(20, () => ({ aim: stool }));
  keeps();
  if (!lit) problems.push('hero drink: the stool was never outlined before E');
  if (!sat) problems.push('hero drink: E on a stool with a mug never sat him');
  if (lost)
    problems.push(`hero drink: E on a stool with a mug: the mug wasn't kept held and undrunk as he sat (${lost})`);
  const said = lost ? `the mug NOT kept: ${lost}` : 'the mug still in his hand, held, undrunk';
  out.push(
    await lab.screen('42-sat-with-a-mug', [
      `E on a bar stool with a mug in hand: ${sat ? 'sat' : 'NOT sat'}, ${said}`,
    ])
  );
  // (close on the hand holding it: the drink's hand, his right as the ranger)
  out.push(lab.picture('42-sat-with-a-mug-close', ['front', 'left'], [`sat with his mug, close on its hand: ${said}`],
    { focus: 'handR', distance: 1.3 }));
  // (drunk sat down after; then up again)
  G.player.sits = false;
  G.player.sitting.clear();
  await lab.step(30);
  if (held >= 0) tv.mugs.move(held, { at: 'shelf', slot: held }, { full: 0, dirty: false, held: false });
  await lab.step(30);
  // (walking as he drinks, from his side at the swallows)
  G.player.place(room.localToWorld(new Vec3(BAR.x - 2.2, 0, 0.6)), Math.PI);
  await lab.step(20);
  const drunk = await give();
  if (drunk < 0) problems.push('hero drink: no mug to walk with');
  else {
    drinkChoice.choose('drink');
    for (let f = 0; f < 60; f++) await lab.step(1, () => ({ keys: ['w'] }));
    out.push(
      lab.picture(
        '43-walking-drinking',
        ['left', 'front'],
        ['walking at half his pace as he drinks, the mug at his lips'],
        { focus: 'head', distance: 2.2 }
      )
    );
    for (let f = 0; f < 50; f++) await lab.step(1, () => ({ keys: ['w'] }));
    out.push(await lab.screen('43-walking-drinking-top', ['walking as he drinks, from above']));
    await framesUntil(lab, () => G.player.casting === null, 600);
  }
  return out;
}
