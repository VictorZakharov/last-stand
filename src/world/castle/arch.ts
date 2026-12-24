// The Wayfarer's Arch (data/castle.ts): the way between the village's green and Highwarden till the pass road is dug
// out, one at each end. A tinker's work, and it looks it: a ring of blue glass blocks held in a timber frame on two
// skids, propped from behind and lashed, a board nailed to it, a swirl of light across it. Built in the village's own
// bundle (world/places/castle.ts), so it brings nothing of the castle's.
import {
  CanvasTexture, Color, LitMaterial, Material, Mesh, Node, SRGBColorSpace, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { canvasOf, ctx2d } from '../../core/textures';
import { seeThrough, seeThroughFade } from '../../core/seeThrough';
import { particles } from '../../fx/particles';
import { rand, TAU } from '../../util';
import { membraneMaterial, spillMaterial } from '../portalNodes';
import { boxWithUV, GATE_W, type Updater } from '../propKit';

/** the opening: its half width, where its round top springs from, and how thick its blocks are (m) */
const OPENING = { half: 0.92, spring: 1.72 };
const BLOCK = { high: 0.24, deep: 0.3, sides: 3, round: 9 };
/** the frame's posts: how far out from the middle, how thick, how high (m) */
const POST = { x: 1.42, thick: 0.17, high: 2.95 };
/** the membrane as the portal's shader draws it (props.ts' `portalMembrane`): a plane this high */
const PLANE_HIGH = 4.4;
/** the swirl's colours: the blue glass's */
const GLOW = { a: [0.02, 0.05, 0.16], b: [0.2, 0.55, 1.5], core: [1.1, 1.5, 2.1] } as const;
/** a mote every so often (s), drawn in from the ring */
const MOTE_EVERY = 0.16;

/** what the arch is made of besides its own glass and board */
export interface ArchMats { timber: Material; iron: Material }

/** A nailed board with `lines` painted on it, roughly. */
function boardMaterial(lines: readonly string[]): LitMaterial {
  const canvas = canvasOf(512, 192);
  const ctx = ctx2d(canvas);
  ctx.fillStyle = '#8d6a45';
  ctx.fillRect(0, 0, 512, 192);
  for (let k = 0; k < 60; k++) {
    ctx.fillStyle = `rgba(${50 + (k * 37) % 40}, 30, 15, 0.12)`;
    ctx.fillRect(0, (k * 53) % 192, 512, 1 + (k % 3));
  }
  ctx.fillStyle = '#24160c';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, k) => {
    ctx.font = `${k ? 'italic 40px' : '600 64px'} Georgia, serif`;
    ctx.fillText(line, 256, k ? 140 : 66, 470);
  });
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return seeThrough(new LitMaterial({ map, roughness: 0.85 }), 'prop');
}

/** The ring's glass blocks, up both sides and round the top, each a little askew. */
function blocks(glass: Material): Mesh[] {
  const { half, spring } = OPENING;
  const mid = half + BLOCK.high / 2;
  const made: Mesh[] = [];
  const lay = (x: number, y: number, turn: number, long: number): void => {
    const block = new Mesh(shapes.roundedBox(BLOCK.high, long, BLOCK.deep, 2, 0.035), glass);
    const k = made.length;
    block.position.set(x, y, ((k * 7) % 5 - 2) * 0.006);
    block.rotation.set(0, ((k * 5) % 7 - 3) * 0.012, turn);
    block.castShadow = true;
    made.push(block);
  };
  const long = spring / BLOCK.sides;
  for (const side of [-1, 1]) {
    for (let k = 0; k < BLOCK.sides; k++) lay(side * mid, long * (k + 0.5), 0, long - 0.02);
  }
  for (let k = 0; k < BLOCK.round; k++) {
    const angle = Math.PI * (k + 0.5) / BLOCK.round;
    lay(Math.cos(angle) * mid, spring + Math.sin(angle) * mid, angle, Math.PI * mid / BLOCK.round - 0.015);
  }
  return made;
}

/** The arch built under `parent`, its middle at the floor and its front to +z, `lines` on its board; its swirl and its
 *  motes moved by `updaters`. Its place among what's walked round is its builder's to keep. */
export function buildArch(parent: Node, { timber, iron }: ArchMats, lines: readonly string[],
  updaters: Updater[]): Node {
  const arch = new Node();
  arch.name = "wayfarer's arch";
  parent.add(arch);
  const beam = (w: number, h: number, d: number, x: number, y: number, z: number, turn = new Vec3()): Mesh => {
    const mesh = new Mesh(boxWithUV(w, h, d, 0.6, true), timber);
    mesh.position.set(x, y, z);
    mesh.rotation.set(turn.x, turn.y, turn.z);
    mesh.castShadow = mesh.receiveShadow = true;
    arch.add(mesh);
    return mesh;
  };
  const { x, thick, high } = POST;
  for (const side of [-1, 1]) {
    beam(thick, high, thick, side * x, high / 2, 0, new Vec3(0, 0, side * -0.012));
    // (the skid it was dragged up on, and the prop raked back to it)
    beam(0.2, 0.16, 1.9, side * x, 0.08, -0.15);
    beam(0.1, 1.9, 0.1, side * x, 0.92, -0.5, new Vec3(0.5, 0, 0));
    const lashing = new Mesh(shapes.torus(thick * 0.66, 0.022, 6, 16).rotateX(Math.PI / 2), iron);
    lashing.position.set(side * x, high - 0.42, 0);
    arch.add(lashing);
  }
  beam(x * 2 + 0.7, 0.18, 0.2, 0, high - 0.14, 0, new Vec3(0, 0, 0.014));
  const glass = seeThrough(new LitMaterial({
    color: 0x4f86c8, emissive: new Color(0x1b4f9a), emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.1,
  }), 'prop');
  arch.add(...blocks(glass));
  const board = new Mesh(shapes.box(1.25, 0.46, 0.04), boardMaterial(lines));
  board.position.set(0.05, high + 0.16, 0.12);
  board.rotation.z = -0.045;
  board.castShadow = true;
  arch.add(board);
  // --- the swirl across it, and its light on the ground before it ---
  const uniforms = {
    uTime: { value: 0 }, uPower: { value: 0.45 }, uArch: { value: 1 },
    uA: { value: new Color(...GLOW.a) }, uB: { value: new Color(...GLOW.b) }, uCore: { value: new Color(...GLOW.core) },
  };
  const top = OPENING.spring + OPENING.half;
  const swirl = new Mesh(shapes.plane(GATE_W, PLANE_HIGH), seeThroughFade(membraneMaterial(uniforms), 'prop'));
  swirl.name = 'arch swirl';
  swirl.scale.set((OPENING.half * 2 + 0.06) / GATE_W, (top + 0.03) / PLANE_HIGH, 1);
  swirl.position.set(0, top / 2, 0);
  arch.add(swirl);
  const spill = new Mesh(shapes.plane(3, 2.4).rotateX(-Math.PI / 2).rotateY(Math.PI), spillMaterial(uniforms));
  spill.position.set(0, 0.04, 1.2);
  arch.add(spill);
  const rim = new Color(...GLOW.b);
  const core = new Color(...GLOW.core).multiplyScalar(0.5);
  const from = new Vec3();
  const to = new Vec3();
  let due = 0;
  updaters.push((dt, t) => {
    uniforms.uTime.value = t;
    due += dt;
    if (due < MOTE_EVERY) return;
    due = Math.min(due - MOTE_EVERY, MOTE_EVERY);
    const angle = Math.random() * TAU;
    from.set(Math.cos(angle) * OPENING.half, top / 2 + Math.sin(angle) * top / 2, 0.06).applyMatrix4(arch.matrixWorld);
    to.set(0, top / 2, 0.06).applyMatrix4(arch.matrixWorld).sub(from);
    particles.glow.spawn({
      x: from.x, y: from.y, z: from.z, vx: to.x, vy: to.y, vz: to.z, life: rand(0.6, 0.9), size: rand(0.03, 0.06),
      color: rim.clone().multiplyScalar(1.4), colorEnd: core, drag: 0.5,
    });
  });
  return arch;
}

/** The arch's posts and its opening as circles bodies are kept off, `arch` placed: nobody walks through it but by using
 *  it. Read off its own frame, as its posts' skids are stepped over. */
export function archObstacles(at: { x: number; z: number; facing: number }): { x: number; z: number; r: number; h: number }[] {
  const across = [Math.cos(at.facing), -Math.sin(at.facing)];
  return [-1.35, -0.45, 0.45, 1.35].map((out) => ({
    x: at.x + across[0] * out, z: at.z + across[1] * out, r: 0.42, h: POST.high,
  }));
}
