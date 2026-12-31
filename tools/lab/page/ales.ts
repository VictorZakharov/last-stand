// What `lab ales` reads of the tavern's three beers (data/tavern.ts; from Kenneth: Oakheart Ale +5% health, Quickstep
// Cider +5% walking speed, Bramblebite Bitter +5% damage): each asked for, taken up and drunk by E as a player does, a
// new one taking the last one's place; then in a run, under each beer in turn and under none, the hero's most health,
// his way over a second with W held, and what one hit of his takes off a foe.
import { BREWS, BREW_IDS, type BrewId } from '../../../src/data/tavern';
import { hitEnemy } from '../../../src/combat/damage';
import { aleBoost } from '../../../src/game/aleBoost';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { talkAnswerable } from '../../../src/ui/screens/talk/talk';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { boundsOf } from './sceneApi.ts';
import { createKit } from '../../../src/core/materials';
import { buildMug, setMugBrew, setMugFill } from '../../../src/entities/models/flask';
import { cameraOn, shoot, studio } from './studio';
import { stand, useByE, viewAs } from './houses';
import { toVillage } from './village';
import { boxOf, type Lab, type Pictured, type Report } from './lab';
import { choosingAle, lastOffer, pickAle, takeMug, waitingMug } from './takeAle';
import { builtRoom } from './roomFrame';

const WAIT = 900;
/** frames of W before the way is read (his pace come up to), and frames it's read over */
const UP_TO_PACE = 40, READ = 60;
/** how far off 5% a gain may read */
const SLACK = 0.003;
/** the hit measured: its base damage, large enough that rounding says nothing */
const HIT = 1000;

/** the figures read of the hero: his most health, his way over a second, and what a hit of his takes */
interface Figures { health: number; way: number; hit: number }
/** the figure each beer raises */
const RAISES: Record<BrewId, keyof Figures> = { ale: 'health', cider: 'way', bitter: 'hit' };

/** A full mug of each brew side by side as they're made, from the front and from above. */
async function mugPictures(lab: Lab): Promise<Pictured['tiles']> {
  const scene = studio(true), kit = createKit(0xffc27a);
  const mugs = BREW_IDS.map((brew, i) => {
    const mug = buildMug(kit);
    setMugBrew(mug, brew);
    setMugFill(mug, 1);
    mug.rotation.y = Math.PI / 2; // The serving face points down -X at the bar, towards +Z here.
    mug.position.set((i - 1) * 0.13, 0, 0);
    scene.add(mug);
    return mug;
  });
  scene.updateMatrixWorld(true);
  const all = boundsOf(mugs[0]).union(boundsOf(mugs[1])).union(boundsOf(mugs[2]));
  const shots = [
    { name: 'front', camera: cameraOn(all, [0, 0.25, 1]) },
    { name: 'above', camera: cameraOn(all, [0, 1, 0.8]) },
  ];
  return (await shoot(lab, scene, shots)).tiles;
}

/** Compare the three tavern beers as served. */
export async function ales(lab: Lab, options: { canary: boolean }): Promise<Report> {
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  Object.assign(aleBoost, { brew: 'ale', waiting: false, waves: 0 });
  await toVillage(lab);
  await viewAs(lab, 'third');
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', WAIT, 'ales: the tavern never opened');
  const room = builtRoom('tavern'), tv = room.tavern?.(), him = villageObject('keeper')!;
  if (!tv) return { text: 'no keeper', problems: ['the tavern has no keeper seated'], moments };

  // --- the talk: every beer offered, every reply within the window ---
  // This check orders at the counter. keeperwelcome covers the hero's first visit and its 21 s film.
  (G.profile.talk ??= {}).keeper = { visits: 1, heard: ['start'] };
  await stand(lab, him.stand, Math.PI / 2);
  await lab.step(120);
  await useByE(lab, him, problems);
  await lab.until(talkAnswerable, WAIT, 'ales: his lines never all showed');
  // (the lab's slow boot offers a performance report over the screen: out of the pictures)
  document.getElementById('perf-ask')?.classList.add('hidden');
  const card = document.getElementById('talk')!;
  const replies = [...card.querySelectorAll('.tk-reply')];
  lines.push(`replies: ${replies.map((r) => r.textContent).join(' | ')}`);
  for (const part of [card.querySelector('.tk-box')!, ...replies]) {
    const box = boxOf(part);
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
      problems.push(`the talk leaves the window: ${(part.textContent ?? '').slice(0, 40)}`);
    }
  }
  // (his portrait is drawn a few frames after the card is up)
  await lab.step(30);
  moments.push(await lab.screen('talk', ['Bertram\'s replies']));
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(5);
  for (const brew of BREW_IDS) {
    const { name } = BREWS[brew].def;
    if (!replies.some((r) => r.textContent?.includes(name))) problems.push(`no ${name} in his replies`);
  }

  // (away from Bertram for them: his E Talk label is drawn over whatever the engine draws)
  await stand(lab, [him.stand[0] - 3, him.stand[1]], Math.PI / 2);
  await lab.step(3);
  moments.push({
    label: 'mugs',
    tiles: await mugPictures(lab),
    notes: [BREW_IDS.map(b => BREWS[b].def.name).join(', ')],
  });

  // --- each ordered on his card by its key and drunk in turn: its own mug, taking the last one's place ---
  for (const [i, brew] of BREW_IDS.entries()) {
    const { name } = BREWS[brew].def;
    await stand(lab, him.stand, Math.PI / 2);
    await useByE(lab, him, problems);
    await lab.until(talkAnswerable, WAIT, `ales: his card never came up for ${name}`);
    await lab.step(1, () => ({ keys: [String(i + 1)] }));
    await lab.until(() => waitingMug(tv) >= 0, WAIT, `ales: no ${name} was served`);
    const poured = tv.mugs.get(waitingMug(tv)).brew ?? 'ale';
    if (poured !== brew) problems.push(`asked for ${name}, served ${poured}`);
    await takeMug(lab, tv);
    await lab.until(choosingAle, 90, `ales: no choice for ${name} (${lastOffer})`);
    await pickAle(lab, 'drink');
    await lab.step(90);
    moments.push(lab.picture(`drinking-${brew}`, ['front'], [`drinking ${name}`], { focus: 'head', distance: 1.5 }));
    await lab.until(() => !G.player.casting?.skill.def.ale, 400, `ales: ${name} never finished`);
    await lab.step(5);
    document.getElementById('perf-ask')?.classList.add('hidden');
    const notice = document.querySelector('#ale-fortified .af-name')?.textContent ?? '';
    lines.push(`drunk ${name}: ${aleBoost.brew} waiting ${aleBoost.waiting}; notice "${notice}"`);
    if (aleBoost.brew !== brew || !aleBoost.waiting) problems.push(`${name} drunk, it isn't the beer waiting`);
    if (!notice.startsWith(name)) problems.push(`${name} drunk, the notice says "${notice}"`);
    moments.push(await lab.screen(`notice-${brew}`, [`${name} waiting for the next run`]));
  }

  // --- in a run: the last drunk is the one taken into it ---
  leaveRoom();
  await lab.step(10);
  const portal = villageObject('crypt')!;
  await stand(lab, portal.stand, 0);
  await useByE(lab, portal, problems);
  await lab.step(15);
  await lab.clickOn(document.querySelector<HTMLElement>('#btn-start')!);
  await lab.until(() => G.mode === 'run', WAIT, 'ales: the run never began');
  await lab.step(30);
  const last = BREW_IDS[BREW_IDS.length - 1];
  lines.push(`run began with ${aleBoost.waves} waves of ${aleBoost.brew}`);
  if (aleBoost.brew !== last || aleBoost.waves !== BREWS[last].waves)
    problems.push("the run didn't take the last beer");

  const figures = async (brew: BrewId | null): Promise<Figures> => {
    Object.assign(aleBoost, { brew: brew ?? 'ale', waiting: false, waves: brew ? BREWS[brew].waves : 0 });
    G.player.recomputeStats(G.player.equipped);
    G.run!.timer = 600;
    G.player.walkTo = null;
    G.player.vel.set(0, 0, 0);
    G.player.place(new Vec3(0, 0, 9), 0);
    await lab.step(30);
    if (brew) moments.push(await lab.screen(`run-${brew}`, [`in a run with ${BREWS[brew].def.name}`]));
    await lab.step(UP_TO_PACE, () => ({ keys: ['w'] }));
    const from = G.player.pos.clone();
    await lab.step(READ, () => ({ keys: ['w'] }));
    const way = Math.hypot(G.player.pos.x - from.x, G.player.pos.z - from.z);
    // (a foe for the hit alone, killed after it: left alive it walked into the next walk's way; the roll held at its
    // middle so there is no crit and no spread)
    const foe = lab.spawnFoe('husk', new Vec3(0, 0, -20));
    await lab.step(90);
    const random = Math.random;
    Math.random = () => 0.5;
    foe.life = HIT * 10;
    const hit = hitEnemy(foe, HIT, { by: G.player, skill: G.player.skillAt(SKILL_KEYS[0])!.def });
    hitEnemy(foe, HIT * 100, { by: G.player, skill: G.player.skillAt(SKILL_KEYS[0])!.def });
    Math.random = random;
    return { health: G.player.stats.maxLife, way, hit };
  };
  const bare = await figures(null);
  lines.push(`no beer: health ${bare.health.toFixed(0)}, way ${bare.way.toFixed(3)} m, hit ${bare.hit.toFixed(1)}`);
  for (const brew of BREW_IDS) {
    // (the canary: the beer left out as it's measured, which must be caught)
    const with_ = await figures(options.canary ? null : brew);
    const gains = (Object.keys(bare) as (keyof Figures)[]).map((k) => ({ k, gain: with_[k] / bare[k] - 1 }));
    lines.push(`${BREWS[brew].def.name}: ${gains.map((g) => `${g.k} ${(g.gain * 100).toFixed(2)}%`).join(', ')}`);
    const wrong = gains.filter((g) => Math.abs(g.gain - (g.k === RAISES[brew] ? 0.05 : 0)) > SLACK);
    if (options.canary) {
      if (!wrong.length) problems.push(`canary: ${BREWS[brew].def.name} left out went unseen`);
    } else
      for (const g of wrong) problems.push(`${BREWS[brew].def.name}: ${g.k} changed ${(g.gain * 100).toFixed(2)}%`);
  }
  return { text: lines.join('\n'), problems, moments };
}
