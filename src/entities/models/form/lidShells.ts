// Lids for an eye in a net too coarse to hold them (a giant's): each a shell of its own over the ball, from its rolled
// edge back into the face, with a dark line along its edge. Between the two there's only the eye's opening, so the ball
// shows through nothing else, from the side either.
import { Attribute, Euler, Geometry, Vec3 } from '../../../engine/api/index.ts';
import { taperTube } from '../shapes';
import type { Tone } from './bodyForm';
import { tinted } from './pieces';
import type { EyeSeat } from './sockets';

export interface LidShell {
  /** the height of its edge on the ball at a turn round it (rad: the turn is 0 ahead, more to its outer side) */
  edge: (round: number) => number;
  /** 1 the upper lid, -1 the lower */
  over: 1 | -1;
  tone: Tone;
  /** its thickness (m) */
  thick: number;
  /** the line along its edge: its half-width (m), its tone and how far round it goes to either side (rad) */
  line: { r: number; tone: Tone; reach: number };
}

const COLS = 20;
/** how far round the ball it goes to either side (rad) */
const ROUND = 1.5;
/** its rows from the ball out over its edge and back into the face: how far past the edge (rad), how far
 *  off the ball (a
 *  share of its thickness), and its shade */
const ROWS: [past: number, off: number, shade: number][] = [
  [0, 0, 0.35], [0.015, 0.75, 0.7], [0.1, 1.15, 1.1], [0.3, 1.2, 1],
  [0.42, 0.95, 0.72], [0.55, 1.15, 1], [0.95, 0.8, 0.95], [1.4, -0.3, 0.7],
];

/** The lid as one geometry and the line along its edge as another, in its joint's space. */
export function lidShell({ at, r, turn = [0, 0, 0] }: EyeSeat,
  { edge, over, tone, thick, line }: LidShell): Geometry[] {
  const [set, away] = [new Euler(...turn), new Vec3(...at)];
  const on = (round: number, up: number, out: number): Vec3 => (
    new Vec3(Math.sin(round) * Math.cos(up), Math.sin(up), Math.cos(round) * Math.cos(up))
      .multiplyScalar(out).applyEuler(set).add(away)
  );
  const [positions, colours, index]: number[][] = [[], [], []];
  for (let col = 0; col <= COLS; col++) {
    const round = (col / COLS * 2 - 1) * ROUND;
    ROWS.forEach(([past, off, shade], row) => {
      const up = Math.max(-1.5, Math.min(1.5, edge(round) + over * past));
      positions.push(...on(round, up, r + thick * off).toArray());
      colours.push(...tone.map((share) => share * shade));
      if (col === COLS || row === ROWS.length - 1) return;
      const i = col * ROWS.length + row;
      const next = i + ROWS.length;
      index.push(...(over > 0 ? [i, next, i + 1, next, next + 1, i + 1] : [i, i + 1, next, next, i + 1, next + 1]));
    });
  }
  const shell = new Geometry();
  shell.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  shell.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  shell.setAttribute('uv', new Attribute(new Float32Array(positions.length / 3 * 2), 2));
  shell.setIndex(index);
  shell.computeVertexNormals();
  const along = Array.from({ length: 11 }, (_, k) => {
    const round = (k / 5 - 1) * line.reach;
    return on(round, edge(round), r + thick * 0.45);
  });
  const lash = tinted(taperTube(along, (t) => line.r * (0.4 + 0.6 * Math.sin(Math.PI * (0.08 + 0.84 * t))),
    16, 5), line.tone);
  return [shell, lash];
}
