// AI heroes on two production pages of the Patch player, played by the room's server: an all-AI party against both
// pages' players, whose server is lost and taken up again and whose leader goes, and a mixed party, one page's hero
// beside AI ones, who falls and is raised. The pages have no hooks: what they do is read off the wire and their
// markup (patchPages.mjs).
import assert from 'node:assert/strict';
import { events, meanwhile, play, restart, standing, strike } from './patchPlay.mjs';
import { press } from './patchPages.mjs';

const HEROES = 3;
/** how many of the AI heroes' reports are a while of fighting: some seconds of a party's */
const A_WHILE = 100;
/** how far round a fallen hero the foes are felled: an AI hero comes from 12 m with none within 5 m of him */
const CLEARED = 18;
/** what the server alone may say of an AI hero, and of the world */
const HERO_WORDS = ['aie', 'aip'];

/** Every message of kind `t` the server has told, or the page of player `id` has said. */
const told = (patch, t) => patch.told.filter(({ data }) => data?.t === t).map(({ data }) => data);
const said = (patch, id, t) => patch.heard
  .filter(({ from, packet }) => from === id && packet.data?.t === t)
  .map(({ packet }) => packet.data);

/** Whether an AI hero has done `what` (a report's action), as the server told it. */
const did = (patch, what) => told(patch, 'aie').some(({ a }) => a.some(({ t }) => t === what));

/** The AI heroes a page shows in its party's frames. */
const aiFrames = (page) => page.evaluate(() => [...document.querySelectorAll('#party .pf-name')]
  .map(({ textContent }) => textContent)
  .filter((name) => name.endsWith('(AI)')));

/** No page simulates the fight or plays an AI hero, in what it has said from `since` on. */
function serverPlaysAlone(patch, since = 0) {
  const played = patch.heard.slice(since)
    .filter(({ packet }) => packet.ch === 'w' || HERO_WORDS.includes(packet.data?.t));
  assert.deepEqual(played, [], 'a page played the server\'s fight');
}

/** The foe player `id` holds now, as the server last said. */
function heldBy(patch, id) {
  const last = told(patch, 'vsy').findLast(({ by }) => by === id);
  return last && standing(patch).includes(last.id) ? last.id : null;
}

/** The page's player takes a foe, another as one is felled, and walks it by W. */
async function steerFoe(patch, server, id) {
  const page = patch.pages[id];
  const { key } = patch.room.memory.fights[server].start.versus;
  let ticks = 0;
  const steered = () => {
    const foe = standing(patch).at(-1);
    if (heldBy(patch, id) === null && foe !== undefined && ticks++ % 10 === 0) {
      const data = { t: 'vs?', k: key, id: foe };
      patch.server.message(patch.room, { id }, [{ ch: 'ctl', to: server, data }]);
    }
    return said(patch, id, 'vsc').some(({ mx, mz }) => Math.hypot(mx, mz) > 0.5);
  };
  await page.keyboard.down('w');
  await play(patch, steered, 'a foe steered by its page');
  await page.keyboard.up('w');
}

/** A Versus room of both pages with `HEROES` AI heroes, its players on `sides`, its party sent to `wave`. */
async function setOut(patch, { level, sides, biome, wave }) {
  const pages = await Promise.all([patch.open('host'), patch.open('guest')]);
  const [host] = pages;
  await press(host, '.coop-mode[data-versus="1"]');
  await press(host, `[data-ai="${HEROES}"]`);
  await press(host, `[data-level="${level}"]`);
  await patch.picture(host, `${patch.name}-create`);
  assert.doesNotMatch(await host.locator('#coop').textContent(), /player (still )?hosts/);
  await patch.create();
  await patch.join();
  for (const [id, side] of Object.entries(sides)) {
    await press(patch.pages[id], `.coop-side[data-side="${side}"]`);
    await patch.pages[id].waitForSelector(`.coop-side.on[data-side="${side}"]`, { state: 'attached' });
  }
  const on = (side) => Object.keys(sides).filter((id) => sides[id] === side);
  const [server] = await patch.depart([{ biome, party: on('hero'), mobs: on('mob'), wave }]);
  const { start } = patch.room.memory.fights[server];
  assert.equal(start.ai.length, HEROES);
  assert.equal(start.aiLevel, level);
  const names = start.ai.map(({ tag }) => tag);
  await play(patch, () => did(patch, 'fire'), 'an AI hero\'s cast');
  /** Every page that is in shows each AI hero. */
  const shown = async () => {
    for (const page of pages) if (!page.isClosed()) assert.deepEqual(await aiFrames(page), names);
  };
  await shown();
  return { pages, server, shown };
}

/** An all-AI party against both pages' players. */
export async function checkVersus(patch) {
  const { pages: [host, guest], server, shown } = await setOut(patch, {
    level: 'hard', sides: { guest: 'mob', host: 'mob' }, biome: 'crypt', wave: 4,
  });
  await steerFoe(patch, server, 'host');
  await patch.picture(host, 'versus-foe');
  serverPlaysAlone(patch);
  patch.say(`${HEROES} AI heroes on the room's server, shown on both pages, a foe steered against them`);

  await play(patch, () => did(patch, 'hurt'), 'an AI hero struck');
  const memory = structuredClone(patch.room.memory);
  await play(patch, () => told(patch, 'aip').length > 4 * A_WHILE, 'the fight a while on');
  await restart(patch, memory);
  const goingOn = () => told(patch, 'aip').length > A_WHILE && standing(patch).length;
  await play(patch, goingOn, 'the heroes playing on');
  await shown();
  serverPlaysAlone(patch);
  patch.say('its server lost, the same heroes fight on from its save');

  patch.told.length = 0;
  const since = patch.heard.length;
  patch.leave('guest');
  await guest.close();
  await play(patch, goingOn, 'the heroes fighting the one left');
  assert.ok(patch.room.memory.fights[server]);
  await shown();
  serverPlaysAlone(patch, since);
  await patch.picture(host, 'versus-left');
  patch.say('the foes\' leader gone, the server fights on for the one who stayed');
}

/** A page's own hero beside AI ones, against the other page's player. His fall is reported
 *  for him, and the foes are kept off him then: an AI hero raises a partner only with none close. */
export async function checkParty(patch) {
  const { pages: [host], server, shown } = await setOut(patch, {
    level: 'expert', sides: { host: 'hero', guest: 'mob' }, biome: 'forest', wave: 4,
  });
  const lying = (down) => meanwhile(patch, host.waitForFunction(
    (want) => document.querySelector('#down-note').matches(':not(.hidden)') === want, down, { timeout: 25000 }));
  patch.server.message(patch.room, { id: 'host' }, [{ ch: 'ev', to: server, data: { a: [{ t: 'died' }] } }]);
  await lying(true);
  await patch.picture(host, 'party-down');
  const { x, z } = patch.heard.findLast(({ from, packet }) => from === 'host' && packet.ch === 'pl').packet.data;
  const raised = () => {
    strike(patch, server, standing(patch, { x, z, reach: CLEARED }));
    return events(patch).find(({ k, s }) => k === 'raise' && s === 0);
  };
  const { end } = await play(patch, raised, 'an AI hero raising him');
  assert.ok(!end, 'he got up by himself as the wave ended');
  await lying(false);
  assert.ok(patch.room.memory.fights[server]);
  await shown();
  serverPlaysAlone(patch);
  await patch.picture(host, 'party-up');
  patch.say(`a page's hero beside ${HEROES} AI heroes, who falls and is raised`);
}
