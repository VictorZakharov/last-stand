// What the studio read of a motion as words: each arm, and what's wrong with it (`LOOK`).

/** how far off its place a hand may let a piece go (m), and how far into anything a piece may go */
const OFF = 0.03;
const INTO = 0.02;
/** how far his fist may be from what it's kept on (m) */
const UNHELD = 0.05;
/** and how far off a place it only goes by, or off the way it should point there (degrees), before that's said */
const BY = 0.1;
const TURNED = 45;
/** how far round a piece may go past what it had to on its way (degrees: over his shoulder takes some 80, an axe
 *  waved about while he bent for his shield was 103), and how hard it may be pulled (m/s²) */
const WAVED = 90;
/** how far what he holds may be turned from his fist (degrees), swinging in it too, and what a two-hander may ask of
 *  one hand and of both (N m) */
const ACROSS = 30;
const BEARS = { 'one hand': 10, 'both hands': 60 };
/** how far from his hips the middle of a two-hander's ten kilograms may be (cm; 45 when it weighed
 *  20): further out, his
 *  back bears it */
const LEVERED = 60;
/** how high an upper arm may be raised but to reach over his shoulder (degrees from hanging; 90 is level) */
const RAISED = 90;
/** how twisted a hand may be on its arm (`handTwist`) */
const TWISTED = 0.9;
const JERK = 30;

/** Where his joints and gear are at a moment, a line each: what a motion's places are chosen from. */
export function whereSaid({ t, spots }) {
  const said = (numbers) => numbers.map((number) => number.toFixed(2).padStart(5)).join(' ');
  const lines = Object.entries(spots).map(([name, { at, points, chest }]) => {
    return `    ${name.padEnd(10)} at ${said(at)}   points ${said(points)}   in his chest's ${said(chest)}`;
  });
  return [`  where at ${t.toFixed(2)} s`, ...lines].join('\n');
}

/** What was read of a motion, a line each: each arm solved, and what's wrong with it (short of a place it only goes by
 *  is no fault: of one where it lets a piece go or takes it, it is). */
export function saidOf(read, { pieces = {}, places }) {
  const { solved, into, twist, raised, hold, load, joints, flows, stops, hops, leaps = {} } = read;
  const laid = new Set(Object.values(pieces).flat().map(([, where]) => where));
  const lines = solved.map(({ side, at, to, arm }) => {
    const wrong = [...arm.faults];
    if (arm.off > OFF && laid.has(to)) wrong.push('it drops the rest of the way');
    else if (arm.off > OFF && places[to]?.thigh === 1) wrong.push('his hand hovers over his knee');
    else if (arm.off > BY) wrong.push('his arm can\'t get there');
    if (arm.turned > TURNED && !places[to]?.swings) wrong.push('turned another way');
    const said = wrong.length ? `LOOK: ${wrong.join('; ')}` : 'fine';
    const off = `${(arm.off * 100).toFixed(0)} cm and ${arm.turned.toFixed(0)}° off`;
    return `arm ${side} at ${at} s to ${to}: ${said} (${off}) [${arm.angles.join(', ')}]`;
  });
  for (const { piece, what, depth, at, spans } of Object.values(into)) {
    const off = what.startsWith('off ');
    if (depth <= (off ? UNHELD : INTO)) continue;
    const named = piece.startsWith('his') ? piece : `the ${piece}`;
    const lasts = spans.map(([from, to]) => `${from.toFixed(2)}-${to.toFixed(2)}`).join(', ');
    const deep = `${(depth * 100).toFixed(0)} cm ${off ? '' : 'into '}${what}`;
    lines.push(`LOOK: ${named} ${deep} at ${at.toFixed(2)} s (${lasts})`);
  }
  for (const [side, { most, at, stood }] of Object.entries(twist)) {
    const look = most > Math.max(TWISTED, stood + 0.05) ? 'LOOK: ' : '';
    const asStood = `${stood.toFixed(2)} as he stands`;
    lines.push(`${look}hand ${side} twisted ${most.toFixed(2)} at ${at.toFixed(2)} s (${asStood})`);
  }
  for (const [side, { most, at }] of Object.entries(raised)) {
    if (most <= RAISED) continue;
    lines.push(`LOOK: his elbow ${side} above his shoulder (${most.toFixed(0)}°) at ${at.toFixed(2)} s`);
  }
  for (const [joint, { most, at }] of Object.entries(joints)) {
    lines.push(`LOOK: his ${joint} ${most.toFixed(0)}° past its stop at ${at.toFixed(2)} s`);
  }
  for (const [what, { most, at }] of Object.entries(hold)) {
    if (most > ACROSS) lines.push(`LOOK: ${what}, ${most.toFixed(0)}° off his fist, at ${at.toFixed(2)} s`);
  }
  for (const [hands, { most, at }] of Object.entries(load)) {
    if (hands === 'his back') {
      const far = most > LEVERED ? 'LOOK: ' : '';
      lines.push(`${far}its weight ${most.toFixed(0)} cm out from his hips, on his back, at ${at.toFixed(2)} s`);
      continue;
    }
    const look = most > BEARS[hands] ? 'LOOK: ' : '';
    lines.push(`${look}its weight in ${hands}: ${most.toFixed(0)} N m at ${at.toFixed(2)} s`);
  }
  const stopped = stops.map((at) => at.toFixed(2)).join(', ');
  if (stopped) lines.push(`LOOK: the weapon stops in the air on its way at ${stopped} s`);
  for (const [piece, { piece: jumps, fist }] of Object.entries(hops)) {
    const when = (moments) => moments.map((at) => at.toFixed(2)).join(', ');
    if (jumps.length) lines.push(`LOOK: the ${piece} jumps from one frame to the next at ${when(jumps)} s`);
    if (fist.length) lines.push(`LOOK: his fist jumps along the ${piece} at ${when(fist)} s`);
  }
  for (const [side, moments] of Object.entries(leaps)) {
    const when = moments.map((at) => at.toFixed(2)).join(', ');
    if (when) lines.push(`LOOK: his hand ${side} jumps from one frame to the next at ${when} s`);
  }
  for (const [piece, stretches] of Object.entries(flows)) {
    for (const { from, to, waved, jerk, at } of stretches) {
      const said = [];
      if (waved > WAVED) said.push(`waved about (${waved.toFixed(0)}° more than its way)`);
      if (jerk > JERK) said.push(`jerks at ${at.toFixed(2)} s`);
      const held = `the ${piece} in his hand ${from.toFixed(1)} to ${to.toFixed(1)} s`;
      const read = `(${waved.toFixed(0)}°, ${jerk.toFixed(0)} m/s²)`;
      lines.push(`${said.length ? 'LOOK: ' : ''}${held}: ${said.join('; ') || 'smooth'} ${read}`);
    }
  }
  return lines;
}
