// How far Brother Hollis's boots stand out through his coat as it's drawn (`lab scholarday`): from the leg's bone to
// each point of its boot, any triangle of the coat met on the way has that point outside it. Read against the ring of
// the coat round each point instead, his boot stood out of a slanting ring's front for a quarter of a second and read
// 0.1 cm.

/** the coat's cloth: its rings, waist to hem, and the points round each (`coatTails` in scholar.ts) */
const RINGS = 31;
const AROUND = 41;
/** how far round a boot's points a triangle of the coat is still met (m) */
const NEAR = 0.01;

/** His boots against his coat. */
export class CoatCover {
  constructor(scholar) {
    this.root = scholar.root;
    this.hips = scholar.root.getObjectByName('scholar hips');
    this.cloth = scholar.root.getObjectByName('scholar skirt');
    if (this.cloth?.geometry.attributes.position.count !== RINGS * AROUND) {
      throw new Error(`his coat isn't ${RINGS} rings of ${AROUND} points: coatCover.mjs reads it so`);
    }
    this.boots = ['L', 'R'].map((side) => {
      const knee = scholar.root.getObjectByName(`scholar knee${side}`);
      return { knee, ankle: scholar.root.getObjectByName(`scholar ankle${side}`), points: this.shaftOf(knee) };
    });
  }

  /** The points of the boot on `knee`: the shaft and its turned top, with the mesh each is on. */
  shaftOf(knee) {
    const points = [];
    knee.traverse((part) => {
      if (part.name !== 'scholar boot' && part.name !== 'scholar turned boot top') return;
      const at = part.geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        points.push({ part, at: knee.position.clone().set(at.getX(i), at.getY(i), at.getZ(i)) });
      }
    });
    if (!points.length) throw new Error(`no boot is on ${knee.name}`);
    return points;
  }

  /** The frame just stepped: how far each boot stands out of the coat (m; 0 within it or under its hem). */
  out() {
    this.root.updateMatrixWorld(true);
    return this.boots.map((boot) => this.outOfCoat(boot));
  }

  /** How far `boot` stands out of the coat (m). */
  outOfCoat({ knee, ankle, points }) {
    const { hips } = this;
    const inHips = (object) => hips.worldToLocal(object.getWorldPosition(hips.position.clone()));
    const top = inHips(knee);
    const down = inHips(ankle).sub(top);
    const long = down.lengthSq();
    const placed = points.map(({ part, at }) => hips.worldToLocal(part.localToWorld(at.clone())));
    const triangles = this.trianglesNear(placed);
    let farthest = 0;
    for (const point of placed) {
      const share = Math.min(1, Math.max(0, point.clone().sub(top).dot(down) / long));
      const bone = top.clone().addScaledVector(down, share);
      const way = point.clone().sub(bone);
      const met = firstMet(triangles, bone, way);
      if (met < 1) farthest = Math.max(farthest, (1 - met) * way.length());
    }
    return farthest;
  }

  /** The coat's triangles as drawn that come near `points` (the hips' frame): each its corner and its two edges. */
  trianglesNear(points) {
    const low = points[0].clone();
    const high = points[0].clone();
    for (const point of points) {
      low.min(point);
      high.max(point);
    }
    low.addScalar(-NEAR);
    high.addScalar(NEAR);
    const cloth = this.cloth.geometry.attributes.position.array;
    const index = this.cloth.geometry.index.array;
    const near = [];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const least = (axis) => Math.min(...corners.map((from) => cloth[from + axis]));
      const most = (axis) => Math.max(...corners.map((from) => cloth[from + axis]));
      if (least(0) > high.x || least(1) > high.y || least(2) > high.z) continue;
      if (most(0) < low.x || most(1) < low.y || most(2) < low.z) continue;
      const [a, b, c] = corners.map((from) => low.clone().fromArray(cloth, from));
      near.push({ corner: a, one: b.sub(a), other: c.sub(a) });
    }
    return near;
  }
}

/** How far along `way` from `from` the first of `triangles` is met (a share of it; Infinity: none). */
export function firstMet(triangles, from, way) {
  let first = Infinity;
  for (const { corner, one, other } of triangles) {
    const across = way.clone().cross(other);
    const facing = one.dot(across);
    if (Math.abs(facing) < 1e-12) continue;
    const to = from.clone().sub(corner);
    const u = to.dot(across) / facing;
    if (u < 0 || u > 1) continue;
    const over = to.cross(one);
    const v = way.dot(over) / facing;
    if (v < 0 || u + v > 1) continue;
    const share = other.dot(over) / facing;
    if (share > 0 && share < first) first = share;
  }
  return first;
}
