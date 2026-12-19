// The tape round the chair field (data/houses/chairs.ts' `TAPE`): a band of yellow police tape on posts, see-through,
// saying TELEPORT TO VILLAGE over and over on both faces. It holds nothing back: walked past, a countdown takes him
// back to the village (game/chairFieldEdge.ts). Its words are painted once on a canvas and repeated along each side.
import {
  CanvasTexture, LitMaterial, Mesh, Node, RepeatWrapping, SRGBColorSpace, UnlitMaterial,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../core/textures';
import { TAPE } from '../data/houses/chairs';

/** the words, once round the canvas */
const WORDS = 'TELEPORT TO VILLAGE';
/** the canvas a stretch of tape is painted on (px), and how long that stretch is (m) */
const PAINTED = { width: 1024, height: 96, metres: 3 };
/** how much of what's behind the tape's yellow lets through (its words and edges are solid black) */
const YELLOW_ALPHA = 0.5;
/** the posts: how far apart at most (m), how thick, how much taller than the band, and how far outside it (m) */
const POSTS = { apart: 4, thick: 0.08, over: 0.15, clear: 0.01 };

/** One stretch of tape painted: see-through yellow, and solid black edges and words between two black marks. */
function painted(): CanvasTexture {
  const canvas = canvasOf(PAINTED.width, PAINTED.height);
  const ctx = ctx2d(canvas);
  const { width, height } = canvas;
  ctx.fillStyle = `rgba(242, 200, 20, ${YELLOW_ALPHA})`;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#111111';
  const edge = Math.round(height * 0.09);
  ctx.fillRect(0, 0, width, edge);
  ctx.fillRect(0, height - edge, width, edge);
  ctx.font = `900 ${Math.round(height * 0.56)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORDS, width / 2, height / 2 + 2);
  // (a mark between each saying and the next, at the stretch's two ends)
  for (const x of [0, width]) {
    ctx.beginPath();
    ctx.moveTo(x - height * 0.22, height / 2);
    ctx.lineTo(x, height * 0.28);
    ctx.lineTo(x + height * 0.22, height / 2);
    ctx.lineTo(x, height * 0.72);
    ctx.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  return map;
}

/** The tape and its posts built into `group`, round the middle `TAPE.at` out. */
export function buildTape(group: Node): void {
  const side = TAPE.at * 2;
  const map = painted();
  map.repeat.set(side / PAINTED.metres, 1);
  const band = new UnlitMaterial({ map, transparent: true, depthWrite: false });
  const post = new LitMaterial({ color: 0x2b2b2b, roughness: 0.6 });
  const postHigh = TAPE.high + TAPE.band / 2 + POSTS.over;
  const gaps = Math.ceil(side / POSTS.apart);
  // (each side along x, then turned a quarter round for the next: a post at every corner and between)
  for (let turn = 0; turn < 4; turn++) {
    const along = new Node();
    along.name = 'chair field tape';
    along.rotation.y = turn * Math.PI / 2;
    group.add(along);
    // (a face each way, back to back, so the words read left to right from inside and out)
    for (const facing of [0, Math.PI]) {
      const tape = new Mesh(shapes.plane(side, TAPE.band, Math.ceil(side / PAINTED.metres)), band);
      tape.name = 'chair field tape';
      tape.position.set(0, TAPE.high, -TAPE.at);
      tape.rotation.y = facing;
      along.add(tape);
    }
    for (let gap = 0; gap < gaps; gap++) {
      const stake = new Mesh(shapes.box(POSTS.thick, postHigh, POSTS.thick), post);
      stake.name = 'chair field tape post';
      // (just outside the band, never through it: through it, a sliver of band showed over the post)
      stake.position.set(-TAPE.at + gap * side / gaps, postHigh / 2, -TAPE.at - POSTS.thick / 2 - POSTS.clear);
      along.add(stake);
    }
  }
}
