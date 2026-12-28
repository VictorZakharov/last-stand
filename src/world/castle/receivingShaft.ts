// The open well under the scales. A slotted sill separates the travelling
// deck from the three-sided guard. The trolley leaves under the east lintel.
import { Attribute, type Mesh, type Node, Vec3 } from '../../engine/api/index.ts';
import { torus } from '../../engine/api/shapes/index.ts';
import { mergeRoom } from '../rooms';
import { board, fine, framed, stud } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { BAY, PIT } from './unload';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const sides = [-1, 1];
const foot = BAY.floor - PIT.drop;
const head = 2.41, spindle = -0.44, pitch = 0.137;

// A few courses picked out in the light at the lip. Fade the stone as the
// opening overhead narrows. Daylight in the ward otherwise reaches the sump.
function lining(side: Node, m: CastleMats) {
  const gap = 0.004, top = -0.046;
  const course = (top - foot) / 8;
  for (let face = 0; face < 4; face++) {
    const end = framed(side, 0, 0, 0.04, face * Math.PI / 2);
    const width = face % 2 ? 1.02 : 1;
    const count = face === 3 ? 6 : 8;
    const depth = face % 2 ? 0.5 : 0.508;
    board(end, width + 0.02, count * course, 0.008, 0, top - count * course, -depth - 0.025, m.dark);
    if (count === 8) board(end, width + 0.07, 0.32, 0.055, 0, foot - 0.31, -depth - 0.028, m.dark);
    for (let k = 0; k < count; k++) {
      const n = k % 2 ? 3 : 2;
      for (let j = 0; j < n; j++) {
        const w = width / n;
        const block = fine(board(end, w - gap, course - gap, 0.026, (j + 0.5) * w - width / 2,
          top - (k + 1) * course, -depth - 0.013, m.recess, { ease: 0.006 }));
        const p = block.geometry.attributes.position;
        const light = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          const y = p.getY(i) + block.position.y;
          const shade = (0.066 + 0.59 * Math.exp(y * 1.56)) * (0.95 + 0.05 * Math.sin(j * 38 + k * 6.7));
          light.fill(shade, i * 3, i * 3 + 3);
        }
        block.geometry.setAttribute('color', new Attribute(light, 3));
      }
    }
  }
  board(side, 2.7, 0.08, 1.06, 0.81, foot - 0.34, 0.04, m.dark);
  board(side, 1.62, 0.06, 1.04, 1.31, foot + course * 2, 0.04, m.dark);
  board(side, 0.07, 0.85, 1.04, 2.145, foot - 0.29, 0.04, m.dark);
  for (const s of sides) {
    board(side, 1.62, 0.84, 0.05, 1.31, foot - 0.29, 0.04 + s * 0.537, m.dark);
    board(side, 1.62, 0.062, 0.08, 1.31, foot - 0.117, 0.141 + s * 0.294, m.iron);
    board(side, 0.124, 0.106, 0.22, s * 0.331, foot - 0.26, 0.04, m.beams);
  }
}

/** The outer paving overlaps the cut in the earth. The two rims leave
 * a separate slot outside the shaft for each sliding wing. */
export function receivingShaft(side: Node, m: CastleMats) {
  lining(side, m);
  for (const s of sides) {
    const width = 1 - PIT.side;
    board(side, width, 0.16, 2, s * (1 - width / 2), -0.155, 0, m.cast);
    for (let k = 0; k < 4; k++) {
      board(side, width, 0.083, 0.497, s * (1 - width / 2), -0.077, (k - 1.5) / 2, m.rubble, { ease: 0.009 });
      fine(drum(side, 0.012, 0.012, 0.009, s * 0.643, 0.024, (k - 1.5) * 0.345, m.copper, 8));
    }
    board(side, 0.069, 0.028, 1.245, s * 0.639, -0.003, 0, m.iron);
    board(side, 0.03, 0.065, 1.006, s * 0.514, -0.049, 0.04, m.iron);
    board(side, 0.016, 1.53, 1.26, s * 0.606, -1.55, -0.02, m.dark);
    // Vertical guide shoes take the tipping moment of an off-centre cask.
    board(side, 0.052, 4.495, 0.029, s * 0.34, foot - 0.07, -0.455, m.iron);
    for (const y of [0.18, 1.23, 2.04]) {
      board(side, 0.086, 0.039, 0.018, s * 0.34, y, -0.468, m.copper);
    }
    const end = s < 0 ? PIT.back : PIT.front;
    board(side, 1.22, 0.16, 1 - end, 0, -0.155, s * (1 + end) / 2, m.cast);
    for (const x of [-0.304, 0.304]) {
      board(side, 0.606, 0.085, 1 - end, x, -0.078, s * (1 + end) / 2, m.rubble, { ease: 0.009 });
    }
    board(side, 1.2, 0.029, 0.068, 0, -0.003, s * (end + 0.029), m.iron);
    board(side, 1.22, 1.55, 0.018, 0, -1.55, s * (end - 0.009), m.dark);
    board(side, 1.22, 0.075, end - 0.51 - s * 0.04, 0, -1.56, s * (end + 0.51) / 2 + 0.02, m.dark);
    board(side, 0.11, 0.075, 1.02, s * 0.555, -1.56, 0.04, m.dark);
  }
  // The barrel's two rolling hoops overhang the pallet at the front.
  board(side, 1.046, 0.064, 0.004, 0, -0.049, 0.545, m.iron);
  board(side, 1, 0.065, 0.049, 0, -0.049, -0.487, m.iron);
}

/** The rear crosshead stays on the ropes. Only the front pallet travels
 * sideways, on the rollers at the bottom of the shaft. */
export function cradle(platform: Node, m: CastleMats) {
  const sled = framed(platform, 0, 0, 0);
  sled.name = 'scale trolley';
  const frame = framed(platform, 0, 0, 0);
  board(frame, 0.96, 0.055, 0.18, 0, -0.062, -0.341, m.beams);
  for (const s of sides) {
    board(frame, 0.075, 0.051, 0.932, s * 0.331, -0.154, 0.037, m.beams);
    board(frame, 0.075, 0.041, 0.13, s * 0.331, -0.103, -0.32, m.iron);
    board(frame, 0.082, 0.316, 0.04, s * 0.34, -0.122, -0.418, m.iron);
    for (const y of [-0.092, 0.137]) stud(frame, s * 0.34, y, -0.398, 0.012, m.copper);
    board(frame, 0.96, 0.03, 0.047, 0, -0.133, 0.141 + s * 0.294, m.iron);
    board(frame, 0.069, 0.065, 0.194, s * 0.433, -0.065, -0.341, m.iron);
    for (const y of [0.006, 0.018, 0.03]) {
      fine(add(frame, torus(0.02, 0.006, 6, 12).rotateX(Math.PI / 2), m.copper, s * 0.433, y, spindle + pitch));
    }
    for (const y of [-0.043, -0.01]) {
      fine(pole(sled, V(s * 0.454, y, 0.52), V(s * 0.454, y, 0.533), 0.005, m.copper));
    }
  }
  for (let k = 0; k < 8; k++) {
    board(sled, 0.119, 0.055, 0.768, (k - 3.5) * 0.12, -0.055, 0.146, m.planks, { ease: 0.002 });
  }
  for (let k = -2; k <= 2; k++) {
    pole(frame, V(k * 0.196, -0.079, -0.214), V(k * 0.196, -0.079, 0.503), 0.024, m.timber, 12);
  }
  mergeRoom(frame);
  mergeRoom(sled);
  return sled;
}

/** Both pairs of rope falls meet the top half of a grooved wheel. The
 * counterweights travel in narrow wells behind the rear panel. */
export function tackle(base: Node, side: Node, m: CastleMats) {
  const winch = framed(base, 0, head, spindle);
  winch.name = 'hoist wheel shaft';
  pole(winch, V(-0.655, 0, 0), V(0.655, 0, 0), 0.043, m.iron, 12);
  pole(winch, V(-0.352, 0, 0), V(0.352, 0, 0), 0.073, m.beams, 10);
  for (const x of [-0.327, -0.072, 0.072, 0.327]) {
    pole(winch, V(x - 0.019, 0, 0), V(x + 0.019, 0, 0), 0.079, m.iron, 16);
    for (let k = 0; k < 4; k++) {
      const y = Math.sin(k * Math.PI / 2), z = Math.cos(k * Math.PI / 2);
      fine(pole(winch, V(x, 0.076 * y, 0.076 * z), V(x, 0.086 * y, 0.086 * z), 0.01, m.copper));
    }
  }
  const weights = framed(base, 0, 0, 0);
  weights.name = 'hoist counterweights';
  const ropes: Mesh[] = [], returns: Mesh[] = [];
  for (const s of sides) {
    const x = 0.433 * s, z = spindle - pitch;
    const fall = drum(base, 0.014, 0.014, 1, x, 0, spindle + pitch, m.sack, 10);
    const tail = drum(base, 0.014, 0.014, 1, x, 0, z, m.sack, 10);
    ropes.push(fall);
    returns.push(tail);
    fine(add(side, torus(pitch, 0.014, 10, 20, Math.PI).rotateY(Math.PI / 2), m.sack, x, head, spindle));
    pole(winch, V(x - 0.035, 0, 0), V(x + 0.035, 0, 0), pitch - 0.014, m.timber, 28);
    for (const sign of sides) {
      const cheek = x + sign * 0.026;
      pole(winch, V(cheek - 0.008, 0, 0), V(cheek + 0.008, 0, 0), 0.153, m.iron, 24);
      for (let i = 0; i < 6; i++) {
        const y = 0.115 * Math.sin(i * Math.PI / 3), near = 0.115 * Math.cos(i * Math.PI / 3);
        fine(pole(winch, V(cheek, y, near), V(cheek + sign * 0.013, y, near), 0.012, m.copper));
      }
    }
    pole(side, V(s * 0.493, head, spindle), V(s * 0.615, head, spindle), 0.087, m.copper, 12);
    pole(winch, V(s * 0.622, 0, 0), V(s * 0.655, 0, 0), 0.061, m.timber, 8);
    board(winch, 0.009, 0.019, 0.108, s * 0.658, -0.0095, 0, m.copper);
    pole(side, V(x, -1.36, -0.649), V(x, 2.62, -0.649), 0.014, m.iron);
    board(weights, 0.09, 0.42, 0.089, x, -0.42, z, m.cast);
    for (const y of [-0.4, -0.061]) {
      board(weights, 0.098, 0.033, 0.15, x, y, z - 0.025, m.iron);
      stud(weights, x + s * 0.031, y + 0.016, z - 0.1, 0.009, m.copper).rotation.y = Math.PI;
    }
  }
  mergeRoom(winch);
  mergeRoom(weights);
  return { winch, weights, ropes, returns, wind(y: number) {
    const travel = BAY.floor - y;
    winch.rotation.x = travel / pitch;
    weights.position.y = -0.76 + travel;
    for (const rope of ropes) {
      rope.scale.y = head - y;
      rope.position.y = head - rope.scale.y / 2;
    }
    for (const rope of returns) {
      rope.scale.y = head - weights.position.y;
      rope.position.y = head - rope.scale.y / 2;
    }
  } };
}
