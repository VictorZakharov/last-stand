// A bank on two production pages of the Patch player, its room's server lost twice on the way and the browser refusing
// to store it. The pages have no hooks: what they do is read off the wire, their markup and their storage
// (patchPages.mjs).
import assert from 'node:assert/strict';
import { press } from './patchPages.mjs';
import { events, meanwhile, play, restart, standing, strike, wait } from './patchPlay.mjs';

const PROFILE = 'last-stand.profile.mage.v1';
/** the place in a snapshot's run of the wave's foes left to fell */
const REMAINING = 7;

/** The page drawing nothing till `window.thaw()`, as a tab in the background: what it hears waits unplayed. */
const freeze = (page) => page.evaluate(() => {
  const real = window.requestAnimationFrame;
  const waiting = [];
  window.requestAnimationFrame = (frame) => -waiting.push(frame);
  window.thaw = () => {
    window.requestAnimationFrame = real;
    for (const frame of waiting.splice(0)) real(frame);
  };
});

/** The pages with the choice after a wave open, or put away. */
function choice(patch, shown, pages = Object.values(patch.pages)) {
  const open = (want) => document.querySelector('#decision').matches(':not(.hidden, .closing)') === want;
  return meanwhile(patch, Promise.all(pages.map((page) => page.waitForFunction(open, shown, { timeout: 8000 }))));
}

/** Each item the server has told of since it was last lost: its hero's seat, its name and its number. */
const lootTold = (patch) => events(patch).filter(({ k }) => k === 'loot')
  .map(({ s, item, receipt }) => ({ seat: s, name: item.name, number: receipt.join() }));

/** The page's own hero down, or up. */
const lying = (patch, page, down) => meanwhile(patch, page.waitForFunction(
  (want) => document.querySelector('#down-note').matches(':not(.hidden)') === want, down));

/** That the guest's page, told by the server that its hero lies down, hasn't said it back as a fall: said back, it
 *  could come after the wave's end had raised him, who lay down again and died. (The play's own words aren't heard.) */
function notSaidBack({ heard }) {
  const falls = heard.filter(({ from, packet }) => from === 'guest' && packet.ch === 'ev'
    && packet.data.a?.some(({ t }) => t === 'died'));
  assert.equal(falls.length, 0, 'the page said back a fall it was told of');
}

/** The page with `text` in what `selector` says, or with it gone from there. */
const saying = (patch, page, selector, there, text) => meanwhile(patch, page.waitForFunction(
  (want) => document.querySelector(want.selector).textContent.includes(want.text) === want.there,
  { selector, there, text }));

/** The wave fought to its end, `nearly` called with its last three foes to come. The room as it was saved while the
 *  last still stood. */
async function clearWave(patch, server, nearly) {
  let saved, ticks = 0;
  await play(patch, () => {
    if (events(patch).some(({ k }) => k === 'clear')) return true;
    const foes = standing(patch);
    if (nearly && patch.told.findLast(({ data }) => data.s).data.s.r[REMAINING] <= 3) {
      nearly();
      nearly = undefined;
    }
    // (a checkpoint a second: the one before the last blow is what a room lost right after it comes back to)
    if (foes.length) saved = structuredClone(patch.room.memory);
    if (++ticks % 8 === 0) strike(patch, server, foes);
    return false;
  }, 'the wave cleared');
  return saved;
}

/** The server lost and back, what it had given by then noted. */
async function lose(patch, memory) {
  patch.given.push(...lootTold(patch));
  return restart(patch, memory);
}

/** What the page's hero has stored: his banks' names and his gear, by name. */
const stored = (page) => page.evaluate((key) => {
  const hero = JSON.parse(localStorage.getItem(key));
  return { banks: hero.banks ?? [], items: [...hero.inventory, ...hero.stash].map(({ name }) => name) };
}, PROFILE);

/** How often each of `names` is written anywhere in the page's markup (a plain ring's is a slot's name too). */
const named = (page, names) => page.evaluate((wanted) => {
  const markup = document.documentElement.outerHTML;
  return wanted.map((name) => [name, markup.split(name).length - 1]);
}, names);

/** Two pages fight one wave, and the host's banks it. */
export async function checkBank(patch) {
  patch.given = [];
  const [host, guest] = await Promise.all([patch.open('host'), patch.open('guest')]);
  await patch.create();
  await patch.join();
  const [server] = await patch.depart([{ biome: 'crypt', party: ['guest', 'host'] }]);
  const [fallen] = await play(patch, () => {
    const foes = standing(patch);
    return foes.length > 1 && foes;
  }, 'two foes');
  const standingYet = structuredClone(patch.room.memory);
  await play(patch, () => {
    strike(patch, server, [fallen]);   // (nothing hurts one still rising)
    return events(patch).some(({ k, id }) => k === 'die' && id === fallen);
  }, 'a foe felled');
  await wait(1000);
  await lose(patch, standingYet);
  await play(patch, () => standing(patch).includes(fallen), 'the foe up again');
  // Neither page may play on without it: it would stand there unseen, and the wave never end.
  const asked = (id) => patch.heard.some(({ from, packet }) => from === id && packet.data.t === 'foes?'
    && packet.data.ids.includes(fallen));
  await play(patch, () => asked('host') && asked('guest'), 'both pages asking for the foe they had felled');
  patch.say('A foe felled in the second its server lost stands on both pages again');

  const markup = await host.evaluate(() => document.documentElement.outerHTML);
  const fall = [{ ch: 'ev', to: server, data: { a: [{ t: 'died' }] } }];
  const ahead = await clearWave(patch, server, () => patch.server.message(patch.room, { id: 'guest' }, fall));
  // The guest's page plays on as the server is lost. The host's has heard of the clear and its rewards, no more.
  await freeze(host);
  await choice(patch, true, [guest]);
  const rewards = () => lootTold(patch).filter(({ number }) => number.startsWith('reward'));
  await play(patch, () => rewards().length === 2, 'two rewards for the one who stood');
  notSaidBack(patch);
  await lying(patch, guest, false);
  const { run, decision, down } = await lose(patch, ahead);
  assert.equal(decision, undefined, 'the server is back in the wave');
  assert.equal(down.length, 1);
  await lying(patch, guest, true);
  await host.evaluate(() => window.thaw());
  await choice(patch, false);
  await clearWave(patch, server);
  await choice(patch, true);
  await lying(patch, guest, false);
  notSaidBack(patch);
  patch.say('A wave cleared in that second is fought again before anyone chooses, its fallen hero down again');

  const had = await stored(host);
  // (the first wave's reward comes a moment after its clear)
  await saying(patch, host, '.dc-bag', false, 'No spoils');
  await saying(patch, guest, '.dc-bag', true, 'No spoils');
  const { party } = patch.room.memory.fights[server].start;
  const slot = party.findIndex(([id]) => id === 'host');
  const given = [...patch.given, ...lootTold(patch)].filter(({ seat }) => seat === slot);
  const loot = [...new Set(given.map(({ name }) => name))];
  const before = loot.map((name) => [name, markup.split(name).length - 1]);
  assert.deepEqual(await named(host, loot), before, 'spoils named before they are banked');
  await host.evaluate(() => {
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await press(host, '#decision .bank');
  await saying(patch, host, '.sm-note', true, 'could not save');
  await play(patch, () => patch.accounts.host?.length, 'the bank on the account');
  assert.deepEqual(patch.accounts.host.map(({ id }) => id), [`${run}-${slot}`]);
  assert.deepEqual(await stored(host), had, 'the browser took nothing');
  // Each number once, whichever life of the server's gave it.
  const spoils = patch.accounts.host[0].items.map(({ name }) => name);
  assert.equal(spoils.length, new Set(given.map(({ number }) => number)).size);
  assert(spoils.every((name) => loot.includes(name)));
  // The canary: banked, they are named.
  assert.notDeepEqual(await named(host, loot), before);
  await patch.reload('host');
  await host.waitForFunction(() => document.querySelector('#banner .b-title').textContent === 'Bank recovered');
  const after = await stored(host);
  assert.deepEqual(after.banks, [`${run}-${slot}`]);
  assert.deepEqual(after.items.toSorted(), [...had.items, ...spoils].toSorted(), 'each item once');
  for (let tries = 0; patch.accounts.host && tries < 40; tries++) await wait(100);
  assert.equal(patch.accounts.host, null, 'the account keeps it no longer');
  await patch.reload('host');
  assert.deepEqual((await stored(host)).items, after.items, 'a second reload gives nothing more');
  patch.say(`A bank of ${spoils.length} items the browser refused came back after a reload, once`);
}
