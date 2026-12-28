import { Vec3, type Mesh, type Node } from '../../src/engine/api/index.ts';

const mm = (v: number) => (v * 1000).toFixed(2);

// Read the true endpoints of either a fixed pole or a stretched cylinder.
function cord(mesh: Mesh) {
  const p = mesh.geometry.attributes.position;
  let y = 0;
  for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i));
  const start = new Vec3(), end = new Vec3();
  return () => {
    mesh.localToWorld(start.set(0, -y, 0));
    mesh.localToWorld(end.set(0, y, 0));
    return { start, end };
  };
}

/** Test both ropes of each pail. A good handle grip can hide an unconnected
 * rope or a pull line passing through the wood before reaching its ring. */
export function pailCords(beam: Node, pails: Node[]) {
  const find = (name: string) => beam.children.filter(m => m.name === name);
  const pulls = find('pail cord'), eyes = find('haul eye'), runs = find('haul return');
  if (pulls.length !== 2 || eyes.length !== 2 || runs.length !== 8) throw Error('Missing pail tackle');
  let through = Infinity, old = Infinity, gap = 0, stretch = 0, checks = 0, wrap = 0;
  const v = new Vec3(), q = new Vec3(), a = new Vec3(), b = new Vec3();
  const tests = pails.map((water, i) => {
    const bucket = water.parent!, bail = bucket.parent!.parent!, hook = bail.parent!, rope = hook.parent!;
    const pin = bucket.getObjectByName('haul roller')!;
    const ring = bucket.getObjectByName('haul ring')!;
    const band = hook.getObjectByName('bail wrap')!, upper = rope.getObjectByName('hanger ring')!;
    const handle = bail.children.find(n => n.position.y === 0.442)!;
    const hanger = cord(rope.getObjectByName('hanger cord') as Mesh);
    const rear = cord(bucket.getObjectByName('rear cord') as Mesh);
    const pull = cord(pulls[i] as Mesh);
    const returns = runs.slice(i * 4, i * 4 + 4);
    let shortest = Infinity, longest = 0;
    // Clearance from the tapered outside of the staves to the cord surface.
    const clearance = (start: Vec3, end: Vec3) => {
      bucket.worldToLocal(a.copy(start));
      bucket.worldToLocal(b.copy(end));
      let nearest = Infinity;
      for (let k = 0; k <= 48; k++) {
        v.lerpVectors(a, b, k / 48);
        if (v.y < 0 || v.y > 0.276) continue;
        const r = v.y < 0.14 ? 0.128 + 0.017 * v.y / 0.14 : 0.145 + 0.015 * (v.y - 0.14) / 0.13;
        nearest = Math.min(nearest, Math.hypot(v.x, v.z) - r - 0.006);
      }
      return nearest;
    };
    return () => {
      const main = hanger(), low = rear(), high = pull();
      const length = high.start.distanceTo(high.end) + returns.reduce((n, part) => n + part.scale.x, 0);
      shortest = Math.min(shortest, length);
      longest = Math.max(longest, length);
      stretch = Math.max(stretch, longest - shortest);
      through = Math.min(through, clearance(low.start, low.end), clearance(high.start, high.end));
      old = Math.min(old, clearance(high.start, ring.getWorldPosition(q)));
      gap = Math.max(gap, high.start.distanceTo(eyes[i].getWorldPosition(v)), high.end.distanceTo(low.end),
        Math.abs(high.end.distanceTo(pin.getWorldPosition(v)) - 0.014),
        Math.abs(low.start.distanceTo(ring.getWorldPosition(v)) - 0.014));
      wrap = Math.max(wrap, handle.getWorldPosition(v).distanceTo(band.getWorldPosition(q)),
        main.start.distanceTo(band.localToWorld(v.set(0, 0.018, 0))),
        main.end.distanceTo(upper.localToWorld(v.set(0, -0.014, 0))));
      checks++;
    };
  });
  return {
    sample() {
      for (const test of tests) test();
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Pail cords ${checks} samples, wood ${mm(through)} mm (straight ${mm(old)}), `
        + `join ${mm(gap)}, wrap ${mm(wrap)}, stretch ${mm(stretch)} mm`);
      if (!(checks && through > 0.005 && old < -0.02 && gap < 0.001 && wrap < 0.001 && stretch < 0.001)) {
        faults.push('Pail rope crossed wood, parted or stretched');
      }
    },
  };
}
