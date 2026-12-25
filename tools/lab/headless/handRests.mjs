// What Brother Hollis's hands bear on as he sits down and gets up (`lab scholarday`): his palms on his thighs, over his
// coat as it's drawn, or on his chair's seat. Both hung beside him while he was off his chair with nothing under him,
// which was seen in pictures alone.
import { firstMet } from '../page/coatCover.ts';

/** his palm's middle from his wrist, and how far its skin is off it the way it faces (his hand's frame, m) */
const PALM = { down: 0.085, skin: 0.024 };
/** how far over a palm the coat is still looked for under it (m: a hand pressed into the cloth reads under 0) */
const ABOVE = 0.06;
/** his chair's seat: half its width and depth round its middle, and its top's height (its frame, m) */
const SEAT = { x: 0.3, z: 0.27, middle: -0.04, top: 0.455 };
/** how near what's under it a palm bears on it (m) */
const BEARS = 0.02;
/** how far down he is while his weight wants a hand under it (`act.sit`: nearer up he stands on his feet, and at 1 he's
 *  on his chair) */
const LOW = 0.35;
/** the longest neither hand may bear him then (s), and the deepest a palm may press into his coat or the seat (m) */
const MOST = { hung: 0.1, sunk: 0.015 };

/** His hands through a round, a frame after another. */
export class HandRests {
  constructor(scholar, rounds) {
    Object.assign(this, { scholar, rounds });
    const named = (name) => scholar.root.getObjectByName(`scholar ${name}`);
    this.hands = [named('handL'), named('handR')];
    this.cloth = named('skirt');
    this.start();
  }

  /** Read afresh from here. */
  start() {
    this.hanging = 0;
    this.worst = { hung: { value: 0, at: '' }, sunk: { value: 0, at: '' } };
  }

  /** The frame just stepped, `dt` long (s). */
  read(dt) {
    const { act } = this.scholar;
    if (act.sit >= 1 || act.sit < LOW) {
      this.hanging = 0;
      return;
    }
    this.scholar.root.updateMatrixWorld(true);
    const gaps = this.hands.map((hand) => this.gapUnder(hand));
    const nearest = Math.min(...gaps);
    this.hanging = nearest > BEARS ? this.hanging + dt : 0;
    this.keep('hung', this.hanging);
    this.keep('sunk', Math.max(0, ...gaps.map((gap) => -gap)));
  }

  keep(kind, value) {
    if (value <= this.worst[kind].value) return;
    this.worst[kind] = { value, at: `${this.rounds.doing} (sit ${this.scholar.act.sit.toFixed(2)})` };
  }

  /** How far the palm of `hand` is off his coat or his chair's seat, the way it faces (m). */
  gapUnder(hand) {
    const vector = (x, y, z) => hand.position.clone().set(x, y, z);
    const from = hand.localToWorld(vector(0, -PALM.down, ABOVE));
    const way = hand.localToWorld(vector(0, -PALM.down, ABOVE - 1)).sub(from);
    return Math.min(this.toCoat(from, way), this.toSeat(from, way)) - ABOVE - PALM.skin;
  }

  toCoat(from, way) {
    const at = this.cloth.worldToLocal(from.clone());
    const toward = this.cloth.worldToLocal(from.clone().add(way)).sub(at);
    return firstMet(this.trianglesOf(this.cloth), at, toward);
  }

  toSeat(from, way) {
    const { chair } = this.scholar.act;
    if (!chair) return Infinity;
    const at = chair.worldToLocal(from.clone());
    const toward = chair.worldToLocal(from.clone().add(way)).sub(at);
    const far = (SEAT.top - at.y) / toward.y;
    const met = at.addScaledVector(toward, far);
    const onIt = Math.abs(met.x) < SEAT.x && Math.abs(met.z - SEAT.middle) < SEAT.z;
    return far > 0 && onIt ? far : Infinity;
  }

  /** The triangles of `mesh` as drawn now (its frame). */
  trianglesOf(mesh) {
    const points = mesh.geometry.attributes.position.array;
    const index = mesh.geometry.index.array;
    const corner = (i) => mesh.position.clone().fromArray(points, index[i] * 3);
    return Array.from({ length: index.length / 3 }, (_, i) => {
      const [a, b, c] = [0, 1, 2].map((k) => corner(i * 3 + k));
      return { corner: a, one: b.sub(a), other: c.sub(a) };
    });
  }

  /** The round in a line. */
  line() {
    const { hung, sunk } = this.worst;
    return `  neither hand bearing him for ${hung.value.toFixed(2)} s at most,`
      + ` a palm ${cm(sunk.value)} cm into what it bears on`;
  }

  /** What's wrong with them in the round `name`. */
  problems(name) {
    const { hung, sunk } = this.worst;
    const wrong = [];
    if (hung.value > MOST.hung) {
      wrong.push(`${name}: neither hand on his thigh or his seat for ${hung.value.toFixed(2)} s, ${hung.at}`
        + ` (at most ${MOST.hung})`);
    }
    if (sunk.value > MOST.sunk) {
      wrong.push(`${name}: a palm ${cm(sunk.value)} cm into his thigh or his seat, ${sunk.at}`
        + ` (at most ${cm(MOST.sunk)})`);
    }
    return wrong;
  }
}

const cm = (metres) => (metres * 100).toFixed(1);
