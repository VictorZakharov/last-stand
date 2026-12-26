// How Brother Hollis's coat hangs as he walks, sits and rises (`lab scholarday`): how fast its hem goes, and how far
// the cord round the hem lies off it, and how far it stands out round his hips past his waist. All were seen in pictures
// alone: a skirt snapping narrower between two frames, a corner of it kicked out as his foot stepped in, a cord hung as
// a loop beside the cut in its front, a skirt round his hips as a balloon under a narrow jacket.

/** the coat's cloth: its last ring, the hem, and the points round each ring (`coatTails` in scholar.ts) */
const HEM = 30;
const AROUND = 41;
/** the ring over his hips' joints, 11 cm under his waist's */
const HIPS = 4;
/** the places along the hem's cord, and the points round it at each */
const CORD = { places: 121, round: 7 };

/** His coat as it's drawn, a frame after another. */
export class CoatHang {
  constructor(scholar) {
    this.scholar = scholar;
    const named = (name) => scholar.root.getObjectByName(`scholar ${name}`);
    this.cloth = named('skirt');
    this.cord = named('trim hem');
    this.start();
  }

  /** Read afresh from here. */
  start() {
    this.was = null;
  }

  /** The frame just stepped, `dt` long (s): the hem's speed past him (m/s), how far its cord lies off it and how far
   *  the coat stands out aside round his hips past his waist, on his feet (m). */
  read(dt) {
    this.scholar.root.updateMatrixWorld(true);
    const hem = Array.from({ length: AROUND }, (_, i) => this.hemAt(i));
    const speeds = this.was ? hem.map((point, i) => point.distanceTo(this.was[i]) / dt) : [0];
    this.was = hem;
    const speed = Math.max(...speeds);
    const flare = this.scholar.act.sit > 0 ? 0 : this.halfWidth(HIPS) - this.halfWidth(0);
    return { speed, off: this.cordOff(), flare, at: sideOf(speeds.indexOf(speed)) };
  }

  /** Half the coat's width at its ring `ring` (his hips' frame, m). */
  halfWidth(ring) {
    const at = this.cloth.geometry.attributes.position;
    const aside = Array.from({ length: AROUND }, (_, i) => at.getX(ring * AROUND + i));
    return (Math.max(...aside) - Math.min(...aside)) / 2;
  }

  /** The point `i` of the hem in his root's frame. */
  hemAt(i) {
    const at = this.cloth.geometry.attributes.position;
    const point = this.cloth.position.clone().fromBufferAttribute(at, HEM * AROUND + i);
    return this.scholar.root.worldToLocal(this.cloth.localToWorld(point));
  }

  /** The farthest the middle of the hem's cord lies from the hem (m). */
  cordOff() {
    const cloth = this.cloth.geometry.attributes.position;
    const vector = () => this.cloth.position.clone();
    const edge = Array.from({ length: AROUND }, (_, i) => vector().fromBufferAttribute(cloth, HEM * AROUND + i));
    const cord = this.cord.geometry.attributes.position;
    let farthest = 0;
    for (let place = 0; place < CORD.places; place++) {
      const middle = vector().set(0, 0, 0);
      for (let k = 0; k < CORD.round - 1; k++) {
        middle.add(vector().fromBufferAttribute(cord, place * CORD.round + k));
      }
      middle.divideScalar(CORD.round - 1);
      farthest = Math.max(farthest, Math.min(...edge.slice(1).map((to, i) => fromLine(middle, edge[i], to))));
    }
    return farthest;
  }
}

/** Which side of him the point `i` of the hem is on (its first is on his left, going round by his front). */
function sideOf(i) {
  const sides = ['left', 'front left', 'front', 'front right', 'right', 'back right', 'back', 'back left'];
  return sides[Math.round((i / (AROUND - 1)) * sides.length) % sides.length];
}

/** How far `point` is from the line between `from` and `to`. */
function fromLine(point, from, to) {
  const way = to.clone().sub(from);
  const along = point.clone().sub(from).dot(way) / way.lengthSq();
  return point.distanceTo(from.clone().addScaledVector(way, Math.min(1, Math.max(0, along))));
}
