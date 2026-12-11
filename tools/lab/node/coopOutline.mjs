// `lab coop --scenarios outline`: a partner hidden behind a prop is outlined through it on the watcher's screen
// (src/ui/overlay/partyOutline.ts), in plain view he isn't, and with the setting off he never is.
// `--canary`: the watcher's game never counts a partner hidden; the hidden case must be caught.

const HEARD_FRAMES = 90;
const FADE_FRAMES = 30;

/**
 * Plays it on `pair` (its room open already, in the village). Returns the problems found, its lines added to `lines`.
 */
export async function partnerOutlined(pair, callPage, lines, { canary = false, pictures = false }) {
  const problems = [];
  const [host, guest] = pair.pages;
  const picture = async (name) => { if (pictures) lines.push(`pictured ${(await pair.picture(`outline-${name}`)).join(', ')}`); };
  const staged = await callPage(host, 'coopOutlineStand', { who: 'watcher' });
  if (!staged.prop) return [...problems, 'outline: the village has no prop to hide behind'];
  await pair.run(30);
  const { camera } = await callPage(host, 'coopOutlineStand', { who: 'watcher' });
  if (canary) await callPage(host, 'coopOutlineBlind');
  const read = async () => callPage(host, 'coopOutlineSeen');

  await callPage(guest, 'coopOutlineStand', { who: 'seen', camera });
  await pair.run(HEARD_FRAMES);
  let seen = await read();
  lines.push(`partner in plain view: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'} (points hidden ${seen.hiddenPoints.join(',')})`);
  if (seen.slots.length) problems.push('outline: a partner in plain view is outlined');
  lines.push('host: ' + await callPage(host, 'coopOutlineWhere'));
  lines.push('guest: ' + await callPage(guest, 'coopOutlineWhere'));
  await picture('in-view');

  await callPage(guest, 'coopOutlineStand', { who: 'hidden', camera });
  await pair.run(HEARD_FRAMES);
  seen = await read();
  const top = Math.max(0, ...seen.strengths);
  lines.push(`partner behind the prop: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'}, strength ${top.toFixed(2)}, colour #${seen.color.toString(16)}`);
  if (!seen.slots.length) problems.push('outline: a partner behind a prop is not outlined');
  else if (top < 0.95) problems.push(`outline: the partner behind the prop is outlined at ${top.toFixed(2)}, not in full`);
  await picture('hidden');

  // a foe between the camera and a partner in the open hides him as a prop does
  await callPage(guest, 'coopOutlineStand', { who: 'seen', camera });
  const spot = await callPage(guest, 'coopOutlineWhere');
  const at = /this hero \((-?[\d.]+),(-?[\d.]+)\)/.exec(spot);
  await callPage(host, 'coopOutlineFoe', { at: { x: Number(at[1]), z: Number(at[2]) } });
  await pair.run(HEARD_FRAMES);
  seen = await read();
  lines.push(`partner behind a foe: outlined ${seen.slots.length ? seen.slots.join(',') : 'no one'} (points hidden ${seen.hiddenPoints.join(',')})`);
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
