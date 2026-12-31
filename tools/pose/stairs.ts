// No pillars or parapets between the camera and the soles. The stepped
// stone and interpolated terrain have intentionally different heights.
import { LitMaterial, Node, Vec3, type World } from '../../src/engine/api/index.ts';
import { box } from '../../src/engine/api/shapes/index.ts';
import { buildModel } from '../../src/entities/models/index';
import { heroHead } from '../../src/entities/models/person/heroHead';
import { part } from '../../src/entities/models/rig';
import { gaitRate, legLength, type LegIK } from '../../src/entities/models/ik';
import { stepVelocity } from '../../src/entities/movement';
import { hallPace, hallStride } from '../../src/entities/hallSteps';
import { groundHeight, setRelief } from '../../src/world/ground';
import { HALL_RUN as run, STEP_RISE, TERRACE } from '../../src/data/hallTerrace';
import { CLASSES } from '../../src/data/classes';
import { HallContact } from '../lab/page/hallContact';
import type { KeeperAsked } from './keeper';

const tread = (z: number) => Math.min(TERRACE.high, Math.max(0,
  Math.ceil((TERRACE.stairFoot - z) / run - 1e-6)) * STEP_RISE);
const dt = 1 / 60;
/** Stand the dressed hero on the Hall flight and follow his steps through the landing. */
export async function stairStudy(asked: KeeperAsked, scene: World) {
  const { x, stairFoot: foot, front } = TERRACE;
  const half = 15, cell = 0.1, n = 301, heights = new Float32Array(n * n);
  for (let k = 0; k < n; k++) heights.fill(tread(k * cell - half), k * n, (k + 1) * n);
  setRelief({ half, cell, n, heights, dais: false });
  for (let i = -24; i < 26; i++) {
    const z = foot - (i + 0.5) * run;
    const stone = new LitMaterial({ color: i % 2 ? 0x8e8171 : 0xa39685 });
    part(box(3, STEP_RISE, run - 0.001), stone, scene, x, tread(z) - STEP_RISE / 2, z);
    part(box(3, 0.012, 0.012), new LitMaterial({ color: 0xc2b89f }), scene, x, tread(z) - 0.006, z + run / 2 - 0.006);
  }
  const hero = buildModel(asked.task), j = hero.joints!, at = new Node();
  const pace = CLASSES[asked.task].base.moveSpeed;
  scene.add(at);
  at.add(hero.root);
  const head = heroHead(hero);
  await head?.swapped;
  if (!head?.who) throw new Error('No face for the stair preview');
  const down = asked.from === 'down', sign = down ? 1 : -1;
  const running = asked.from === 'run';
  const requested = asked.from === 'walk' ? 1.5 : pace;
  at.position.set(x, down ? TERRACE.high : 0, down ? front - 1 : foot + (running ? 5 : 1));
  hero.root.rotation.y = down ? 0 : Math.PI;
  const legs = j.root.userData.legs as LegIK;
  const vel = new Vec3(), goal = new Vec3();
  let phase = 0, stop = false;
  const contact = new HallContact();
  const length = legLength(hero);
  const animate = (t: number) => {
    const speed = Math.abs(vel.z);
    legs.intend(goal, true);
    phase = legs.setOff(phase) + dt * Math.max(speed * gaitRate(speed, length),
      Math.abs(goal.z) * gaitRate(Math.abs(goal.z), length)) * legs.cadence;
    hero.animate({ t, dt, phase, move: Math.min(1, speed / pace), action: null, hit: 0, dead: -1, nocked: 0 });
    at.updateMatrixWorld(true);
  };
  // Finish stowing the Ranger's arrow before he starts up the flight.
  for (let k = -150; k < 0; k++) animate(k * dt);
  return {
    pose(t: number) {
      const pos = at.position;
      if (down ? pos.z > foot + 0.68 : pos.z < front - (running ? 2 : 0.68)) stop = true;
      goal.z = stop ? 0 : sign * requested;
      if (asked.from !== 'unassisted') hallPace(pos, goal);
      stepVelocity(vel, goal, dt);
      pos.z += vel.z * dt;
      const y = groundHeight(x, pos.z);
      pos.y += (y - pos.y) * (1 - Math.exp(-dt * (y > pos.y ? 32 : 14)));
      hallStride(j, pos, vel, hero.root.rotation.y, dt, asked.from !== 'unassisted');
      animate(t);
      contact.read(j, pos.z);
      head.frame(dt);
      // Track the slope so the camera never bounces on the terrain grid.
      const rise = Math.max(0, Math.min(TERRACE.high, (foot - pos.z) * STEP_RISE / run));
      return new Vec3(x, rise + 0.94, pos.z);
    },
    dispose() { head.dispose(); },
    read() {
      if (!stop || !contact.frames) throw new Error('Did not complete the flight');
      return [contact.summary(), ...(!down && asked.from !== 'unassisted' ? contact.check(false) : [])];
    },
  };
}
