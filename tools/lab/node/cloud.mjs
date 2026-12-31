// The lab's cloud saves (`npm run lab -- cloud`): two devices, the side's page (A) and a partner's in a context of its
// own (B), each with its own passkey (cloudDevice.mjs), playing the save slots screen's cloud bar and dialogs against
// a saves service of the lab's own (savesService.mjs, server/saves). Their slots are seeded as the game keeps them,
// each hero told apart by the tags of his stash's items (page/cloud.ts), and every scenario is held to what each
// device and the service hold after it:
//   link     A makes an account and chooses slot 2 as the cloud save: slots 1 and 2 swap, the service holds slot 2's
//            (with `--class mage`, the class on show, it's held to what `slots` is too)
//   slots    A plays slot 2, then slot 1 again, the other heroes' and the fight's programs cold: each at once, by the
//            hero already on show (each waited under the loading bar, then built him anew, #576)
//   download B signs in by A's code with every slot full: the dialog names the slot lost before anything changes;
//            confirmed, slot 1 holds the cloud's heroes and the others shift along, the last one gone
//   scenes   A's first Crypt run and the Trials' key scene, B's first Thornwood run and the ruins' waking, each play
//            once; synced, none plays on either device (once for the player's save, not once a device)
//   settings A turns its music down, filters its stash and switches the castle off (a beta feature, the account's
//            choice), no hero saved after: all reach the service with no sync
//            asked for, and B plays them as they come down (they waited for the minute's check, lost to a page closed
//            before it, and B heard its old volume till it was opened again, #382)
//   conflict the mage changed on both while B was offline: B is asked, keeps the cloud's, and its own copy is lost as
//            the dialog said (no slot free); then the warrior so on A, whose own copy goes to its free slot 3
//   merge    different heroes changed on each: both sync with no question, each ending with both changes
//   reboot   B opened again cold with A's change waiting, its play saved before its warm-up ends (#556)
//   house    A buys a curio on a hero B doesn't play and sets it out; B, standing in its house, syncs: the house
//            shows it (it showed the curios it was dressed with as he walked in)
//   closed   A buys another and its page is closed a moment after, inside the sync's 3 s wait: the curio still
//            reaches the service and B (from play, Kenneth's: "opened on PC at home, then closed. After on same
//            account opened on laptop, none was saved")
//   expired  B's session refused (401) as it syncs: it is signed out, and the lobby says so (on the save slots
//            screen's bar alone, a player who never opened it played on unsynced)
//   deleted  B signs in again and deletes slot 1, the cloud save: the dialog says its other devices lose it too, and
//            signed out and in once more, B is asked which save goes up (it was told the deleted heroes come down,
//            its own slots pushed along for a save with nothing in it, #382). Deleted while slot 2 is played, it goes
//            up with no sync asked for
// The screen is pictured signed out, signed in and in each dialog at a phone's, a tablet's and desktops' sizes
// (`out/cloud`). `--canary` has slot 2 last played with another class (`slots` must fail), drops the mage's items from
// every copy of him B downloads (`download` must), the scenes seen from B's `shared` (`scenes` must), the
// volumes from it (`settings` must) and A's change from the hero B plays after its reboot (`reboot` must).
import { gzipSync, gunzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Device } from './cloudDevice.mjs';
import { CLOUD_SCENARIOS } from './cloudScenarios.mjs';
import { startSavesService } from './savesService.mjs';
import { OUT } from './paths.mjs';

/** where the pictures go */
const PICTURES = join(OUT, 'cloud');
/** the filmed moves' pictures (`Device.moves`) */
const FILMS = join(PICTURES, 'films');
/** a hero's profile entry, as slot 1 names it (src/loot/slotData.ts) */
const PROFILE = (classId) => `last-stand.profile.${classId}.v1`;
/** the battlegrounds' first-visit scenes seen, as `shared` carries them (src/game/biomeIntroSeen.ts `SEEN_KEY`) */
const INTROS_SEEN = 'last-stand.biome-intros';
/** the Trials' scenes seen, as `shared` carries them (src/game/discovered.ts `DISCOVERED_KEY`) */
const DISCOVERED = 'last-stand.discovered';

/** what the browser logs for a call a device made while offline (`Device.offline`) */
const CUT_LINK = 'net::ERR_INTERNET_DISCONNECTED';
/** what the browser logs for the call `expired` has the service refuse */
const REFUSED_SESSION = 'status of 401 (Unauthorized)';

/** the curios the house scenarios buy, and the spots they're set out on */
const BOUGHT = { house: { id: 'candlesticks', spot: 'mantel-1' }, closed: { id: 'helm', spot: 'stack-2' } };
/** how long the closed page's change is given to be packed before the page goes (a player's close is slower), ms */
const BEFORE_CLOSE_MS = 300;
/** past this, what a device saved as it was played has gone up to the service (it goes 3 s after the save) */
const GONE_UP_MS = 8_000;
/** how long the service is given to hear a closed page's last write, ms */
const AFTER_CLOSE_MS = 5_000;
/** the screens the lobby's trouble card is pictured on: a desktop and a phone held sideways (src/ui/AGENTS.md's
 *  sizes; an upright phone is asked to turn) */
const TOAST_SCREENS = [
  { name: '1920x1080', width: 1920, height: 1080, ratio: 1 },
  { name: '844x390', width: 844, height: 390, ratio: 3 },
];

/** the volumes, as `shared` carries them (src/core/audio.ts: master, music, effects), and the music's A sets */
const VOLUMES = 'last-stand-volume';
const MUSIC_SET = 0.35;
/** the player's choice of the castle, a beta feature, as `shared` carries it (src/core/betaFeatures.ts) */
const CASTLE_CHOICE = 'last-stand.beta.castle.v1';
/** a hero's stash filter, as slot 1 names it (src/ui/stashFilter.ts) */
const STASH_FILTER = (classId) => `last-stand.stash-filter.${classId}.v1`;
/** how long a sync is held up for its start to be drawn, ms */
const SEEN_SYNCING_MS = 1_500;
/** how long a change is given to go up with no sync asked for (the 3 s wait and its calls; the minute's check is far
 *  past it), ms */
const GOES_UP_MS = 12_000;

/** how long a pick held by cold programs is given to go ahead once they're warm (a hero built), ms */
const WARM_AGAIN_MS = 20_000;

/** The scenarios a canary run plays, in order: the six it plants a fault in, and the one they build on. */
const CANARY_SCENARIOS = ['link', 'slots', 'download', 'scenes', 'settings', 'reboot', 'conflict'];

/** A device's slots as a line: `1: mage[A2-mage] warrior[A2-warrior] | 2: ... | 3: empty`. */
export function slotsText(slots) {
  return Object.entries(slots).map(([slot, heroes]) => `${slot}: ${heroesText(heroes)}`).join(' | ');
}

/** A slot's heroes as text, by class in order, each with his stash's tags. */
export function heroesText(heroes) {
  const classes = Object.keys(heroes).sort();
  if (!classes.length) return 'empty';
  return classes.map((classId) => `${classId}[${[...heroes[classId]].sort().join(',')}]`).join(' ');
}

/** The heroes a save read back from the service holds, as a slot's (the tags of each one's items, both stores). */
export function heroesOfSave(save) {
  const heroes = {};
  for (const [name, part] of Object.entries(save)) {
    if (!name.startsWith('hero.')) continue;
    const classId = name.slice('hero.'.length);
    const profile = JSON.parse(part.value[PROFILE(classId)] ?? 'null');
    if (profile) heroes[classId] = [...(profile.inventory ?? []), ...profile.stash].map((item) => item.id);
  }
  return heroes;
}

/** A problem if `seen` isn't `wanted` (both as text), said as `what`. */
function expect(problems, what, seen, wanted) {
  if (seen !== wanted) problems.push(`${what}: ${seen}, not ${wanted}`);
}

/**
 * Runs the scenarios on `side` (its page device A, a partner's B); resolves to the report: a line a scenario with
 * what each device and the service held, the pictures' lines, and the problems.
 */
export async function runCloud(side, { canary = false, pictures = true, scenarios = [] } = {}) {
  const origin = new URL(side.url).origin;
  const service = await startSavesService(origin);
  const devices = [];
  try {
    const a = new Device('A', side.page, side.context);
    devices.push(a);
    const partner = await side.openPartner(side.heroClass);
    const b = new Device('B', partner, side.partnerContexts.at(-1));
    devices.push(b);
    for (const device of devices) await device.start(service.url);
    const run = { side, a, b, service, canary, pictures, scenarios, shots: [] };
    return await runScenarios(run);
  } finally {
    for (const device of devices) await device.offline(false).catch(() => {});
    // (each call a device made while its link was cut is logged by the browser as an error: the scenario's own)
    side.errors = side.errors.filter((error) => !error.includes(CUT_LINK) && !error.includes(REFUSED_SESSION));
    await side.closePartner();
    await service.close();
  }
}

/** Every scenario in turn (stopped at the first that throws: the ones after build on it). */
async function runScenarios(run) {
  const lines = [];
  const problems = [];
  const steps = { link, slots, download, scenes, settings, conflict: run.canary ? overwritten : conflict, merge, reboot,
    house, closed, expired, deleted };
  const results = {};
  // (the canary plants a fault in the slots, the download, the scenes, the settings, the reboot and the conflict: the
  // scenarios between need the download whole)
  for (const name of run.canary ? CANARY_SCENARIOS : CLOUD_SCENARIOS) {
    if (run.scenarios.length && !run.scenarios.includes(name)) continue;
    let result;
    try {
      result = await steps[name](run);
    } catch (error) {
      result = { lines: [], problems: [String(error.message ?? error)] };
    }
    results[name] = result;
    lines.push(`${name}: ${result.problems.length ? 'FAIL' : 'ok'}`, ...result.lines.map((line) => `  ${line}`));
    problems.push(...result.problems.map((problem) => `${name}: ${problem}`));
    // (a canary run reports its plants alone: what each scenario found is read here, a fault of its own too)
    if (run.canary) lines.push(...result.problems.map((problem) => `  found: ${problem}`));
    if (result.problems.length && result.lines.length === 0) break;
  }
  lines.push('pictures (out/cloud):', ...run.shots.flatMap((shot) => shot.lines));
  problems.push(...run.shots.flatMap((shot) => shot.problems));
  if (!run.canary) return { text: lines.join('\n'), problems };
  // (each plant must fail its scenario, and a plant gone unseen is the only problem the command reports then)
  const canaries = [
    { name: 'slots', what: 'slot 2 last played with another class, whose programs are cold' },
    { name: 'download', what: 'the mage\'s items dropped from B\'s download' },
    { name: 'scenes', what: 'the scenes seen dropped from B\'s downloads' },
    { name: 'settings', what: 'the volumes and the castle\'s choice dropped from B\'s downloads' },
    { name: 'reboot', what: 'A\'s change dropped from the hero B plays after its slow boot' },
    { name: 'conflict', what: 'A\'s copy of a hero written over by B\'s with nobody asked' },
  ].filter(({ name }) => !run.scenarios.length || run.scenarios.includes(name));
  const missed = [];
  for (const { name, what } of canaries) {
    const caught = (results[name]?.problems.length ?? 0) > 0;
    lines.push(`canary, ${what}: ${caught ? 'caught' : 'went unseen'}`);
    if (!caught) missed.push(`canary: ${what} went unseen`);
  }
  return { text: lines.join('\n'), problems: missed };
}

/** The moment pictured on every screen, if pictures are asked for. */
async function shoot(run, device, label) {
  if (!run.pictures) return;
  const shot = await device.picture(PICTURES, label);
  run.shots.push({ lines: [`  ${label} (${device.name}):`, ...shot.lines], problems: shot.problems });
}

/** The conflict dialog pictured with `text`'s Keep button held under the mouse: the side it keeps lit. */
async function hoverShot(run, device, label, text) {
  if (!run.pictures) return;
  const shot = await device.picture(PICTURES, label, { selector: '#cloud-dialog .dc-buttons button', text });
  run.shots.push({ lines: [`  ${label} (${device.name}):`, ...shot.lines], problems: shot.problems });
}

/** Opens the save slots screen from the lobby, as the player does: in the village from the chronicle's card. */
async function openSaves(device) {
  await device.call('cloudAtChronicle');
  await device.click('#btn-saves');
  await device.until((state) => state.savesOpen, 'opened the save slots screen');
}

/** `link`: A, slots 1 and 2 filled, makes an account and makes slot 2 the cloud save. */
async function link(run) {
  const { a, service } = run;
  const problems = [];
  await a.call('cloudSeed', { 1: { mage: ['A1-mage'] }, 2: { mage: ['A2-mage'], warrior: ['A2-warrior'] } });
  await openSaves(a);
  await shoot(run, a, 'signed-out');
  await a.click('#saves .sv-cloud .sc-new');
  const asked = await a.until((state) => state.dialog.open, 'asked which save goes to the cloud');
  expect(problems, 'the dialog after the new account', asked.dialog.title, 'Which save goes to the cloud?');
  await shoot(run, a, 'choose');
  // (slot 2 holds a mage: played at once as the cloud save where a mage is on show, `lab cloud --class mage`)
  const mageOnShow = (await a.call('cloudInPlay')).classId === 'mage';
  if (mageOnShow) await a.call('cloudCold');
  const moved = await a.moves(
    () => a.click('#cloud-dialog .cd-slot[data-slot="2"]'),
    run.pictures && FILMS,
    'slot-2-chosen'
  );
  expect(problems, 'the saves seen moving as slot 2 is chosen', moved, '1 from 2, 2 from 1, 3 from 3');
  const synced = await a.until((state) => state.linked && state.status === 'synced', 'synced slot 1 as the cloud save');
  run.token = synced.token;
  if (mageOnShow) {
    const played = await a.call('cloudSlotPlay');
    problems.push(...slotFaults('the save made the cloud\'s', played, { slot: 1, tags: ['A2-mage'] }));
    await warmAgain(a);
  }
  expect(problems, 'A authenticates with its passkey', synced.identity.session?.via, 'passkey');
  expect(problems, 'A has a linked passkey', synced.identity.passkey, true);
  const slots = await a.slots();
  const wanted = '1: mage[A2-mage] warrior[A2-warrior] | 2: mage[A1-mage] | 3: empty';
  expect(problems, 'A\'s slots', slotsText(slots), wanted);
  const save = await service.readSave(synced.token);
  const kept = heroesText(heroesOfSave(save));
  expect(problems, 'the service\'s save', kept, 'mage[A2-mage] warrior[A2-warrior]');
  await shoot(run, a, 'signed-in');
  // (production alone offers it: here it's opened by hand, to be pictured and put away)
  await a.call('cloudBackupOffer');
  await a.until((state) => state.dialog.title === 'Add a second way in?', 'was told its passkey is the only way in');
  await shoot(run, a, 'backup');
  await a.click('#cloud-dialog .dc-buttons button', 'Not now');
  await a.until((state) => !state.dialog.open, 'put the offer away');
  // (playing slot 1 saved its hero, which goes up 3 s later and draws the bar again: a click on the bar before the kit
  // has drawn the new one lands on nothing, with the lab's frames parked. On a slow PC it had gone up before `synced`
  // was read, and no other came: past `GONE_UP_MS` there's none to wait for)
  const began = Date.now();
  await a.until((state) => state.status === 'synced'
    && (state.lastSync > synced.lastSync || Date.now() - began > GONE_UP_MS), 'synced the hero it plays');
  await a.settle();
  await accountMenu(run, problems);
  const lines = [
    `the saves moved: slot ${moved}`,
    `A's slots: ${slotsText(slots)}`,
    `the service holds ${kept} (${Object.keys(save).join(', ')})`,
  ];
  return { lines, problems };
}

/**
 * `slots` (#576): A plays its slot 2, then slot 1 again, each holding a hero of the class on show, with the other
 * heroes' programs and the fight's still cold, as in a slow device's first minutes. Each is played at once, with his
 * slot's gear and keys and nothing under the loading bar, by the hero already standing there. `--canary` has slot 2
 * last played with another class: its pick must wait, and that must be caught.
 */
async function slots(run) {
  const { a } = run;
  const problems = [];
  const lines = [];
  await a.call('cloudOwnKeys', { slot: 2, lastClass: run.canary ? 'ranger' : '' });
  await a.call('cloudCold');
  const picks = [{ slot: 2, tags: ['A1-mage'], bareKey: true }, { slot: 1, tags: ['A2-mage'], bareKey: false }];
  for (const wanted of picks) {
    await pickSlot(a, wanted.slot);
    const played = await a.call('cloudSlotPlay');
    problems.push(...slotFaults(`slot ${wanted.slot} picked`, played, wanted));
    lines.push(`slot ${wanted.slot} picked: slot ${played.slot} plays mage[${played.tags.join(',')}]`
      + `${played.readying ? `, the lobby "${played.readying}"` : ' at once'}`);
    if (run.canary) break;
  }
  await warmAgain(a);
  // (the canary's pick goes ahead now they're warm: back to slot 1's mage, as the next scenarios find A)
  if (run.canary) await pickSlot(a, 1);
  await openSaves(a);
  return { lines, problems };
}

/** The device's cold programs warm again (page/cloud.ts `cloudWarmAgain`), and a pick they held gone ahead. */
async function warmAgain(device) {
  await device.call('cloudWarmAgain');
  const waits = await readUntil(() => device.call('cloudReadying'), (label) => !label, WARM_AGAIN_MS);
  if (waits) throw new Error(`lab: cloud: ${device.name}'s lobby still says "${waits}" once warm`);
}

/** Plays `slot` by its button on the save slots screen, opened if it isn't. */
async function pickSlot(device, slot) {
  if (!(await device.state()).savesOpen) await openSaves(device);
  await device.click(`#saves .sv-pane[data-slot="${slot}"] .sv-play`);
}

/** What's wrong with how a slot whose hero is of the class on show is played (page/cloud.ts `SlotPlay`). */
export function slotFaults(what, played, { slot, tags, bareKey }) {
  const problems = [];
  if (played.readying) problems.push(`${what}: it waits, the lobby "${played.readying}"`);
  expect(problems, `${what}: the slot in play`, played.slot, slot);
  expect(problems, `${what}: his items`, played.tags.join(','), tags.join(','));
  if (!played.sameHero) problems.push(`${what}: the hero on show was built again`);
  if (bareKey !== undefined) expect(problems, `${what}: slot 2's bare key`, played.bareKey, bareKey);
  return problems;
}

/** The bar's Account dropdown on A: opened by its button, pictured, and closed by a click elsewhere on the screen,
 *  as a dropdown closes (the owner: "should be possible to dismiss Account dropdown by clicking anywhere else"). */
async function accountMenu(run, problems) {
  const { a } = run;
  // (a click that falls as a sync draws the bar again presses a button already gone: it's clicked again, as he would)
  for (let synced = NaN; synced !== (await a.state()).lastSync && !(await a.state()).menuOpen;) {
    synced = (await a.state()).lastSync;
    await a.click('#saves .sc-more > summary');
  }
  await a.until((state) => state.menuOpen, 'opened the Account menu');
  // (a sync draws the bar again, twice: the minute's check closed the menu while he read it)
  await a.context.route(`${run.service.url}/saves/save`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, SEEN_SYNCING_MS));
    await route.continue();
  });
  expect(problems, 'the sync seen as it ran', await a.call('cloudSyncSeen'), true);
  await a.context.unroute(`${run.service.url}/saves/save`);
  if (!(await a.state()).menuOpen) problems.push('the Account menu closed as a sync ran');
  expect(problems, 'menus drawn, the Account menu open after a sync', await a.call('cloudMenusDrawn'), 1);
  await shoot(run, a, 'account-menu');
  await a.click('#saves .sv-title');
  const after = await a.state();
  if (after.menuOpen) problems.push('the Account menu stayed open after a click elsewhere');
  // (each sync left the menu it wrote over drawn for good, dead to the pointer)
  expect(problems, 'menus drawn, the Account menu closed', await a.call('cloudMenusDrawn'), 0);
  await shoot(run, a, 'account-menu-closed');
}

/** The canary's drop: every copy of the mage B reads from the service loses his items, from both stores (loaded,
 *  he carries them in his inventory: emptied of his stash alone, the copy kept them and the canary went unseen). */
async function dropMageItems(route) {
  const answer = await route.fetch();
  const value = JSON.parse(gunzipSync(await answer.body()).toString('utf8'));
  const profile = JSON.parse(value[PROFILE('mage')]);
  profile.inventory = [];
  profile.stash = [];
  value[PROFILE('mage')] = JSON.stringify(profile);
  await route.fulfill({ response: answer, body: gzipSync(JSON.stringify(value)) });
}

/** `download`: B, every slot full, signs in by A's code; the cloud's save comes down into slot 1. */
async function download(run) {
  const { a, b } = run;
  const problems = [];
  const seeded = { 1: { ranger: ['B1-ranger'] }, 2: { warrior: ['B2-warrior'] }, 3: { mage: ['B3-mage'] } };
  await b.call('cloudSeed', seeded);
  const before = slotsText(await b.slots());
  // (A's code made by the game's own call, as Sign in elsewhere makes it)
  const code = await a.call('cloudMakeCode');
  if (run.canary) await b.context.route(`${run.service.url}/saves/save/hero.mage`, dropMageItems);
  await openSaves(b);
  await b.click('#saves .sv-cloud .sc-code');
  await b.until((state) => state.dialog.open, 'asked for a sign-in code');
  await shoot(run, b, 'code');
  // the code typed on a phone: the field in view over its keyboard (the owner: "cannot see code while typing")
  const typing = await b.typingPicture(PICTURES, 'code-typing', '#cloud-dialog .cd-code');
  run.shots.push({ lines: ['  code-typing (B):', ...typing.lines], problems: typing.problems });
  await b.page.locator('#cloud-dialog .cd-code').fill(code, { force: true });
  await b.click('#cloud-dialog .dc-buttons .primary');
  const asked = await b.until((state) => state.dialog.open && state.dialog.title.includes('cloud save comes'),
    'was told the cloud save comes down');
  expect(problems, 'B authenticates with a code', asked.identity.session?.via, 'code');
  if (!/slot 3\b[^.]*overwritten and lost/.test(asked.dialog.text)) {
    problems.push(`the dialog never names slot 3 as lost: "${asked.dialog.text}"`);
  }
  expect(problems, 'B\'s slots while it asks', slotsText(await b.slots()), before);
  await shoot(run, b, 'download');
  await b.click('#cloud-dialog .dc-buttons .danger');
  await b.until((state) => state.linked && state.status === 'synced' && !state.dialog.open, 'synced the download');
  const slots = await b.slots();
  const wanted = '1: mage[A2-mage] warrior[A2-warrior] | 2: ranger[B1-ranger] | 3: warrior[B2-warrior]';
  expect(problems, 'B\'s slots', slotsText(slots), wanted);
  if (run.canary) await b.context.unroute(`${run.service.url}/saves/save/hero.mage`);
  const lines = [`code dialog said: ${oneLine(asked.dialog.text)}`, `B's slots: ${slotsText(slots)}`,
    'A\'s code made by the game\'s call'];
  return { lines, problems };
}

/** A canary's drop: the entries `names` taken out of every `shared` part B reads from the service, as a build that
 *  never synced them reads it (its writes go on as they are: their answer is no part). */
const dropShared = (...names) => async (route) => {
  if (route.request().method() !== 'GET') {
    await route.continue();
    return;
  }
  const answer = await route.fetch();
  const value = JSON.parse(gunzipSync(await answer.body()).toString('utf8'));
  for (const name of names) delete value[name];
  await route.fulfill({ response: answer, body: gzipSync(JSON.stringify(value)) });
};
/** the lists of scenes seen dropped (the battlegrounds' first visits, the Trials'), and the volumes */
const dropScenesSeen = dropShared(INTROS_SEEN, DISCOVERED);
const dropVolumes = dropShared(VOLUMES, CASTLE_CHOICE);

/** The scenes that would play on a device now (a battleground's first visit, a Trials' scene), as a line. */
async function scenesDue(device) {
  const due = [...await device.call('cloudIntrosDue'), ...await device.call('cloudDiscoveriesDue')];
  return due.length ? due.join(',') : 'none';
}

/** Both devices' scenes due, as a line. */
async function bothDue(run) {
  return `A ${await scenesDue(run.a)}, B ${await scenesDue(run.b)}`;
}

/** Whether a scene played, as a report says it. */
const played = (shown) => (shown ? 'played' : 'held');

/**
 * The scenes once a save slot (from the owner: "fight cutscene should display once per account/save slot", the
 * Trials' scenes once for every hero of it): on A, slot 2 forgets its own and plays the Crypt's and the key's, which
 * slot 1 had seen; back in slot 1, its own still seen, and slot 2's still due there. Then a device's lists from
 * before they were a slot's: slot 2 with a hero must be given them. Its lines, its problems added to `problems`.
 */
async function scenesBySlot(device, problems) {
  const was = await device.call('cloudSceneSlot', 2);
  await device.call('cloudIntrosForget');
  await device.call('cloudDiscoveriesForget');
  const crypt = await device.call('cloudIntroEnter', 'crypt');
  const key = await device.call('cloudDiscover', 'key');
  await device.call('cloudSceneSlot', was);
  const one = await scenesDue(device);
  await device.call('cloudSceneSlot', 2);
  const two = await scenesDue(device);
  await device.call('cloudSceneSlot', was);
  const given = await device.call('cloudSeenGiven');
  expect(problems, 'slot 2\'s first Crypt run played its scene, seen in slot 1', crypt, true);
  expect(problems, 'slot 2\'s key scene played, seen in slot 1', key, true);
  expect(problems, 'A\'s slot 1 due after slot 2 played its scenes', one, 'chamber');
  expect(problems, 'A\'s slot 2 due after it played the Crypt\'s and the key\'s', two, 'forest,ruins,chamber');
  expect(problems, 'slot 2 given the device\'s lists as it updates', given, 'given');
  return [`A's slot 2: the Crypt ${played(crypt)}, the key ${played(key)}; due then: slot 1 ${one}, slot 2 ${two}`,
    `lists one a device, slot 2 with a hero: ${given}`];
}

/**
 * `scenes`: the scenes a player sees once, once for his save (from the owner: "crypt (and probably forest) video
 * shows once per device, and not once per account"): the battlegrounds' first visits and the Trials' (the Sunken
 * Key handed over, the ruins woken). Both devices forget every scene and sync; A enters the Crypt (its scene plays,
 * and not again) and is handed the key, B the Thornwood and wakes the ruins; both sync. Each must count all four
 * seen, so none plays again on either device (B's Crypt and key, A's ruins: each seen on the other device alone),
 * read as each game reads it, from what its page keeps; the chamber, seen by neither, is still due on both.
 * `--canary` takes the seen lists out of B's downloads.
 */
async function scenes(run) {
  const { a, b } = run;
  const problems = [];
  for (const device of [a, b]) {
    await device.call('cloudIntrosForget');
    await device.call('cloudDiscoveriesForget');
  }
  await a.call('cloudSync');
  await b.call('cloudSync');
  if (run.canary) await b.context.route(`${run.service.url}/saves/save/shared`, dropScenesSeen);
  const fresh = await bothDue(run);
  const all = 'crypt,forest,key,ruins,chamber';
  expect(problems, 'the scenes due once forgotten', fresh, `A ${all}, B ${all}`);
  const crypt = await a.call('cloudIntroEnter', 'crypt');
  const again = await a.call('cloudIntroEnter', 'crypt');
  const key = await a.call('cloudDiscover', 'key');
  expect(problems, 'A\'s first Crypt run played its scene', crypt, true);
  expect(problems, 'A\'s second Crypt run played its scene', again, false);
  expect(problems, 'A\'s key scene played', key, true);
  const thornwood = await b.call('cloudIntroEnter', 'forest');
  const ruins = await b.call('cloudDiscover', 'ruins');
  expect(problems, 'B\'s first Thornwood run played its scene', thornwood, true);
  expect(problems, 'B\'s ruins woke with their scene', ruins, true);
  // (A's seen goes up, B's meets it changed on both sides, then each side's join goes up and comes down)
  await a.call('cloudSync');
  await b.call('cloudSync');
  await b.call('cloudSync');
  await a.call('cloudSync');
  const synced = await bothDue(run);
  expect(problems, 'the scenes due after both synced', synced, 'A chamber, B chamber');
  const cryptOnB = await b.call('cloudIntroEnter', 'crypt');
  const keyOnB = await b.call('cloudDiscover', 'key');
  const ruinsOnA = await a.call('cloudDiscover', 'ruins');
  expect(problems, 'B\'s first Crypt run played the scene A saw', cryptOnB, false);
  expect(problems, 'B played the key scene A saw', keyOnB, false);
  expect(problems, 'A played the ruins\' scene B saw', ruinsOnA, false);
  if (run.canary) await b.context.unroute(`${run.service.url}/saves/save/shared`);
  const slots = await scenesBySlot(a, problems);
  const lines = [`due once forgotten: ${fresh}`,
    `A: the Crypt ${played(crypt)}, then ${played(again)}; the key ${played(key)}`,
    `B: the Thornwood ${played(thornwood)}; the ruins ${played(ruins)}`,
    `due after both synced: ${synced}`,
    `seen on the other device: B's Crypt ${played(cryptOnB)}, B's key ${played(keyOnB)}, `
      + `A's ruins ${played(ruinsOnA)}`,
    ...slots];
  return { lines, problems };
}

/** `read` asked again until `test` holds of what it gives, for `ms` at most; resolves to the last it gave. */
async function readUntil(read, test, ms) {
  const started = Date.now();
  let seen = await read();
  while (!test(seen) && Date.now() - started < ms) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    seen = await read();
  }
  return seen;
}

/**
 * `settings`: A turns its music down, filters its hero's stash and switches the castle off, saving no hero after. The
 * service must have them with no sync asked for, and B, once synced, must
 * play them with nothing opened again: the volume
 * heard, the slider at it, its stash filtered, the castle off in its menu and in its village. `--canary` takes
 * the volumes out of B's downloads.
 */
async function settings(run) {
  const { a, b, service } = run;
  const problems = [];
  await a.call('cloudSync');
  await b.call('cloudSync');
  const before = await b.call('cloudSettingsPlayed');
  const { classId } = await a.call('cloudSettingsPlayed');
  await a.call('cloudChangeSettings', MUSIC_SET);
  const read = async () => {
    const save = await service.readSave(run.token);
    const music = Number((save.shared?.value[VOLUMES] ?? '').split(',')[1]);
    const castle = save.shared?.value[CASTLE_CHOICE] ?? null;
    return { music, castle, filter: save[`hero.${classId}`]?.value[STASH_FILTER(classId)] ?? '[]' };
  };
  const kept = await readUntil(read, ({ music, filter }) => music === MUSIC_SET && filter !== '[]', GOES_UP_MS);
  expect(problems, 'the music\'s volume the service has, no sync asked for', kept.music, MUSIC_SET);
  expect(problems, `the ${classId}'s stash filter the service has, no sync asked for`, kept.filter, '["crit"]');
  // (a tree from before the castle has no switch for it)
  if (before.castle) expect(problems, 'the castle\'s choice the service has, no sync asked for', kept.castle, 'off');
  if (run.canary) await b.context.route(`${service.url}/saves/save/shared`, dropVolumes);
  // (what a player closing A meanwhile would have lost goes up, so B's side is judged on its own)
  await a.call('cloudSync');
  await b.call('cloudSync');
  if (run.canary) await b.context.unroute(`${service.url}/saves/save/shared`);
  const after = await b.call('cloudSettingsPlayed');
  expect(problems, 'the hero B plays', after.classId, classId);
  expect(problems, 'the music\'s volume B plays', after.music, MUSIC_SET);
  expect(problems, 'B\'s Music slider', after.slider, MUSIC_SET);
  expect(problems, 'B\'s stash filtered', after.filtered, true);
  if (before.castle) {
    expect(problems, 'the castle on in B\'s menu', after.castle.on, false);
    expect(problems, 'the castle on in B\'s village', after.castle.plays, false);
  }
  const castleText = (castle) => (castle ? `, castle ${castle.on ? 'on' : 'off'}` : '');
  const text = ({ music, slider, filtered, castle }) =>
    `music ${music}, slider ${slider}, stash ${filtered ? '' : 'not '}filtered${castleText(castle)}`;
  const lines = [
    `A set the music to ${MUSIC_SET} and filtered its ${classId}'s stash: the service has ${kept.music}, ` +
    `${kept.filter}`,
    `B before: ${text(before)}; after its sync: ${text(after)}`,
  ];
  return { lines, problems };
}

/** Text on one line, cut to a length a report reads. */
function oneLine(text) {
  return text.replace(/\s+/g, ' ').trim().slice(0, 200);
}

/** Whether the device is asking which of two copies of a hero to keep. */
const asksWhich = (state) => state.dialog.open && state.dialog.title.includes('changed in two places');

/**
 * `away`, asked which copy to keep, keeps its own with its link cut: it must be told why that didn't go through (asked
 * again at once, the question covered the reason), and asked again, the copy still go where it was to (`fate`: each
 * try took another slot, till none was left and the copy was lost).
 */
async function choiceCutOff(away, fate) {
  const problems = [];
  await away.offline(true);
  await away.click('#cloud-dialog .dc-buttons button', 'Keep this device\'s');
  const told = await away.until((state) => state.dialog.open && state.dialog.title.includes('did not go through'),
    'was told its choice did not go through');
  if (!/could not be reached/.test(told.dialog.text)) problems.push(`never told why: "${oneLine(told.dialog.text)}"`);
  await away.click('#cloud-dialog .dc-buttons button', 'Choose again');
  const asked = await away.until(asksWhich, 'was asked again which to keep');
  if (!fate.test(asked.dialog.text))
    problems.push(`asked again, it never says ${fate}: "${oneLine(asked.dialog.text)}"`);
  await away.offline(false);
  return problems;
}

/**
 * A hero changed on both devices while `away` was offline, the change on `home` synced first; `away` comes back and
 * syncs: it must be asked, the dialog saying where its own copy goes (`fate`), and keeps the cloud's, its own then seen
 * going there (`lands`). With `cut`, its first choice can't go up (`choiceCutOff`).
 * Returns the dialog's state and the lines and problems.
 */
async function conflictOn(run, { home, away, classId, tags, fate, label, cut = false, lands = '' }) {
  const problems = [];
  await away.offline(true);
  await home.call('cloudAddItem', { classId, tag: tags.home });
  await home.syncNow();
  const stood = (await home.slots())[1][classId];
  await away.call('cloudAddItem', { classId, tag: tags.away });
  await away.click('#saves .sv-cloud .sc-sync');
  await away.until((state) => state.status === 'offline', 'went offline as its link was cut');
  if ((await away.state()).dialog.open) problems.push(`${away.name} asked something while offline`);
  const before = slotsText(await away.slots());
  await away.offline(false);
  await away.click('#saves .sv-cloud .sc-sync');
  const asked = await away.until(asksWhich,
    `was asked which ${classId} to keep`);
  if (!fate.test(asked.dialog.text)) problems.push(`the dialog never says ${fate}: "${oneLine(asked.dialog.text)}"`);
  expect(problems, `${away.name}'s slots while it asks`, slotsText(await away.slots()), before);
  problems.push(...await writtenOver(run, classId, stood));
  // hovering a Keep button lights the side it keeps, and only it (#1175; this tree alone: the older side has no
  // Keep buttons to read it off, so it keeps the plain shots)
  const litNow = async () => (await away.state()).dialog.lit ?? [];
  const hoverLit = (await away.state()).dialog.hoverLit === true;
  if (hoverLit) {
    // the dialog focuses its first button as it opens, previewing its side
    expect(problems, 'this device side lit focused', JSON.stringify(await litNow()), '["here"]');
    await away.hover('#cloud-dialog .dc-buttons button', "Keep the cloud's");
    await away.until(
      state => (state.dialog.lit ?? []).join() === 'cloud',
      'lit the cloud side hovering its Keep button'
    );
    await hoverShot(run, away, `${label}-hover`, "Keep the cloud's");
    await away.hover('#cloud-dialog .dc-buttons button', "Keep this device's");
    await away.until(
      state => (state.dialog.lit ?? []).join() === 'here',
      "lit this device's side hovering its Keep button"
    );
    await away.click('#cloud-dialog .cd-side[data-keep="here"]');
    await away.until((state) => (state.dialog.lit ?? []).join() === 'here', 'lit this device\'s side tapped');
  }
  await shoot(run, away, label);
  if (cut) problems.push(...await choiceCutOff(away, fate));
  const keep = () => away.click('#cloud-dialog .dc-buttons button', 'Keep the cloud\'s');
  if (lands) {
    const moved = await away.moves(keep, run.pictures && FILMS, label);
    expect(problems, `the copy not kept seen landing on ${away.name}`, moved, lands);
  } else await keep();
  await away.until((state) => !state.dialog.open && state.pending === 0 && state.status === 'synced',
    'settled the conflict');
  return { asked, problems };
}

/** A problem if the service no longer holds the copy of a hero another device changed too (`stood`: its items, read as
 *  it went up; read off its device now, a sync of its own may have brought the other's down): nobody chose yet. */
async function writtenOver(run, classId, stood) {
  const problems = [];
  const held = heroesOfSave(await run.service.readSave(run.token))[classId] ?? [];
  expect(problems, `the service's ${classId} before anyone chose`, held.sort().join(), stood.sort().join());
  return problems;
}

/**
 * `conflict` as the canary plays it: the mage changed on A, then on B, with B told the service still has the version it
 * last synced, and its write taken over whatever version is there: A's copy is written over and nobody is asked. The
 * check that a copy stands until someone chooses must catch it.
 */
async function overwritten(run) {
  const { a, b, service } = run;
  const mage = 'hero.mage';
  for (const device of [a, b]) {
    if (!(await device.state()).savesOpen) await openSaves(device);
    await device.syncNow();
  }
  const known = (await service.readSave(run.token))[mage].version;
  await a.call('cloudAddItem', { classId: 'mage', tag: 'A-over' });
  await a.syncNow();
  const stood = (await a.slots())[1].mage;
  const { version } = (await service.readSave(run.token))[mage];
  await b.context.route(`${service.url}/saves/save`, async (route) => {
    const answer = await route.fetch();
    const listed = await answer.json();
    listed.parts[mage].version = known;
    await route.fulfill({ response: answer, json: listed });
  });
  await b.context.route(`${service.url}/saves/save/${mage}`, route =>
    route.continue(
      route.request().method() === 'PUT'
        ? { headers: { ...route.request().headers(), 'x-save-base': String(version) } }
        : {}
    )
  );
  await b.call('cloudAddItem', { classId: 'mage', tag: 'B-over' });
  await b.syncNow();
  const problems = await writtenOver(run, 'mage', stood);
  const now = await b.state();
  const held = async (device) => (await device.slots())[1].mage;
  const stands = heroesOfSave(await service.readSave(run.token)).mage;
  return { lines: [`B asked: ${now.dialog.open}; B: ${now.status}, ${now.pending} pending`,
    `the service's mage: [${stands}]; A's: [${await held(a)}]; B's: [${await held(b)}]`], problems };
}

/** `conflict`: the mage on B (no slot free: its copy lost), then the warrior on A (its copy to slot 3, its first
 *  choice cut off). */
async function conflict(run) {
  const { a, b } = run;
  const lost = /No slot is free[^.]*lost/;
  const onB = await conflictOn(run, { home: a, away: b, classId: 'mage', tags: { home: 'A-edit', away: 'B-edit' },
    fate: lost, label: 'conflict-lost' });
  const problems = [...onB.problems];
  const bSlots = await b.slots();
  const wantedB = '1: mage[A-edit,A2-mage] warrior[A2-warrior] | 2: ranger[B1-ranger] | 3: warrior[B2-warrior]';
  expect(problems, 'B\'s slots after keeping the cloud\'s mage', slotsText(bSlots), wantedB);
  await a.syncNow();
  const onA = await conflictOn(run, {
    home: b,
    away: a,
    classId: 'warrior',
    tags: { home: 'B-edit', away: 'A-edit' },
    fate: /goes to slot 3/,
    label: 'conflict-spare',
    cut: true,
    lands: '3 from 1',
  });
  problems.push(...onA.problems);
  const aSlots = await a.slots();
  const wantedA = '1: mage[A-edit,A2-mage] warrior[A2-warrior,B-edit] | 2: mage[A1-mage] '
    + '| 3: warrior[A-edit,A2-warrior]';
  expect(problems, 'A\'s slots after keeping the cloud\'s warrior', slotsText(aSlots), wantedA);
  const lines = [`B asked: ${oneLine(onB.asked.dialog.title)}; B's slots: ${slotsText(bSlots)}`,
    `A asked: ${oneLine(onA.asked.dialog.title)}; A's slots: ${slotsText(aSlots)}`];
  return { lines, problems };
}

/** `merge`: the warrior changed on A and the mage on B: each syncs with no question and ends with both. */
async function merge(run) {
  const { a, b, service } = run;
  const problems = [];
  await b.syncNow();
  await a.call('cloudAddItem', { classId: 'warrior', tag: 'A-merge' });
  await b.call('cloudAddItem', { classId: 'mage', tag: 'B-merge' });
  for (const device of [a, b, a]) {
    const state = await device.syncNow();
    if (state.dialog.open || state.pending) problems.push(`${device.name} was asked: "${state.dialog.title}"`);
  }
  const wanted = 'mage[A-edit,A2-mage,B-merge] warrior[A-merge,A2-warrior,B-edit]';
  const aOne = heroesText((await a.slots())[1]);
  const bOne = heroesText((await b.slots())[1]);
  const kept = heroesText(heroesOfSave(await service.readSave((await a.state()).token)));
  expect(problems, 'A\'s slot 1', aOne, wanted);
  expect(problems, 'B\'s slot 1', bOne, wanted);
  expect(problems, 'the service\'s save', kept, wanted);
  return { lines: [`A's slot 1: ${aOne}`, `B's slot 1: ${bOne}`, `the service: ${kept}`], problems };
}

/**
 * `reboot` (#556): the hero B plays changed on A while B was closed; B opened again as a returning player's game opens
 * on a slow device: cold, its lobby shown while the fight's and the other heroes' programs are still to warm, and
 * none of the frames that warm them run yet (a slow device's warm-up takes that long). Its first sync comes down with
 * A's change meanwhile, and B's play saves its hero (a bank, gear off the floor) before the warm-up is over. B must
 * play the cloud's hero from the moment it's downloaded, and its save must keep A's change, in its slot and in the
 * service. `--canary` drops A's change from the hero B plays just before that save: it must be caught.
 */
async function reboot(run) {
  const { side, a, b, service } = run;
  const problems = [];
  const { classId } = await b.call('cloudInPlay');
  await a.call('cloudAddItem', { classId, tag: 'A-away' });
  await a.syncNow();
  const before = (await b.state()).lastSync;
  await b.reboot(side);
  const synced = await b.until((state) => state.status !== 'syncing' && state.lastSync > before,
    'synced after it was opened again');
  const readying = await b.call('cloudReadying');
  const downloaded = await b.call('cloudInPlay');
  await b.call('cloudPlay', { tag: 'B-back', drop: run.canary ? 'A-away' : '' });
  await b.call('cloudWarmUp');
  const inPlay = await b.call('cloudInPlay');
  const stored = (await b.slots())[1][classId] ?? [];
  for (const tag of ['A-away', 'B-back']) {
    if (!stored.includes(tag)) problems.push(`B's slot 1 ${classId} lacks ${tag}: [${stored.join(',')}]`);
    if (!inPlay.tags.includes(tag)) problems.push(`B plays a ${classId} without ${tag}: [${inPlay.tags.join(',')}]`);
  }
  await openSaves(b);
  await b.syncNow();
  const save = heroesOfSave(await service.readSave((await a.state()).token));
  const kept = [...(save[classId] ?? [])].sort();
  for (const tag of ['A-away', 'B-back']) {
    if (!kept.includes(tag)) problems.push(`the service's ${classId} lacks ${tag}: [${kept.join(',')}]`);
  }
  const lines = [
    `B opened again cold, then ${synced.status}`
      + `${readying ? `, the lobby "${readying}"` : ''}; B played ${classId}[${downloaded.tags.join(',')}] meanwhile`,
    `B saved its play, then warmed: plays ${classId}[${inPlay.tags.join(',')}], `
      + `its slot 1 holds [${stored.join(',')}]`,
    `the service's ${classId}: [${kept.join(',')}]`,
  ];
  return { lines, problems };
}

/** A slot 1 hero of A's that B doesn't play (the curios are the slot's, whichever hero bought them). */
async function otherHero(run) {
  const { classId } = await run.b.call('cloudInPlay');
  const heroes = Object.keys((await run.a.slots())[1]).filter((id) => id !== classId);
  if (!heroes.length) throw new Error('lab: cloud: slot 1 has no hero B doesn\'t play');
  return heroes[0];
}

/** `house`: A buys a curio on a hero B doesn't play and syncs; B, in its house, syncs and shows it there. */
async function house(run) {
  const { a, b } = run;
  const problems = [];
  const classId = await otherHero(run);
  const { id, spot } = BOUGHT.house;
  await b.call('cloudIntoHouse');
  const before = await b.call('cloudHouseCurios');
  await a.call('cloudBuyCurio', { classId, id, spot });
  await a.call('cloudSync');
  const synced = await b.call('cloudSync');
  if (synced.dialog.open) problems.push(`B was asked "${synced.dialog.title}"`);
  const stored = await b.call('cloudStoredCurios', classId);
  const shown = await b.call('cloudHouseCurios');
  if (!stored.includes(id)) problems.push(`B's slot 1 ${classId} keeps no ${id}: [${stored.join(',')}]`);
  if (!shown.includes(`${id}@${spot}`)) problems.push(`B's house shows no ${id} on ${spot}: [${shown.join(', ')}]`);
  const lines = [`A's ${classId} bought ${id}, set out on ${spot}; B's house before: [${before.join(', ')}]`,
    `B's house after its sync: [${shown.join(', ')}]`];
  return { lines, problems };
}

/** `closed`: A buys a curio and its page is closed `BEFORE_CLOSE_MS` later, inside the sync's wait: the service and
 *  then B must have it. A's page is gone after it (the scenarios after it play B alone). */
async function closed(run) {
  const { a, b, service } = run;
  const problems = [];
  const classId = await otherHero(run);
  const { id, spot } = BOUGHT.closed;
  const { token } = await a.state();
  await a.call('cloudBuyCurio', { classId, id, spot });
  await new Promise((resolve) => setTimeout(resolve, BEFORE_CLOSE_MS));
  // (closed as a tab is: its pagehide, and no more of its timers; Edge drops a keepalive write as its page goes
  // elsewhere, where a tab closed carries it on, as Chrome does both)
  await a.page.close({ runBeforeUnload: true });
  const curiosIn = async () => {
    const save = await service.readSave(token);
    const profile = JSON.parse(save[`hero.${classId}`]?.value[PROFILE(classId)] ?? 'null');
    return profile?.decor ?? [];
  };
  const started = Date.now();
  let kept = await curiosIn();
  while (!kept.includes(id) && Date.now() - started < AFTER_CLOSE_MS) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    kept = await curiosIn();
  }
  if (!kept.includes(id)) problems.push(`the service's ${classId} never got ${id} after A closed: [${kept.join(',')}]`);
  await b.call('cloudSync');
  const shown = await b.call('cloudHouseCurios');
  if (!shown.includes(`${id}@${spot}`)) problems.push(`B's house shows no ${id} on ${spot}: [${shown.join(', ')}]`);
  const lines = [`A's ${classId} bought ${id} and A closed ${BEFORE_CLOSE_MS} ms later`,
    `the service's ${classId} keeps [${[...kept].sort().join(',')}] ${Date.now() - started} ms after`,
    `B's house after its sync: [${shown.join(', ')}]`];
  return { lines, problems };
}

/** `expired`: B's session refused as it syncs: signed out, and the lobby's card says so, whole in the window. */
async function expired(run) {
  const { b, service } = run;
  const problems = [];
  const refuse = (route) => route.fulfill({ status: 401, contentType: 'text/plain', body: 'signed out' });
  // (in the lobby as he plays it: the save slots screen, which the scenarios before left open, says it on its bar)
  await b.call('cloudCloseSaves');
  await b.context.route(`${service.url}/saves/save`, refuse);
  let state;
  try {
    state = await b.call('cloudSync');
  } finally {
    await b.context.unroute(`${service.url}/saves/save`, refuse);
  }
  expect(problems, 'B after its session was refused', state.status, 'signedOut');
  if (!state.toast.shown)
    problems.push(`the lobby never said it: B shows "${state.message}" on the save slots bar alone`);
  else if (!/signed out/i.test(state.toast.text)) problems.push(`the lobby's card says "${state.toast.text}"`);
  if (state.toast.shown && !state.toast.whole) problems.push('the lobby\'s card reaches past the window');
  if (state.toast.shown) problems.push(...await toastShots(run));
  const lines = [`B: ${state.status} (${state.message}); the lobby's card: `
    + `${state.toast.shown ? `"${state.toast.text}"` : 'none'}`];
  return { lines, problems };
}

/** Signs `device` in by a code of the account's, as a player types it; resolves to the dialog that answers it. */
async function signInByCode(run, device) {
  await device.click('#saves .sv-cloud .sc-code');
  await device.until((state) => state.dialog.open, 'asked for a sign-in code');
  await device.page.locator('#cloud-dialog .cd-code').fill(await run.service.signInCode(run.token), { force: true });
  await device.click('#cloud-dialog .dc-buttons .primary');
  const asked = state =>
    state.dialog.open && state.identity.session?.via === 'code' && !/code/.test(state.dialog.title);
  return (await device.until(asked, 'answered the sign-in code')).dialog;
}

/** `deleted`: B brings the cloud save down, plays slot 2 and deletes slot 1, then signs in afresh: the cloud's heroes
 *  are gone, so B's slot 2 can go up, and none of its slots is moved for a save that holds nothing. */
async function deleted(run) {
  const { b, service } = run;
  const problems = [];
  await b.call('cloudSeed', { 2: { ranger: ['B2-ranger'] } });
  await openSaves(b);
  const first = await signInByCode(run, b);
  expect(problems, 'the dialog before the delete', first.title, 'Your cloud save comes to this device');
  await b.click('#cloud-dialog .dc-buttons .primary');
  await b.until((state) => state.linked && state.status === 'synced' && !state.dialog.open, 'synced the download');
  // (pictured while slot 1 is the one played: the most the dialog ever says)
  await b.click('#saves .sv-pane[data-slot="1"] .sv-del');
  const said = await b.page.evaluate(() => document.querySelector('#save-delete .sd-what').innerText);
  if (!/deleted on your other devices too/.test(said))
    problems.push(`the delete never says other devices lose it: "${said}"`);
  await shoot(run, b, 'delete-cloud-slot');
  await b.click('#save-delete .sd-cancel');
  await pickSlot(b, 2);
  await b.until((state) => !state.savesOpen, 'played slot 2');
  await openSaves(b);
  await b.click('#saves .sv-pane[data-slot="1"] .sv-del');
  await b.page.locator('#sd-input').fill('DELETE', { force: true });
  await b.click('#save-delete .sd-ok');
  const held = async () => heroesText(heroesOfSave(await service.readSave(run.token)));
  const kept = await readUntil(held, (heroes) => heroes === 'empty', GOES_UP_MS);
  expect(problems, 'the service\'s heroes after the delete, no sync asked for', kept, 'empty');
  await b.syncNow();
  await b.click('#saves .sc-more > summary');
  await b.click('#saves .sc-menu .sc-out');
  await b.until((state) => state.status === 'signedOut', 'signed out');
  const again = await signInByCode(run, b);
  expect(problems, 'the dialog after the delete', again.title, 'Which save goes to the cloud?');
  const lines = [`the delete said: ${oneLine(said)}`, `signed in after it, B was asked: ${again.title}`];
  if (problems.length) return { lines, problems };
  await b.click('#cloud-dialog .cd-slot[data-slot="2"]');
  await b.until((state) => state.linked && state.status === 'synced', 'synced slot 2 as the cloud save');
  const slots = slotsText(await b.slots());
  const save = heroesText(heroesOfSave(await service.readSave(run.token)));
  expect(problems, 'B\'s slots', slots, '1: ranger[B2-ranger] | 2: empty | 3: empty');
  expect(problems, 'the service\'s save', save, 'ranger[B2-ranger]');
  lines.push(`B's slot 2 chosen: ${slots}; the service holds ${save}`);
  return { lines, problems };
}

/** The lobby's trouble card on B pictured on each of `TOAST_SCREENS` (`out/cloud/trouble-<screen>.png`), held whole
 *  within the window on each; the problems found. */
async function toastShots(run) {
  const { b } = run;
  const problems = [];
  if (run.pictures) mkdirSync(PICTURES, { recursive: true });
  for (const screen of TOAST_SCREENS) {
    const metrics = { width: screen.width, height: screen.height, deviceScaleFactor: screen.ratio, mobile: false };
    await b.devtools.send('Emulation.setDeviceMetricsOverride', metrics);
    await b.settle();
    const { toast } = await b.state();
    if (!toast.shown || !toast.whole)
      problems.push(`the lobby's card at ${screen.name}: shown ${toast.shown}, whole ${toast.whole}`);
    if (!run.pictures) continue;
    const { data } = await b.devtools.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(PICTURES, `trouble-${screen.name}.png`), Buffer.from(data, 'base64'));
  }
  await b.devtools.send('Emulation.clearDeviceMetricsOverride');
  await b.settle();
  return problems;
}
