// `lab coop --scenarios outline`: a partner hidden behind a prop is outlined through it on the watcher's screen
// (src/ui/overlay/partyOutline.ts), in plain view he isn't, and with the setting off he never is.
// `--canary`: the watcher's game never counts a partner hidden; the hidden case must be caught.

const HEARD_FRAMES = 90;
const FADE_FRAMES = 30;
const SWARM_CLOSES = 180;

/** Run the swarm on the normal game path. The host should see the guest through attacking husks. */
export async function partnerInBattle(pair, lines, { canary, pictures }) {
  const problems = [];
  const both = (fn, args) => Promise.all(pair.pages.map((page) => pair.call(page, fn, args)));
  const host = (fn, args) => pair.call(pair.host, fn, args);
  const read = () => host('coopOutlineBattle', {});
  await both('coopClearWave');
  // A fixed dye keeps the pictures comparable across runs (the guest normally picks Any).
  await pair.call(pair.guest, 'coopPickColour', { colour: 'white', request: true });
  const [start] = await both('coopSwarmSetUp', { experimental: false });
  if (canary) await host('coopOutlineBlind');
  await pair.run(HEARD_FRAMES);
  const before = await read();
  await pair.run(SWARM_CLOSES);
  const counts = (await both('coopSwarmRead')).map((state) => {
    if (state.phase !== 'fighting') problems.push('outline: a player is outside the fight');
    return state.foes.filter((foe) => foe.alive && !foe.rising).length;
  });
  const battle = await read();
  lines.push(
    `battle: ${counts.join('/')} standing foes on host/guest, host lost ${Math.round(before.life - battle.life)} life`
  );
  if (counts.some(n => n !== start.wave.length)) problems.push('outline: the swarm did not reach both players');
  if (battle.life >= before.life) problems.push('outline: the swarm never hurt the host');
  if (battle.dye !== 'white') problems.push('outline: the host never received the guest’s white dye');

  for (const view of ['third', 'first', 'top']) {
    await host('coopInspectView', { view });
    await pair.resync();
    await host('coopOutlineBattle', { aim: true });
    await host('coopOutlineSetting', { on: true });
    // A camera cut can land just after the old view switched the outline off.
    // Allow the full hold and fade, then check the very next draw at full strength.
    await pair.run(Math.ceil(battle.settleMs / pair.frameMs));
    for (const on of [true, false]) {
      if (!on) await host('coopOutlineSetting', { on });
      if (pictures) lines.push(...await pair.picture(`battle-${view}-${on ? 'on' : 'off'}`));
      else {
        await host('coopDrawing', { on: true });
        await pair.turn(1);
        await host('coopDrawing', { on: false });
      }
      const seen = await read();
      if (seen.view !== view) problems.push(`outline: expected ${view} view, got ${seen.view}`);
      lines.push(`${view} ${on ? 'on' : 'off'}: ${seen.sent?.meshes ?? 0} meshes sent for the outline`
        + (on ? `, ${seen.hiddenPoints[0]} points hidden, strength ${seen.strengths[0] ?? 0}` : ''));
      if (on) {
        if (seen.prop || !(seen.hiddenPoints[0] >= 2)) problems.push(`${view}: expected foes to block the partner`);
        const drawn = seen.slots[0] === seen.slot && seen.strengths[0] >= 0.95 && seen.sent?.meshes > 0;
        if (canary) {
          lines.push(`${view}: missing outline ${drawn ? 'missed' : 'caught'}`);
          if (drawn) problems.push(`${view}: the canary went undetected`);
        } else if (!drawn) problems.push(`${view}: missing partner outline in battle`);
      } else if (seen.slots.length || seen.sent) problems.push(`${view}: outline still sent with the setting off`);
    }
  }
  return problems;
}

/**
 * Plays it on `pair` (its room open already, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function partnerOutlined(pair, callPage, lines, { canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  const picture = async name => {
    if (pictures) lines.push(`pictured ${(await pair.picture(`outline-${name}`)).join(', ')}`);
  };
  const staged = await callPage(host, 'coopOutlineStand', { who: 'watcher' });
  if (!staged.prop) return [...problems, 'outline: the village has no prop to hide behind'];
  await pair.run(30);
  const { camera } = await callPage(host, 'coopOutlineStand', { who: 'watcher' });
  if (canary) await callPage(host, 'coopOutlineBlind');
  const read = async () => callPage(host, 'coopOutlineSeen');

  await callPage(guest, 'coopOutlineStand', { who: 'seen', camera });
  await pair.run(HEARD_FRAMES);
  let seen = await read();
  lines.push(
    `partner in plain view: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'} (points hidden ` +
    `${seen.hiddenPoints.join(',')})`
  );
  if (seen.slots.length) problems.push('outline: a partner in plain view is outlined');
  lines.push('host: ' + await callPage(host, 'coopOutlineWhere'));
  lines.push('guest: ' + await callPage(guest, 'coopOutlineWhere'));
  await picture('in-view');

  await callPage(guest, 'coopOutlineStand', { who: 'hidden', camera });
  await pair.run(HEARD_FRAMES);
  seen = await read();
  const top = Math.max(0, ...seen.strengths);
  lines.push(
    `partner behind the prop: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'}, strength ` +
    `${top.toFixed(2)}, colour #${seen.color.toString(16)}`
  );
  if (!seen.slots.length) problems.push('outline: a partner behind a prop is not outlined');
  else if (top < 0.95)
    problems.push(`outline: the partner behind the prop is outlined at ${top.toFixed(2)}, not in full`);
  await picture('hidden');

  // a foe between the camera and a partner in the open hides him as a prop does
  await callPage(guest, 'coopOutlineStand', { who: 'seen', camera });
  const spot = await callPage(guest, 'coopOutlineWhere');
  const at = /this hero \((-?[\d.]+),(-?[\d.]+)\)/.exec(spot);
  await callPage(host, 'coopOutlineFoe', { at: { x: Number(at[1]), z: Number(at[2]) } });
  await pair.run(HEARD_FRAMES);
  seen = await read();
  lines.push(
    `partner behind a foe: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'} (points hidden ` +
    `${seen.hiddenPoints.join(',')})`
  );
  if (!seen.slots.length) problems.push('outline: a partner behind a foe is not outlined');
  await picture('behind-foe');
  await callPage(host, 'coopOutlineFoe', { at: null });
  await callPage(guest, 'coopOutlineStand', { who: 'hidden', camera });
  await pair.run(HEARD_FRAMES);
  const cost = await callPage(host, 'coopOutlineCost', { calls: 2000 });
  lines.push(`one frame's outline work: ${cost.ms.toFixed(4)} ms (${cost.obstacles} props, ${cost.foes} foes)`);
  await callPage(host, 'coopOutlineSetting', { on: false });
  await pair.run(HEARD_FRAMES);
  seen = await read();
  await picture('hidden-setting-off');
  lines.push(`setting off: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'}`);
  if (seen.slots.length) problems.push('outline: a partner is outlined with the setting off');
  await callPage(host, 'coopOutlineSetting', { on: true });

  await callPage(guest, 'coopOutlineStand', { who: 'seen', camera });
  await pair.run(HEARD_FRAMES + FADE_FRAMES);
  seen = await read();
  lines.push(`out in the open again: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'}`);
  if (seen.slots.length) problems.push('outline: the outline stays after the partner came out from behind the prop');
  return problems;
}
