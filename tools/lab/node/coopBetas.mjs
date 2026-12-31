// `lab coop --scenarios betas`: a beta feature in a party goes by its host's choice, which nobody in it can change
// (from the owner: "if in coop, they should not be able to change what they're playing, and guests should respect
// host's selection"). The castle, by each game's arch, menu and rooms: a guest without it joins a host who has it, goes
// in with it and is out of it as he leaves the party; a guest within it joins a host who hasn't and is in the village.
// `--canary`: the guest's game lets go of its host's choice as it joins, which must be said both times.

const JOIN_WAIT = 600;
/** frames for a welcome to be heard and the arch to light or go dark (1.1 s) */
const HEARD_FRAMES = 120;
/** frames the castle may take to open, its place built on the way */
const OPENS_IN = 3600;

/** what the menu says beside the switch in a party: to the host (that it's the host's choice, he'd take for one he can
 *  make now), and to a guest */
const WHY_LOCKED = ['Locked in a party', 'The host\'s choice'];

const onOff = (on) => (on ? 'on' : 'off');
const saidOf = ({ on, own, open, menu, locked, why, room }) => `castle ${onOff(on)} (his own choice ${onOff(own)}), `
  + (open === null ? '' : `gate ${open ? 'open' : 'shut'}, `)
  + `its menu ${menu}${locked ? `, locked ("${why}")` : ''}, `
  + `he's in ${room ?? 'the village'}`;

/** Plays it on `pair` (its room open already). Returns the problems found, its lines added to `lines`. */
export async function betasTogether(pair, callPage, lines, { tags, canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;

  /** Both games as they are, held to `wanted`: whether it's on, and in a party's hands. */
  const held = async (what, wanted) => {
    for (const [at, page] of [host, guest].entries()) {
      const seen = await callPage(page, 'coopCastleSeen');
      lines.push(`${what}: ${tags[at]}: ${saidOf(seen)}`);
      const { on, room = null, locked } = wanted[at];
      const wrong = [];
      if (seen.on !== on || seen.menu !== onOff(on)) wrong.push(`it should be ${onOff(on)}`);
      if (seen.room === null && seen.open !== on) wrong.push(`its gate is ${seen.open ? 'open' : 'shut'}`);
      if (seen.locked !== locked) wrong.push(`its switch ${seen.locked ? 'can\'t' : 'can'} be changed`);
      const why = locked ? WHY_LOCKED[at] : '';
      if (seen.why !== why) wrong.push(`its menu says "${seen.why}" beside it, not "${why}"`);
      if (seen.room !== room) wrong.push(`he's in ${seen.room ?? 'the village'}`);
      problems.push(...wrong.map((fault) => `betas: ${what}: ${tags[at]}: ${fault}`));
    }
  };
  const apart = async () => {
    for (const page of pair.pages) await callPage(page, 'coopPartyLeave');
    await pair.run(HEARD_FRAMES);
  };
  const together = async () => {
    const code = await callPage(host, 'coopPartyHost', { tag: tags[0] });
    await callPage(guest, 'coopPartyJoin', { code, tag: tags[1] });
    await pair.until((h, g) => g.status === 'joined' && h.partners === 1, JOIN_WAIT, 'the guest never joined');
    if (canary) await callPage(guest, 'coopCastleUnheld');
    await pair.run(HEARD_FRAMES);
  };
  const goIn = async (page) => {
    await callPage(page, 'coopEnterHouse', { id: 'castle' });
    for (let frames = 0; frames < OPENS_IN; frames += pair.turnFrames) {
      await pair.run(pair.turnFrames);
      if ((await callPage(page, 'coopCastleSeen')).room === 'castle') return;
    }
    problems.push('betas: the castle never opened');
  };

  // --- a host who has it, a guest who hasn't
  await apart();
  await callPage(host, 'coopChooseCastle', { on: true });
  await callPage(guest, 'coopChooseCastle', { on: false });
  await pair.run(HEARD_FRAMES);
  await held('apart', [{ on: true, locked: false }, { on: false, locked: false }]);
  await together();
  await held('the host has it', [{ on: true, locked: true }, { on: true, locked: true }]);
  for (const page of [host, guest]) await callPage(page, 'coopPressCastle');
  await pair.run(HEARD_FRAMES);
  await held('switch pressed by both', [{ on: true, locked: true }, { on: true, locked: true }]);
  if (pictures) lines.push(`pictured ${(await pair.picture('betas-host-has-it')).join(', ')}`);
  if (!canary) {
    await goIn(guest);
    await held('the guest gone in', [{ on: true, locked: true }, { on: true, locked: true, room: 'castle' }]);
  }
  await apart();
  await held('the party left', [{ on: true, locked: false }, { on: false, locked: false }]);

  // --- a host who hasn't, a guest within it
  await callPage(host, 'coopChooseCastle', { on: false });
  await callPage(guest, 'coopChooseCastle', { on: true });
  await goIn(guest);
  await together();
  const without = { on: false, locked: true };
  await held('the host hasn\'t it, the guest came from within', [without, without]);
  await apart();
  await held('the party left again', [{ on: false, locked: false }, { on: true, locked: false }]);

  if (!canary) return problems;
  const wanted = ['the host has it: ' + tags[1], 'the host hasn\'t it, the guest came from within: ' + tags[1]];
  const missed = wanted.filter((what) => !problems.some((problem) => problem.includes(what)));
  const caught = wanted.length - missed.length;
  lines.push(`canary: the guest deaf to his host's choice: ${caught} of ${wanted.length} caught`);
  return missed.map((what) => `betas: canary: "${what}" went unseen`);
}
