// Two real village pages over Pair's usual delayed link. Speak first from the game
// that must ask its partner for the turn, then let the village lead take over.
import { pressTogether } from './coopChoiceKit.mjs';

/** Check both copies against the visitor, including the one with no local dialogue. */
function turnProblems(name, own, other) {
  const problems = [];
  if (!own.asked || own.locked) problems.push(`${name} didn't get Piers's answer`);
  if (other.asked || !other.locked) problems.push(`${name}'s turn wasn't exclusive`);
  if (Math.hypot(own.x - other.x, own.z - other.z) > 0.55) problems.push('Piers stopped in two different places');
  for (const view of [own, other]) {
    if (!(view.distance < 3.3)) problems.push(`${name} wasn't in reach on both games`);
    if (!(view.error < 28)) problems.push(`Piers looked away from the ${name}`);
  }
  return problems;
}

/** Run a visit from each side, then wait for the lead's next ordinary sky report. */
export async function neighboursTogether(pair, call, lines, { canary = false }) {
  const problems = [];
  const wait = seconds => pair.run(Math.ceil(seconds * 1000 / pair.frameMs));
  let gate = false;
  const see = (visitor, plant = false) => Promise.all(pair.pages.map((page, i) =>
    call(page, 'coopNeighbourSeen', { remote: i !== visitor, canary: plant && i !== visitor, gate })));
  const stand = (i, side) => call(pair.pages[i], 'coopNeighbourStand', { side, gate });
  const ask = i => pressTogether(pair, call, [i], 'e');
  const check = (i, views) => {
    const [own, other] = [views[i], views[1 - i]];
    const name = i ? 'guest' : 'host';
    lines.push(`${name} greets Piers: gaze off by ${own.error.toFixed(1)}° here and ${other.error.toFixed(1)}° there`);
    problems.push(...turnProblems(name, own, other));
  };

  // Let the place agree on a single lead before choosing which game goes first.
  await wait(1.25);
  const opening = await see(0);
  if (opening[0].lead === opening[1].lead) return ['neighbours: no single village lead'];
  if (opening.some(v => v.shelter || v.rain)) return ['neighbours: the visit did not begin dry'];
  const lead = opening[0].lead ? 0 : 1, first = 1 - lead;
  await stand(first, -1);
  await wait(0.48);
  if (!(await see(first))[first].talk) return ['neighbours: no Talk prompt for the visitor'];
  await ask(first);
  await wait(1.65);
  const greeting = await see(first);
  check(first, greeting);
  if (canary) {
    const turned = await see(first, true);
    const caught = turnProblems('visitor', turned[first], turned[lead]).includes('Piers looked away from the visitor')
      && greeting[lead].error < 28 && turned[lead].error > 120;
    lines.push(`canary: listener facing away ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push('the turned-away copy escaped the gaze check');
  }

  // Try E while occupied. Both games must still show the original turn.
  await stand(lead, 1);
  await wait(0.48);
  const blocked = (await see(first))[lead];
  if (blocked.talk || !blocked.locked) problems.push('the second visitor could interrupt Piers');
  await ask(lead);
  await wait(0.85);
  check(first, await see(first));

  // Leave by distance, without closing the conversation by hand.
  await stand(first, -3);
  await wait(1.1);
  const free = await see(first);
  if (free[first].distance <= 3.3 || free.some(v => v.asked || v.locked) || !free[lead].talk)
    problems.push('Piers did not release the first visitor and offer Talk to the second');
  await ask(lead);
  await wait(1.65);
  check(lead, await see(lead));

  const untilReport = await call(pair.pages[lead], 'coopNeighbourStorm');
  await wait(3);
  const running = await see(lead);
  if (running.some(v => !v.busy || v.asked || Math.hypot(v.x - free[lead].x, v.z - free[lead].z) < 0.7))
    problems.push('the storm did not interrupt both copies and send Piers towards cover');
  await wait(Math.max(0, untilReport - 3) + 1.2);
  const [a, b] = await see(lead);
  lines.push(`rain at the fountain: host ${a.rain.toFixed(2)}, guest ${b.rain.toFixed(2)}, `
    + `skies ${Math.abs(a.sky - b.sky).toFixed(2)} s apart`);
  if (!a.shelter || !b.shelter || !(a.rain > 0.45 && b.rain > 0.45) || Math.abs(a.sky - b.sky) > 0.65)
    problems.push('the lead’s downpour did not reach both games');
  // The guard holds this side of the bridge even during the downpour.
  // Read both posed heads, then trade places and pass the turn back.
  await Promise.all(pair.pages.map(page => call(page, 'coopEnterHouse', { id: 'castle' })));
  for (let frames = 0; frames < 1200; frames += pair.turnFrames) {
    await pair.run(pair.turnFrames);
    const rooms = await Promise.all(pair.pages.map(page => call(page, 'coopCastleSeen')));
    if (rooms.every(s => s.room === 'castle')) {
      gate = true;
      break;
    }
  }
  if (!gate) return [...problems, 'neighbours: the party did not reach the ward'];
  await wait(2.5);
  const atGate = await see(0);
  const guest = atGate[0].lead ? 1 : 0;
  await stand(guest, -1);
  await stand(1 - guest, 1);
  await wait(0.8);
  for (const i of [guest, 1 - guest]) {
    const who = i ? 'guest' : 'host';
    if (!(await see(i))[i].talk) problems.push('bridge watch did not offer Talk to the ' + who);
    await ask(i);
    await wait(1.85);
    const views = await see(i), own = views[i], other = views[1 - i];
    lines.push(who + ' greets the bridge watch: ' + [own, other].map(v => v.error.toFixed(1) + '°').join(' and '));
    problems.push(...turnProblems(who, own, other).map(s => s.replace('Piers', 'Bridge guard')));
    if (other.talk) problems.push('bridge watch offered a second conversation');
    await ask(i);
    await wait(1.1);
  }
  return problems.map(problem => 'neighbours: ' + problem);
}
