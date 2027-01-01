import assert from 'node:assert/strict';
import { test } from 'node:test';
import { driveFault, powerFaults, powerOf, retimed, rollOf, type CutStep } from '../power.ts';

/** how far the head has gone round him by `beat` (degrees, 0 its blow), and his hips (degrees) */
interface Cut { head: (beat: number) => number; hips?: (beat: number) => number }

const STEP = 1 / 60;
/** a cut's length (s): a beat takes half of it */
const LONG = 0.8;
/** from `from` to 0, gathering speed; then on to `on`, checked a moment and slowing */
const struck = (from: number, on: number, held = 0.1) => (beat: number): number => {
  if (beat <= 0.3) return from;
  if (beat <= 1) return from * (1 - ((beat - 0.3) / 0.7) ** 2);
  if (beat <= 1 + held) return on * 0.02 * (beat - 1) / held;
  return on * (0.02 + 0.98 * (1 - (1 - (beat - 1 - held) / (1 - held)) ** 1.6));
};
const turned = (beat: number): number => Math.min(1, Math.max(0, (beat - 0.3) / 0.45)) * 60;

function steps({ head, hips = turned }: Cut): CutStep[] {
  return Array.from({ length: Math.round(LONG / STEP) + 1 }, (_, k) => {
    const beat = k * STEP / LONG * 2;
    const way = head(beat) * Math.PI / 180;
    return { at: k * STEP, beat, head: [Math.sin(way) * 1.6, 0, Math.cos(way) * 1.6], hips: hips(beat) };
  });
}
const faults = (cut: Cut): string => powerFaults(powerOf(steps(cut))!).join('; ');

test('a side cut needs the body still turning into contact, even after a strong wind-up', () => {
  const wind: CutStep = { at: 0, beat: 0, hips: -60, head: [-1, 0, 0] };
  const plant: CutStep = { at: 0.3, beat: 0.7, hips: 0, chest: [0, 0], grip: [0, 0, 1], head: [-1, 0, 0] };
  const hit: CutStep = { at: 0.45, beat: 1, hips: 45, chest: [75, 0], grip: [1, 0, 0], head: [0, 0, 1] };
  assert.equal(driveFault([wind, plant, hit], true), undefined);
  assert.equal(driveFault([plant, { ...hit, hips: -45, chest: [-75, 0], grip: [-1, 0, 0] }], true), undefined);
  assert.match(driveFault([wind, plant, { ...hit, hips: 0 }], true)!, /hands outrun/);
  assert.match(driveFault([plant, { ...hit, chest: [10, 0] }], true)!, /hands outrun/);
  assert.equal(driveFault([plant, { ...hit, hips: 0, feet: [[0, 0, 0], [0, 0.1, 0]] }], false), undefined);
  const lifted: CutStep = { ...hit, feet: [[0, 0.1, 0], [0, 0.1, 0]] };
  assert.match(driveFault([plant, lifted], false)!, /both feet/);
  assert.match(driveFault([plant, hit, { ...lifted, at: 0.8, beat: 1.8 }], false)!, /both feet lift at 0.80/);
});

test('a travelling backhand needs the player to step across even when the hips lead the swing', () => {
  const load: CutStep = { at: 0, beat: 0, hips: 50, chest: [80, 20], grip: [0.2, 0, 0.2],
    head: [1, 0, 0], world: [1.4, 1, 0], pelvis: [0.4, 0.65, 0], feet: [[0.5, 0, 0], [0, 0.1, 0]] };
  const hit: CutStep = { at: 0.15, beat: 1, hips: -45, chest: [-30, 15], grip: [-0.2, 0, 0.4],
    head: [0.2, 0, 1.3], world: [0, 1.4, 2], pelvis: [-0.2, 0.85, 0.4], feet: [[0.4, 0.05, 0], [-0.5, 0, 0.6]] };
  assert.equal(driveFault([load, hit], true, true), undefined);
  assert.match(driveFault([load, { ...hit, pelvis: [0.2, 0.7, 0.4] }], true, true)!, /transfers/);
  assert.match(driveFault([{ ...load, pelvis: [0.2, 0.7, 0] }, hit], true, true)!, /hands carry/);
  assert.match(driveFault([load, { ...hit, feet: [[0.4, 0, 0], [-0.5, 0.1, 0.6]] }], true, true)!, /transfers/);
});

test('blade roll ignores the swing but counts both a twist and its reversal', () => {
  const raised: CutStep = { at: 0, beat: 0, hips: 0, grip: [0, 1, 0], head: [0, 2, 0], edge: [1, 0, 0] };
  const across: CutStep = { ...raised, head: [1, 1, 0], edge: [0, -1, 0] };
  assert.equal(rollOf([raised, across, raised]), 0);
  assert.equal(rollOf([raised, across, { ...across, edge: [0, 0, 1] }, across]), 180);
  assert.throws(() => rollOf([{ ...raised, edge: undefined }]), /grip and edge/);
});

test('a blow wound up, gathering speed, checked in the body and driven on is no fault', () => {
  assert.equal(faults({ head: struck(-130, 80) }), '');
});

test('a cut that never lands says nothing', () => {
  assert.equal(powerOf(steps({ head: struck(-130, 80) }).filter(({ beat }) => beat < 0.9)), undefined);
});

test('one that brakes before it lands is a fault', () => {
  const braked = (beat: number): number => (beat < 0.8 ? -130 + 122 * (beat / 0.8) ** 2 : -8 + 8 * (beat - 0.8) / 0.2);
  assert.match(faults({ head: (beat) => (beat <= 1 ? braked(beat) : struck(-130, 80)(beat)) }),
    /brakes before it lands/);
});

test('one whipped on after the blow is a fault', () => {
  const whipped = (beat: number): number => (beat < 1.35 ? 0 : Math.min(170, (beat - 1.35) * 900));
  assert.match(faults({ head: (beat) => (beat <= 1 ? struck(-130, 80)(beat) : whipped(beat)) }),
    /fastest after the blow/);
});

test('one no body checks, one hardly wound up and one stopped dead are faults', () => {
  assert.match(faults({ head: (beat) => (beat <= 1 ? struck(-130, 80)(beat) : (beat - 1) * 240) }), /as through air/);
  assert.match(faults({ head: struck(-60, 80) }), /hardly wound up/);
  assert.match(faults({ head: struck(-130, 10) }), /stops in the foe/);
});

test('arms that swing before the hips are a fault', () => {
  const late = (beat: number): number => Math.min(1, Math.max(0, (beat - 0.95) / 0.3)) * 60;
  assert.match(faults({ head: struck(-130, 80), hips: late }), /not his hips/);
});

test('keys retimed keep their order, the first, the blow and the last where they were', () => {
  const beats = [0, 0.4, 0.7, 0.9, 1, 1.3, 2];
  const to = retimed(steps({ head: (beat) => -130 + 130 * Math.min(1, beat) + 80 * Math.max(0, beat - 1) }), beats, 0.4,
    0.4);
  assert.deepEqual([to[0], to[1], to[4], to[6]].map((beat) => +beat.toFixed(2)), [0, 0.4, 1, 2]);
  assert.ok(to.every((beat, k) => !k || beat > to[k - 1]));
  // (an even swing gathers speed: half way there takes over half the time)
  assert.ok(to[2] > 0.75);
});
