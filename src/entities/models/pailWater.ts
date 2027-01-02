import { Attribute, DynamicDrawUsage, Geometry, LitMaterial, Mesh, Node, Sphere, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { rustLook } from '../../engine/custom';
import { fallingLook, waterLook } from '../../engine/looks/water';
import { skyOnWater, WATER_LIT } from '../../world/fountain';
import { ease, EMPTY, FILL_TIME, flow, landing, LAST_DROPS, release, SCOOP, SPILL } from '../../data/farmWater';

// Both the open surface and the closed jet reuse their vertex buffers. Reserve the
// whole sweep for culling, even if the very first draw is just a bead on the rim.
function sheet(parent: Node, material: LitMaterial, rows: number, cols: number, closed: boolean) {
  const g = new Geometry(), width = closed ? cols : cols + 1;
  const positions = new Attribute(new Float32Array((rows + 1) * width * 3), 3).setUsage(DynamicDrawUsage);
  const uv = new Attribute(new Float32Array((rows + 1) * width * 2), 2);
  const indices: number[] = [];
  for (let i = 0; i <= rows; i++) for (let k = 0; k < width; k++) {
    const a = i * width + k, b = i * width + (k + 1) % width;
    uv.setXY(a, k / cols, i / rows);
    if (i < rows && k < cols) indices.push(a, a + width, b, b, a + width, b + width);
  }
  g.setAttribute('position', positions);
  g.setAttribute('uv', uv);
  g.setIndex(indices);
  g.boundingSphere = new Sphere(new Vec3(), closed ? 1.65 : 0.23);
  const mesh = new Mesh(g, material);
  parent.add(mesh);
  return { mesh, positions, finish() {
    positions.needsUpdate = true;
    g.computeVertexNormals();
  } };
}

const rows = 18, cols = 12, lengths = 32, sides = 10;
const radius = 0.137;

export function pailWater(pail: Node, stream: Node, garden: boolean) {
  const pool = new LitMaterial({ color: 0x488292, roughness: 0.13, transparent: true, depthWrite: false });
  const jet = new LitMaterial({ color: 0x75a7b5, roughness: 0.15, transparent: true, opacity: 0.52, depthWrite: false });
  pool.userData.litMost = jet.userData.litMost = WATER_LIT.most;
  rustLook(pool, waterLook(skyOnWater(), WATER_LIT));
  rustLook(jet, fallingLook(skyOnWater(), -2.3));
  const surface = sheet(pail, pool, rows, cols, false);
  surface.mesh.name = 'water level';
  const fall = sheet(stream, jet, lengths, sides, true);
  fall.mesh.name = 'pouring water';
  const bead = shapes.sphere(1, 7, 5);
  const drips = LAST_DROPS.map(() => new Mesh(bead, jet));
  const spray = Array.from({ length: 14 }, () => new Mesh(bead, jet));
  const ring = shapes.torus(1, 0.024, 4, 32).rotateX(Math.PI / 2);
  const rings = garden ? [] : [new Mesh(ring, jet), new Mesh(ring, jet)];
  stream.add(...spray, ...rings, ...drips);
  const ground = landing(garden);

  // Cut a horizontal plane through the tilted cylinder, one chord at a time.
  // Once it meets the bottom the back of the pool travels down the floor towards
  // the lip. The front edge never rises through the rim.
  function level(t: number, clock: number) {
    const c = Math.cos(pail.rotation.x), s = Math.sin(pail.rotation.x);
    const h = Math.min(-0.124 + 0.225 * ease((t - SCOOP) / FILL_TIME), 0.144 * c - radius * s + 0.006 * flow(t));
    const back = Math.max(-radius, (-0.129 * c - h) / Math.max(0.001, s));
    const front = Math.min(radius, (0.144 * c - h) / Math.max(0.001, s));
    surface.mesh.visible = t > SCOOP && t < EMPTY && front > back;
    if (!surface.mesh.visible) return;
    const sway = Math.sin(clock * 6.4), slosh = Math.sin(clock * 9.1 + 0.4);
    for (let i = 0; i <= rows; i++) {
      const z = back + (front - back) * (0.5 - 0.5 * Math.cos(Math.PI * i / rows));
      const r = Math.sqrt(Math.max(0, radius * radius - z * z));
      const y = (h + s * z) / c;
      for (let k = 0; k <= cols; k++) {
        const x = r * (2 * k / cols - 1);
        const chop = 0.003 * Math.sin(clock * 11 - z * 37) * Math.cos(clock * 5 + x * 42);
        const rise = 0.004 * ((x * x + z * z) / (radius * radius)) ** 6;
        const wave = (chop + 0.035 * x * sway + 0.045 * z * slosh + rise) * c;
        surface.positions.setXYZ(i * (cols + 1) + k, x, Math.max(-0.129, Math.min(0.144, y + wave)), z);
      }
    }
    surface.finish();
  }

  // Each ring of the jet remembers where the lip was at emission. The sheet
  // narrows as gravity accelerates the stream and rounds off downstream.
  function pour(t: number) {
    let oldest = SPILL;
    for (let i = 0; i < 4; i++) oldest = Math.max(SPILL, t - release(oldest, garden).flight);
    const newest = Math.min(t, EMPTY);
    fall.mesh.visible = newest > oldest && t < EMPTY + release(EMPTY, garden).flight;
    if (fall.mesh.visible) {
      for (let i = 0; i <= lengths; i++) {
        const born = newest + (oldest - newest) * i / lengths;
        const p = release(born, garden), age = t - born, vy = age * 9.8;
        const speed = Math.hypot(vy, p.speed), head = Math.sqrt(flow(born));
        const spread = 1 + 1.52 * Math.exp(-age * 13);
        const r = (0.002 + 0.025 * head) * Math.sqrt(p.speed / speed);
        const wobble = age * 0.011 * Math.sin(54 * born);
        for (let k = 0; k < sides; k++) {
          const a = -2 * Math.PI * k / sides;
          const size = r * (1 + 0.085 * Math.sin(3 * a + born * 63) + 0.08 * Math.cos(91 * born));
          const offset = size * Math.sin(a) / spread;
          fall.positions.setXYZ(i * sides + k, wobble + size * Math.cos(a) * spread,
            p.y - 4.9 * age * age + offset * p.speed / speed, p.z + age * p.speed + offset * vy / speed);
        }
      }
      fall.finish();
    }
    // Water clinging to the rim breaks off just as the worker rights the pail.
    for (const [k, drip] of drips.entries()) {
      const born = EMPTY + LAST_DROPS[k], age = t - born;
      const p = release(born, garden);
      drip.visible = age >= 0 && age <= p.flight;
      if (!drip.visible) continue;
      const r = 0.009 - 0.0013 * k;
      drip.position.set(0.012 * Math.sin(k * 5), p.y - 4.9 * age * age, p.z + p.speed * age);
      drip.scale.set(r, r * (1 + 3 * age), r);
      drip.rotation.x = -Math.atan2(p.speed, 9.8 * age);
    }
    // Rebound only after a parcel of water actually hits the trough or soil.
    for (const [k, drop] of spray.entries()) {
      const life = garden ? 0.155 : 0.245;
      const age = (t + k * 0.137) % life;
      const born = oldest - age, p = release(born, garden);
      const strength = flow(born), u = (t - born - p.flight) / life;
      drop.visible = strength > 0 && u > 0 && u < 1;
      if (!drop.visible) continue;
      const angle = k * 2.4 + 3 * born, d = (0.055 + 0.014 * (k % 6)) * u;
      const r = (0.003 + 0.002 * (k % 3)) * strength * (1 - 0.55 * u);
      drop.position.set(Math.cos(angle) * d, ground + 4.9 * life * life * u * (1 - u), p.hit + Math.sin(angle) * d);
      drop.scale.set(r, r * (1 + Math.abs(2 * u - 1)), r);
    }
    for (const [k, ripple] of rings.entries()) {
      const born = SPILL + 0.05 + Math.floor((oldest - SPILL - k * 0.19 - 0.05) / 0.38) * 0.38 + k * 0.19;
      const p = release(born, garden), u = (t - born - p.flight) / 0.38;
      ripple.visible = born > SPILL && born < EMPTY && u >= 0 && u < 1;
      if (!ripple.visible) continue;
      ripple.position.set(0, ground + 0.004 - 0.007 * u * u, p.hit);
      ripple.scale.setScalar(0.024 + u * 0.141);
    }
  }

  return (t: number, clock: number) => {
    level(t, clock);
    stream.visible = t > SPILL && t < EMPTY + 0.8;
    if (stream.visible) pour(t);
  };
}
