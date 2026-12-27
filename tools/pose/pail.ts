// A full pail carried down the aisle. The bail pivots in the fist, the weight lags the first and last step.
import { LitMaterial, Mesh, Node, Vec3 } from '../../src/engine/api/index.ts';
import { cylinder } from '../../src/engine/api/shapes/index.ts';
import { fistAxisLocal } from '../../src/entities/models/hands';
import type { Keeper } from '../../src/entities/models/keeper';
import type { KeeperAsked, KeeperPlayed } from './keeper';
import { shoot, type Looked } from './looking';

const radius = 0.016;

function pail(): Node {
  const root = new Node();
  const wood = new LitMaterial({ color: 0xa76a37 });
  const iron = new LitMaterial({ color: 0x514b43 });
  const water = new LitMaterial({ color: 0x4e858f });
  const grip = new Mesh(cylinder(radius, radius, 0.28, 12), wood);
  grip.rotation.x = Math.PI / 2;
  root.add(grip);
  for (const sign of [-1, 1]) {
    const stay = new Mesh(cylinder(0.007, 0.007, 0.245, 8), iron);
    stay.position.set(0, -0.12, sign * 0.14);
    root.add(stay);
  }
  const tub = new Mesh(cylinder(0.146, 0.118, 0.26, 16), wood);
  tub.position.y = -0.34;
  root.add(tub);
  for (const height of [0.225, 0.425]) {
    const size = 0.151 - (height - 0.21) * 0.11;
    const band = new Mesh(cylinder(size, size, 0.022, 16), iron);
    band.position.y = -height;
    root.add(band);
  }
  const surface = new Mesh(cylinder(0.135, 0.135, 0.004, 16), water);
  surface.position.y = -0.209;
  root.add(surface);
  return root;
}

function ease(time: number, start: number, duration: number): number {
  const part = Math.min(1, Math.max(0, (time - start) / duration));
  return part * part * (3 - 2 * part);
}

/** A single lift, walk and stop with a pail, on the keeper's rig in the studio. */
export async function playPail(asked: KeeperAsked, room: Looked['room'], keeper: Keeper,
  dt: number): Promise<KeeperPlayed> {
  const pictures: KeeperPlayed['pictures'] = Object.fromEntries(asked.views.map(view => [view, []]));
  const hand = keeper.handBones[0];
  const axis = fistAxisLocal(hand, radius, new Vec3());
  const bucket = pail();
  const root = keeper.root;
  const old = root.position.clone();
  const facing = root.rotation.y;
  const parent = root.parent!;
  const tucked = keeper.ragTucked;
  keeper.tuckRag(true);
  parent.add(bucket);
  root.position.set(1.69, 0, -1.86);
  root.rotation.y = 0;
  root.updateMatrixWorld(true);
  keeper.placed();
  const moments = [...(asked.moments ?? [])];
  let angle = 0;
  let angularSpeed = 0;
  let last = 0;
  try {
    for (let k = -60; k <= Math.round(asked.seconds / dt); k++) {
      const time = k * dt;
      const rise = ease(time, 0.2, 0.92);
      const speed = 0.88 * (ease(time, 1.17, 0.52) - ease(time, 4.04, 0.58));
      const acceleration = (speed - last) / dt;
      last = speed;
      angularSpeed += dt * (-27 * angle - 3.6 * angularSpeed - 1.72 * acceleration);
      angle += dt * angularSpeed;
      root.position.z += dt * speed;
      const swing = Math.sin(6.1 * (time - 1.35)) * speed;
      const at = root.localToWorld(new Vec3(0.39, 0.502 + 0.338 * rise, 0.27 - 0.16 * rise + swing * 0.043));
      const free = root.localToWorld(new Vec3(-0.34, 0.81 + rise * 0.04, 0.44 - rise * 0.32 - swing * 0.1));
      const gaze = root.localToWorld(new Vec3(0.26, 0.52 + 0.95 * rise, 1.06 + rise * 1.5));
      const dir = new Vec3(0, 0, 1).transformDirection(root.matrixWorld);
      keeper.pose(dt, {
        speed, goal: { x: 0, z: speed }, crouch: 0.59 * (1 - rise), bend: 0.62 * (1 - rise),
        look: gaze, left: { at, grip: true, dir, r: radius, elbowLow: true },
        right: { at: free, elbowLow: true, cup: true },
      });
      bucket.position.copy(parent.worldToLocal(hand.vis.localToWorld(axis.clone())));
      bucket.rotation.x = -angle - 0.054 * swing;
      const due = asked.film ? k % Math.round(1 / dt / asked.film) === 0 : time >= moments[0] - 1e-6;
      if (k < 0 || !due) continue;
      moments.shift();
      for (const view of asked.views) {
        const near = asked.near === 'left' ? { joint: hand.vis, up: 0 } : undefined;
        pictures[view].push(await shoot({ root, room }, view, Math.atan2(dir.x, dir.z), near));
      }
    }
  } finally {
    bucket.removeFromParent();
    keeper.tuckRag(tucked);
    root.position.copy(old);
    root.rotation.y = facing;
    root.updateMatrixWorld(true);
    keeper.placed();
  }
  return { pictures, steps: [{ at: 0, step: 'lift' }, { at: 1.17, step: 'carry' }], read: [] };
}
