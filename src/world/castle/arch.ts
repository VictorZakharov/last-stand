// The Wayfarer's Arch (data/castle.ts): the way between the village's green and Highwarden till the pass road is dug
// out, one at each end. A tinker's work, and it looks it: a ring of blue glass blocks held in a timber frame on two
// skids, propped from behind and lashed, a board nailed to it, a swirl of light across it. Built in the village's own
// bundle (world/places/castle.ts), so it brings nothing of the castle's.
import { seeThrough, seeThroughFade } from '../../core/seeThrough';
import { canvasOf, ctx2d } from '../../core/textures';
import {
  CanvasTexture, Color, LitMaterial, Material, Mesh, Node, SRGBColorSpace, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { particles } from '../../fx/particles';
import { rand, TAU } from '../../util';
import { membraneMaterial, spillMaterial } from '../portalNodes';
import { boxWithUV, type Updater } from '../propKit';

/** the opening: its half width, where its round top springs from, and how thick its blocks are (m) */
const OPENING = { half: 0.92, spring: 1.72 };
const BLOCK = { high: 0.24, deep: 0.3, sides: 3, round: 9 };
/** the frame's posts: how far out from the middle, how thick, how high (m) */
const POST = { x: 1.42, thick: 0.17, high: 2.95 };
/** how the portal's shader draws an arched light over its plane, whose half is one: its sides, its foot and its crown */
const LIT = { half: 0.8, foot: 0.92, crown: 0.88 };
/** how far in among the blocks the light goes, or it stood as a bright door of its own inside the ring (m) */
const TUCKED = 0.12;
/** the swirl's colours: the blue glass's */
const GLOW = { a: [0.02, 0.05, 0.16], b: [0.2, 0.55, 1.5], core: [0.55, 0.9, 1.5] } as const;
/** a mote every so often (s), drawn in from the ring */
const MOTE_EVERY = 0.16;
/** the swirl's strength and the blocks' own shine while it's lit, and how long it takes to light or go out (s) */
const LIGHTS = { power: 0.45, shine: 0.6, takes: 1.1 };
/** the blocks' glass while it's lit, and while it's dark: smoky (left blue it was the brightest thing on the green still,
 *  and read as lit) */
const CLEAR = new Color(1, 1, 1), SMOKY = new Color(0.62, 0.4, 0.22);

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

/** The blocks' glass, a block a tile: deep blue, paler where it's thin at the edges, with the streaks and the bubbles it was
 *  poured with. */
function pouredGlass(): CanvasTexture {
  const canvas = canvasOf(128, 128);
  const ctx = ctx2d(canvas);
  const deep = ctx.createRadialGradient(58, 70, 8, 64, 64, 92);
  deep.addColorStop(0, '#173f7c');
  deep.addColorStop(0.55, '#2a5fa6');
  deep.addColorStop(1, '#86b9ea');
  ctx.fillStyle = deep;
  ctx.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 9; k++) {
    ctx.strokeStyle = k % 3 ? 'rgba(12, 38, 86, 0.35)' : 'rgba(176, 218, 255, 0.4)';
    ctx.lineWidth = 1.5 + (k * 5) % 4;
    ctx.beginPath();
    ctx.moveTo(-8, (k * 37) % 140);
    ctx.bezierCurveTo(30, (k * 61) % 128, 84, (k * 23) % 128, 136, (k * 47) % 140);
    ctx.stroke();
  }
  for (let k = 0; k < 26; k++) {
    ctx.fillStyle = k % 4 ? 'rgba(198, 229, 255, 0.5)' : 'rgba(10, 30, 70, 0.4)';
    ctx.beginPath();
    ctx.arc((k * 53) % 128, (k * 79 + 11) % 128, 0.8 + (k * 7) % 5 * 0.5, 0, TAU);
    ctx.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** The ring's glass blocks, up both sides and round the top, each a little askew, an iron cramp over every joint. Its bolts were
 *  balls and its plates rounded: 12 thousand triangles of the village's green, for what a pixel shows of them. Only the timber
 *  casts: the light goes through the glass. */
function blocks(glass: Material, iron: Material): Mesh[] {
  const { half, spring } = OPENING;
  const mid = half + BLOCK.high / 2;
  const made: Mesh[] = [];
  const lay = (x: number, y: number, turn: number, long: number): void => {
    const block = new Mesh(shapes.roundedBox(BLOCK.high, long, BLOCK.deep, 1, 0.035), glass);
    const k = made.length;
    block.position.set(x, y, ((k * 7) % 5 - 2) * 0.006);
    block.rotation.set(0, ((k * 5) % 7 - 3) * 0.012, turn);
    made.push(block);
  };
  const cramp = (x: number, y: number, turn: number): void => {
    for (const side of [-1, 1]) {
      // (across the whole joint, bolted at both ends: along it, half as long, they were black dashes round the light)
      const plate = new Mesh(shapes.box(BLOCK.high + 0.05, 0.036, 0.018), iron);
      plate.position.set(x, y, side * (BLOCK.deep / 2 + 0.012));
      plate.rotation.z = turn;
      made.push(plate);
      for (const end of [-1, 1]) {
        const bolt = new Mesh(shapes.cylinder(0.01, 0.018, 0.014, 6).rotateX((side * Math.PI) / 2), iron);
        const out = end * (BLOCK.high / 2 - 0.012);
        bolt.position.set(x + Math.cos(turn) * out, y + Math.sin(turn) * out, side * (BLOCK.deep / 2 + 0.022));
        made.push(bolt);
      }
    }
  };
  const long = spring / BLOCK.sides;
  for (const side of [-1, 1]) {
    for (let k = 0; k < BLOCK.sides; k++) lay(side * mid, long * (k + 0.5), 0, long - 0.02);
  }
  for (const side of [-1, 1]) {
    for (let k = 1; k < BLOCK.sides; k++) cramp(side * mid, long * k, 0);
  }
  for (let k = 0; k <= BLOCK.round; k++) {
    const angle = (Math.PI * k) / BLOCK.round;
    cramp(Math.cos(angle) * mid, spring + Math.sin(angle) * mid, angle);
  }
  for (let k = 0; k < BLOCK.round; k++) {
    const angle = Math.PI * (k + 0.5) / BLOCK.round;
    lay(Math.cos(angle) * mid, spring + Math.sin(angle) * mid, angle, Math.PI * mid / BLOCK.round - 0.015);
  }
  return made;
}

/** The arch built under `parent`, its middle at the floor and its front to +z, `lines` on its board; its swirl and its
 *  motes moved by `updaters`. While `lit` says no it's dark: no swirl in it, no motes, its glass plain. Its place
 *  among what's walked round is its builder's to keep. */
export function buildArch(parent: Node, { timber, iron }: ArchMats, lines: readonly string[],
  updaters: Updater[], lit: () => boolean = () => true): Node {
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
    const lashing = new Mesh(shapes.torus(thick * 0.66, 0.022, 5, 12).rotateX(Math.PI / 2), iron);
    lashing.position.set(side * x, high - 0.42, 0);
    arch.add(lashing);
  }
  beam(x * 2 + 0.7, 0.18, 0.2, 0, high - 0.14, 0, new Vec3(0, 0, 0.014));
  const poured = pouredGlass();
  const glass = seeThrough(new LitMaterial({
    map: poured, emissive: new Color(0x2f6fc4), emissiveMap: poured, emissiveIntensity: LIGHTS.shine, roughness: 0.2, metalness: 0.1,
  }), 'prop');
  arch.add(...blocks(glass, iron));
  const board = new Mesh(shapes.box(1.25, 0.46, 0.04), boardMaterial(lines));
  board.position.set(0.05, high + 0.16, 0.12);
  board.rotation.z = -0.045;
  arch.add(board);
  // --- the swirl across it, and its light on the ground before it ---
  const uniforms = {
    uTime: { value: 0 }, uPower: { value: LIGHTS.power }, uArch: { value: 1 },
    uA: { value: new Color(...GLOW.a) }, uB: { value: new Color(...GLOW.b) }, uCore: { value: new Color(...GLOW.core) },
  };
  const top = OPENING.spring + OPENING.half;
  const wide = (OPENING.half + TUCKED) / LIT.half, tall = (top + TUCKED * 1.25) / (LIT.foot + LIT.crown);
  const swirl = new Mesh(shapes.plane(wide * 2, tall * 2), seeThroughFade(membraneMaterial(uniforms), 'prop'));
  swirl.name = 'arch swirl';
  const foot = -TUCKED * 0.25;
  swirl.position.set(0, tall * LIT.foot + foot, 0);
  arch.add(swirl);
  const spill = new Mesh(shapes.plane(3, 2.4).rotateX(-Math.PI / 2).rotateY(Math.PI), spillMaterial(uniforms));
  spill.position.set(0, 0.04, 1.2);
  arch.add(spill);
  const rim = new Color(...GLOW.b);
  const core = new Color(...GLOW.core).multiplyScalar(0.5);
  const from = new Vec3();
  const to = new Vec3();
  let due = 0;
  /** how far it's lit (0 dark, 1 lit), as it was last drawn */
  let share = -1;
  const light = (to: number): void => {
    share = to;
    const eased = to * to * (3 - 2 * to);
    uniforms.uPower.value = LIGHTS.power * eased;
    glass.emissiveIntensity = LIGHTS.shine * eased;
    glass.color.copy(SMOKY).lerp(CLEAR, eased);
    swirl.visible = spill.visible = to > 0;
    // (it rises from the sill and sinks back to it: dimmed alone, it stood as a black sheet across the arch, and grown
    // from its middle its flat foot hung in the air. Frozen with the village's still things, so its matrix is written
    // here)
    const size = Math.max(eased, 0.001);
    swirl.scale.setScalar(size);
    swirl.position.y = tall * LIT.foot * size + foot;
    swirl.updateMatrix();
  };
  updaters.push((dt, t) => {
    uniforms.uTime.value = t;
    const wanted = lit() ? 1 : 0;
    // (as it stands from its first frame, then eased)
    if (share < 0) light(wanted);
    else if (share !== wanted) {
      const step = dt / LIGHTS.takes;
      light(wanted > share ? Math.min(wanted, share + step) : Math.max(wanted, share - step));
    }
    if (share < 1) return;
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
