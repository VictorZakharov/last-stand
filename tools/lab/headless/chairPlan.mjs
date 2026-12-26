// A hero's way into a chessboard's chair and out of it, drawn in Node from his joints alone (`lab sitmotions --plan`):
// a cell a few frames apart, from above and from the chair's open side, the chair and the table as they stand at that
// moment. It takes a second, where a film of the game takes a boot: to see where he goes before anything is pictured.
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';

const OUT = fileURLToPath(new URL('../out/sitmotions/', import.meta.url));
/** a cell for every so many frames, and how many a row */
const EVERY = 7;
const COLUMNS = 12;
/** how he stands is said for every so many frames */
const STANDS_EVERY = 4;
/** a cell's side, its pixels to a metre, and where its middle is (m: from above x and z, from the side z and y) */
const CELL = 170, SCALE = 95;
const ABOVE = { across: 0.2, down: 0.1 }, BESIDE = { across: 0.1, down: 0.85 };
/** the chair and the table as they're drawn (m, the chair's own frame and the floor's: seatStage.mjs) */
const CHAIR = { half: 0.25, back: [-0.25, -0.19], seat: [-0.19, 0.22], cushion: 0.46, rail: 1.137 };
const TABLE = { ahead: 0.67, r: 0.43, low: 0.71, high: 0.76 };
/** his bones, as pairs of joints, a colour each: his left cold, his right warm */
const BONES = [
  ['shoulderL', 'elbowL', '#4aa3ff'], ['elbowL', 'handL', '#4aa3ff'], ['shoulderR', 'elbowR', '#ff8a3c'],
  ['elbowR', 'handR', '#ff8a3c'], ['thighL', 'kneeL', '#2b6cb0'], ['kneeL', 'ankleL', '#2b6cb0'],
  ['thighR', 'kneeR', '#b4501a'], ['kneeR', 'ankleR', '#b4501a'], ['shoulderL', 'shoulderR', '#ddd'],
  ['thighL', 'thighR', '#999'], ['spine', 'chest', '#ddd'], ['chest', 'head', '#ddd'],
];
const JOINTS = [...new Set(BONES.flatMap(([from, to]) => [from, to]))];

/** This frame of him: his joints in the world, how far the chair is drawn out, and how far through his sit he is. */
export function planStep(joints, seat, when, through) {
  const at = {};
  for (const name of JOINTS) {
    const { elements } = joints[name].matrixWorld;
    at[name] = [elements[12], elements[13], elements[14]];
  }
  return { at, out: -seat.entry.slide.position.z, when, through };
}

/** One view of a frame: `flat` takes a point of the world onto it (m), `ground` draws what stands there first. */
function drawView(context, step, flat, ground) {
  ground();
  context.lineWidth = 3;
  for (const [from, to, colour] of BONES) {
    context.strokeStyle = colour;
    context.beginPath();
    context.moveTo(...flat(step.at[from]));
    context.lineTo(...flat(step.at[to]));
    context.stroke();
  }
  context.fillStyle = '#fff';
  for (const name of ['handL', 'handR']) context.fillRect(...flat(step.at[name]).map((v) => v - 2), 4, 4);
}

/** A cell: the frame from above over the frame from the side. */
function drawCell(context, step, left, top) {
  context.save();
  context.beginPath();
  context.rect(left, top, CELL - 2, CELL * 2 - 2);
  context.clip();
  context.fillStyle = '#1c2026';
  context.fillRect(left, top, CELL, CELL * 2);
  const block = (at, colour, [x0, y0], [x1, y1]) => {
    const [a, b] = [at([x0, y0]), at([x1, y1])];
    context.fillStyle = colour;
    context.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  };
  const above = ([x, z]) => [left + CELL / 2 + (x - ABOVE.across) * SCALE, top + CELL / 2 + (z - ABOVE.down) * SCALE];
  drawView(context, step, ([x, , z]) => above([x, z]), () => {
    context.fillStyle = '#4d5a3a';
    context.beginPath();
    context.arc(...above([0, TABLE.ahead]), TABLE.r * SCALE, 0, Math.PI * 2);
    context.fill();
    block(above, '#5b2a2e', [-CHAIR.half, CHAIR.seat[0] - step.out], [CHAIR.half, CHAIR.seat[1] - step.out]);
    block(above, '#a07040', [-CHAIR.half, CHAIR.back[0] - step.out], [CHAIR.half, CHAIR.back[1] - step.out]);
  });
  const beside = ([z, y]) => [
    left + CELL / 2 + (z - BESIDE.across) * SCALE,
    top + CELL * 1.5 - (y - BESIDE.down) * SCALE,
  ];
  drawView(context, step, ([, y, z]) => beside([z, y]), () => {
    block(beside, '#4d5a3a', [TABLE.ahead - TABLE.r, TABLE.low], [TABLE.ahead + TABLE.r, TABLE.high]);
    const [seatBack, seatFront] = CHAIR.seat.map((z) => z - step.out);
    block(beside, '#5b2a2e', [seatBack, CHAIR.cushion - 0.1], [seatFront, CHAIR.cushion]);
    block(beside, '#a07040', [CHAIR.back[0] - step.out, 0], [CHAIR.back[1] - step.out, CHAIR.rail]);
  });
  context.fillStyle = '#fff';
  context.font = '11px sans-serif';
  context.fillText(`${step.when} (${step.through.toFixed(2)})`, left + 4, top + 12);
  context.restore();
}

/** How far a leg is bent at its knee (degrees, 0 straight). */
function kneeBend(at, side) {
  const [thigh, knee, ankle] = ['thigh', 'knee', 'ankle'].map((name) => at[name + side]);
  const upper = knee.map((v, k) => v - thigh[k]), lower = ankle.map((v, k) => v - knee[k]);
  const along = upper.reduce((sum, v, k) => sum + v * lower[k], 0);
  return Math.acos(Math.min(1, along / Math.hypot(...upper) / Math.hypot(...lower))) * 180 / Math.PI;
}

/** How he stands as he goes: his hips' height (cm) and his knees' bend (degrees, left/right), a few frames apart. A
 *  body that shuffles crouched reads here as low hips and two bent knees together. */
function standsLine(seen) {
  const cells = seen.map(({ at, through }) => {
    const hips = Math.round((at.thighL[1] + at.thighR[1]) * 50);
    return `${through.toFixed(2)}: ${hips} ${Math.round(kneeBend(at, 'L'))}/${Math.round(kneeBend(at, 'R'))}`;
  });
  return `his hips (cm) and knees (degrees, left/right) by how far through he is: ${cells.join(', ')}`;
}

/** The plan of a sit's `steps` written, and where it is, as words, with how he stands on the way. */
export async function drawPlan(name, steps) {
  const moving = ({ through }) => through > 0 && through < 1;
  const satStill = ({ through }, k) => through >= 1 && k % (EVERY * 5) === 0;
  const seen = steps.filter((step, k) => k % EVERY === 0 && (moving(step) || satStill(step, k)));
  const rows = Math.ceil(seen.length / COLUMNS);
  const canvas = createCanvas(COLUMNS * CELL, rows * CELL * 2);
  const context = canvas.getContext('2d');
  seen.forEach((step, k) => drawCell(context, step, (k % COLUMNS) * CELL, Math.floor(k / COLUMNS) * CELL * 2));
  await mkdir(OUT, { recursive: true });
  const file = `${OUT}plan-${name.replace(/[^\w+]+/g, '-')}.png`;
  await writeFile(file, canvas.toBuffer('image/png'));
  const close = steps.filter((step, k) => k % STANDS_EVERY === 0 && step.through > 0 && step.through < 1);
  return `his way drawn: ${file}; ${standsLine(close)}`;
}
