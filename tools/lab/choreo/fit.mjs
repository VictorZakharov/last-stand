// The arm's keys of a cut moved, as little as they can be, to where a wrist closed on the hilt can hold the sword.
import { BLADE } from './skeleton.mjs';
import { swordArm } from './wrist.mjs';

/** moments a cut is read at while it is fitted */
const MOMENTS = 56;
/** what a key's numbers are, three at a time, and how far a try moves each (cm, then hundredths) */
const PARTS = { hand: 0, blade: 3, elbow: 6, palm: 9 };
const REACHES = [9, 26, 26, 26];
const DEGREES = 180 / Math.PI;
/** the beats the blow is struck over, where the blade's way matters most */
const STRUCK = [0.7, 1.25];
/** what a degree of the edge off its way costs over those */
const EDGE = 0.5;

/** The same tries every run. */
function seeded(seed) {
  let now = seed;
  return () => {
    now = (now * 16807) % 2147483647;
    return now / 2147483647 * 2 - 1;
  };
}

/** The keys of cut `link` fitted for `seconds`: rows of `[beat, hand, blade, elbow, palm]`, and what was left wrong. */
export async function fittedKeys(load, figure, link, seconds, seed = 11) {
  const { chainBody, chainKeys } = await load('/src/entities/models/swordChain.ts');
  const { curve } = await load('/src/entities/models/motion.ts');
  const { joints, Vec3 } = figure;
  const hold = await swordArm(load, joints, BLADE, { search: false });
  const wanted = chainKeys(link);
  const from = wanted[0][0];
  const beats = Array.from({ length: MOMENTS }, (_, i) => from + (2 - from) * i / (MOMENTS - 1));
  const trunk = ['hips', 'spine', 'chest'];
  const part = (numbers, at) => new Vec3(numbers[at], numbers[at + 1], numbers[at + 2]);
  const readAt = (rows, beat) => rows[0].slice(1).map((_, i) => curve(rows.map((row) => [row[0], row[i + 1]]), beat));

  const asked = beats.map((beat) => {
    figure.reset();
    chainBody(joints, link, beat, 1);
    const { chest } = figure.read();
    const numbers = readAt(wanted, beat);
    return {
      beat,
      chest,
      hand: part(numbers, PARTS.hand),
      blade: part(numbers, PARTS.blade).normalize(),
      elbow: part(numbers, PARTS.elbow).normalize(),
      palm: part(numbers, PARTS.palm).normalize(),
      turns: trunk.map((name) => joints[name].quaternion.clone()),
      place: joints.body.position.clone(),
    };
  });

  const held = (rows, i) => {
    const { beat, chest, turns, place } = asked[i];
    const numbers = readAt(rows, beat);
    trunk.forEach((name, k) => joints[name].quaternion.copy(turns[k]));
    joints.body.position.copy(place);
    joints.root.updateMatrixWorld(true);
    const hand = part(numbers, PARTS.hand);
    const blade = part(numbers, PARTS.blade).normalize();
    const palm = part(numbers, PARTS.palm).normalize();
    const elbow = part(numbers, PARTS.elbow).normalize();
    const at = hand.clone().multiplyScalar(0.01);
    const wrist = hold({ at, blade, palm, elbow }, chest);
    return { hand, blade, palm, elbow, wrist, short: wrist.hand.distanceTo(at.clone().add(chest)) * 100 };
  };
  const bend = (a, b, c) => a.clone().add(c).addScaledVector(b, -2).length();
  const costOf = (rows) => {
    const poses = beats.map((_, i) => held(rows, i));
    let cost = 0;
    poses.forEach((pose, i) => {
      const { beat, hand, blade } = asked[i];
      const struck = beat >= STRUCK[0] && beat <= STRUCK[1];
      cost += pose.wrist.asked ** 1.3 * 0.6 + pose.short * 0.5 + pose.elbow.angleTo(asked[i].elbow) * DEGREES * 0.1;
      cost += pose.blade.angleTo(blade) * DEGREES * (struck ? 0.7 : 0.2)
        + pose.hand.distanceTo(hand) * (struck ? 0.6 : 0.25);
      // (the palm's way is the edge's: free to roll, the wrist was eased by landing an axe on its flat)
      if (struck) cost += pose.palm.angleTo(asked[i].palm) * DEGREES * EDGE;
      if (!i || i === MOMENTS - 1) return;
      const [before, after] = [poses[i - 1], poses[i + 1]];
      cost += bend(before.hand, pose.hand, after.hand) * 0.6 + bend(before.blade, pose.blade, after.blade) * 12;
      cost += bend(before.palm, pose.palm, after.palm) * 14
        + bend(before.wrist.elbow, pose.wrist.elbow, after.wrist.elbow) * 130;
    });
    return { cost, poses };
  };

  const random = seeded(seed);
  const rows = wanted.map((row) => [...row]);
  let best = costOf(rows);
  const start = Date.now();
  for (let done = 0; done < 1; done = (Date.now() - start) / 1000 / seconds) {
    const heat = Math.max(0, 1 - done);
    const key = Math.floor((random() + 1) / 2 * rows.length * 0.9999);
    const moved = Math.floor((random() + 1) * 1.9999);
    const was = rows[key];
    rows[key] = was.map((value, i) => (i && Math.floor((i - 1) / 3) === moved
      ? value + random() * REACHES[moved] * (0.15 + heat) : value));
    const tried = costOf(rows);
    const slack = heat * heat * 2 * Math.max(0, -Math.log((random() + 1) / 2 + 1e-9));
    if (tried.cost < best.cost + slack) best = tried;
    else rows[key] = was;
  }
  return {
    rows,
    cost: best.cost,
    past: Math.max(...best.poses.map((pose) => pose.wrist.asked)),
    short: Math.max(...best.poses.map((pose) => pose.short)),
    off: Math.max(...best.poses.map((pose, i) => pose.blade.angleTo(asked[i].blade) * DEGREES)),
  };
}

/** Fitted `rows` as swordChain.ts writes them: the arm's (`HAND`), then the palm's (`PALM`). */
export function keyLines(rows, Vec3) {
  const way = (row, at) => {
    const { x, y, z } = new Vec3(row[at], row[at + 1], row[at + 2]).normalize();
    return [x, y, z];
  };
  const whole = (numbers) => numbers.map((value) => String(Math.round(value)).padStart(4)).join(', ');
  const hundredths = (row, at) => whole(way(row, at).map((value) => value * 100));
  const hand = rows.map((row) =>
    `    [${row[0].toFixed(2)}, ${whole(row.slice(1, 4))},  ${hundredths(row, 4)},  ${hundredths(row, 7)}],`);
  const palm = rows.map((row) =>
    `    [${row[0].toFixed(2)}, ${way(row, 10).map((value) => value.toFixed(2).padStart(5)).join(', ')}],`);
  return { hand, palm };
}
