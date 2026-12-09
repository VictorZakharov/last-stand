// The Waking Stone (world/houses/trials.ts places it and lights it; data/houses/trials.ts `STONE`): a great jagged stone
// floating over a broken pedestal, veins of cold light running through it, rising and falling a hand's breadth and
// turning slowly; two rings of light orbiting it, each a fading arc with a bright head; shards of its rock floating
// round it; a swirl of runes glowing on the pedestal's top, turning; a shaft of pale light falling onto it from high
// in the roof. Everything slow: its veins wax and wane once every 4.5 s (`CHAMBER.pulse`), the rings go round in
// 15 to 25 s, and nothing flashes. What moves is kept out of the room's merge and casts no shadow (the still shadows are
// drawn once).
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { canvasOf, ctx2d, granite, pbrMaterialMaps, runeCircle, textureFromCanvas, veins } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';
import { boulderGeo, type Updater } from '../props';
import { G } from '../../state';
import { stoneSounds } from '../../core/sounds/stone';
import { altar, ALTAR_ROUND, SUNK } from './altar';
import { keepApart } from '../rooms';
import { OPENING, ROOF } from './shape';

/** the altar's height (m) and how far round it reaches at its foot (world/trials/altar.ts) */
export const PEDESTAL = { high: 0.95, round: ALTAR_ROUND };
/** how it stirs as he comes near (Kenneth's round 5: "the stone animates as you approach and as you Touch the stone"):
 *  within `near` m it wakes to him over `ease` s, turning faster (`spin` rad/s more) and rising `lift` m; touched, it
 *  twists a further `twist` rad and rises `rise` m over `for` s, its glow swelling once. Never faster than its veins'
 *  own slow breath, so nothing flashes. */
const STIR = { near: 6.5, far: 8, ease: 1.6, spin: 0.32, lift: 0.18 };
const WAKE = { twist: Math.PI * 0.75, rise: 0.4, for: 3.2 };

/** the stone's touch, from its village use (game/trialsQuest.ts): the time it was touched on the game's clock */
let touchedAt = -Infinity, wakeAsked = false;
/** The stone touched: it twists and rises in its air, its glow swelling, and grinds as it wakes. */
export function wakeStone(): void {
  wakeAsked = true;
  stoneSounds.wake();
}
/** what draws its shards off it (Kenneth's round 15: "the rocks that float around the big rock go around you and lift
 *  you up"): the place they circle instead (his chest, in the world), and how far they've gone to it (0 to 1) */
const PULL = { to: new Vec3(), share: 0 };
/** How the stone's shards circle round the hero as he rises: each its reach from his middle (m), how high up and down
 *  him it goes (m), how much faster it goes round, and how much it grows as it comes (its size times
 *  1 + this: less than 1, it shrinks) */
// (wide of him and smaller as they come: round 15's first, close and grown, hid him from the camera)
const ROUND_HIM = { reach: [2.4, 3.3] as const, high: 1.1, faster: 2.4, grow: -0.4 };
/** The black hole the stone opens (Kenneth's round 16: "when you are a bit higher or level with rock, you get sucked
 *  into it, should be like a cool black hole effect... you get sucked out of the rock"): a sphere of black swallowing
 *  the stone, its reach (m), a disc of light spun round it, its arcs' reaches (m) and its tilt (rad), and how fast it
 *  turns at its fullest (rad/s); its veins' glow let go as it opens. */
const MAW = { round: 1.9, disc: [2.15, 2.6, 3.2] as const, tilt: 0.42, spin: 7 };
/** how far open the black hole is (0 shut, 1 open: game/trialRise.ts eases it) */
let mawOpen = 0;
/** The stone opened into its black hole `share` of the way (0: shut, the stone as ever). */
export function openMaw(share: number): void {
  mawOpen = Math.min(1, Math.max(0, share));
}

/** How the stone cracks before it bursts to throw him back out (round 19's way back, game/trialRise.ts): its cracks'
 *  glow over its veins at their fullest (the crack shell's opacity), how far its body glows more, and its shudder:
 *  how far it shakes (m) and how fast (rad/s, slow enough that nothing flickers). */
const CRACK = { glow: 0.95, body: 0.8, shake: 0.035, rate: 23 };
/** how far it has cracked (0 whole, 1 about to burst: game/trialRise.ts eases it) */
let cracked = 0;
/** How far it has cracked now (0 to 1: `lab trialshots` reads it). */
export const crackedNow = (): number => cracked;
/** The stone cracked `share` of the way to bursting (0: whole, as ever). */
export function crackStone(share: number): void {
  cracked = Math.min(1, Math.max(0, share));
}

/** The stone's shards drawn off it to circle `at` (his chest, in the world), `share` of the way there (0: round the
 *  stone, as ever; game/trialRise.ts eases it). */
export function pullShards(at: Vec3 | null, share: number): void {
  if (at) PULL.to.copy(at);
  PULL.share = share;
}

/** the stone's size (its half widths, m), how far it rises and falls (m) and in how long (s) */
const BODY = { x: 1.1, y: 1.55, z: 0.95, bob: 0.12, bobFor: 7.5 };
/** its rings: each its radius (m), its tilt (rad about x and z), how long it takes round (s, + one way, - the other) */
const RINGS: readonly (readonly [number, number, number, number])[] = [[2.15, 0.38, 0.12, 16], [2.6, -0.3, -0.34, -23]];
/** the shaft of light: its half width at its foot and at the roof (m), and how bright */
const SHAFT = { foot: 2.3, top: 1.0, opacity: 0.11 };

/** A soft picture for a fading thing: across `u` (0 to 1) as `along` says, across `v` falling off from the middle.
 *  `tall`: the shaft's (brightest low, gone at its foot and top); else a ring's arc (its tail gone, its head bright). */
function fadePicture(tall: boolean): ReturnType<typeof textureFromCanvas> {
  const w = tall ? 32 : 128, h = tall ? 128 : 8, c = canvasOf(w, h), cx = ctx2d(c), image = cx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w, v = (j + 0.5) / h;
      const a = tall
        ? Math.max(0, 1 - (u * 2 - 1) ** 2) ** 1.5 * Math.min(1, (1 - v) * 14) * Math.min(1, v * 3) * (0.45 + 0.55 * v)
        : u ** 2.2 * Math.max(0, 1 - (v * 2 - 1) ** 2);
      const k = (j * w + i) * 4;
      image.data[k] = image.data[k + 1] = image.data[k + 2] = Math.round(255 * a);
      image.data[k + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** `g` drawn out into a great jagged stone: narrowed toward its ends, most to the point it hangs from below. */
function jagged(g: Geometry): Geometry {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), k = 1 - (y < 0 ? 0.55 * (-y) ** 1.3 : 0.3 * y ** 1.6);
    p.setXYZ(i, p.getX(i) * k, y * (y < 0 ? 1.15 : 1), p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

/** A flat arc in x and z of `radius`, `wide` m across, over `span` rad from angle 0; u runs along it (0 its tail). */
function arc(radius: number, wide: number, span: number, segments: number): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k <= segments; k++) {
    const t = k / segments, a = t * span, s = Math.sin(a), c = Math.cos(a);
    pos.push(s * (radius - wide / 2), 0, c * (radius - wide / 2), s * (radius + wide / 2), 0, c * (radius + wide / 2));
    uv.push(t, 0, t, 1);
    if (k < segments) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** The shaft: four tapering planes crossed round its axis, from the floor to the roof. */
function shaftGeometry(): Geometry {
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI, s = Math.sin(a), c = Math.cos(a), base = pos.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const half = up ? SHAFT.top : SHAFT.foot;
      pos.push(c * side * half, up * (ROOF + OPENING.rise), -s * side * half);
      uv.push((side + 1) / 2, up);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** What the stone gives the room: its group (by name `waking stone`) and what its lights follow. */
export interface WakingStone {
  group: Node;
  /** its veins' glow now (0 to 1), which the room's lights at the stone follow */
  pulse(): number;
}

/** The Waking Stone, its pedestal, rings, shards, runes and shaft, built into `group` (their motion into `updaters`);
 *  `floating` false builds the altar, its runes and the shaft alone (the Guardian's Deep: Kenneth's round 16, "for the
 *  battleground where the fight happens, there should not be a rock there"). */
export function buildStone(group: Node, updaters: Updater[], loose: LitMaterial, afloat = true): WakingStone {
  const rng = mulberry(8123);
  const stone = new Node();
  stone.name = 'waking stone';
  stone.position.set(STONE.x, 0, STONE.z);
  group.add(stone);
  // --- the altar: an ancient carved round in three tiers, the rune circle sunk into its top (world/trials/altar.ts) ---
  const carved = new LitMaterial({ ...pbrMaterialMaps(granite(7), 1, 1.3), map: null, vertexColors: true, roughness: 0.9 });
  const plinth = new Mesh(altar(), carved);
  plinth.name = 'altar';
  plinth.castShadow = plinth.receiveShadow = true;
  stone.add(plinth);
  // (the runes on its top: a swirl of them, turning slowly)
  const runes = nearGlow(new UnlitMaterial({
    map: runeCircle(7, 512), color: new Color(CHAMBER.vein).multiplyScalar(0.9), transparent: true,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const swirl = new Mesh(shapes.plane(SUNK.round * 2, SUNK.round * 2).rotateX(-Math.PI / 2), runes);
  swirl.position.y = PEDESTAL.high - SUNK.deep + 0.008;
  stone.add(swirl);
  // --- the stone itself, floating: jagged, faceted, its veins glowing; a second weave of light over them ---
  const body = new LitMaterial({
    ...pbrMaterialMaps(granite(7), 1, 1), color: 0x2a303a, roughness: 0.6,
    emissive: CHAMBER.vein, emissiveMap: veins(41, 10), emissiveIntensity: 1.6,
  });
  const floating = new Node();
  floating.position.y = STONE.float;
  stone.add(floating);
  const shape = jagged(boulderGeo(812, 1, 1));
  const monolith = new Mesh(shape, body);
  monolith.scale.set(BODY.x, BODY.y, BODY.z);
  monolith.rotation.set(0.12, 0.4, 0.22);
  floating.add(monolith);
  const weave = nearGlow(new UnlitMaterial({
    map: veins(77, 5), color: new Color(CHAMBER.core).multiplyScalar(1.6), transparent: true, opacity: 0.5,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const shell = new Mesh(shape, weave);
  shell.scale.copy(monolith.scale).multiplyScalar(1.02);
  shell.rotation.copy(monolith.rotation);
  floating.add(shell);
  // (its cracks, as it's about to burst: a second shell of light over the weave, in the weave's own look so it's no
  // pipeline of its own, held at a hundredth till it cracks so it's drawn and readied with the room)
  const crackLook = nearGlow(new UnlitMaterial({
    map: veins(19, 16), color: new Color(CHAMBER.core).multiplyScalar(4), transparent: true, opacity: 0.01,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const crackShell = new Mesh(shape, crackLook);
  crackShell.name = 'cracks';
  crackShell.scale.copy(monolith.scale).multiplyScalar(1.03);
  crackShell.rotation.copy(monolith.rotation);
  floating.add(crackShell);
  // --- its black hole: a black sphere and a disc of light spun round it, inside the stone while it's shut (drawn
  // there, out of sight, so its programs are the room's from the start) ---
  const hole = new Mesh(shapes.sphere(1, 32, 20), new UnlitMaterial({ color: 0x000000 }));
  hole.name = 'black hole';
  floating.add(hole);
  const discLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(3), transparent: true,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const disc = new Node();
  disc.rotation.set(MAW.tilt, 0, -MAW.tilt * 0.5);
  floating.add(disc);
  const whirl = new Node();
  disc.add(whirl);
  // (its rim: a ring of light hugging the black, always turned to the eye, as light bent round it)
  const rim = new Node();
  floating.add(rim);
  rim.add(new Mesh(arc(1.04, 0.1, TAU, 96).rotateX(Math.PI / 2), discLook));
  rim.add(new Mesh(arc(1.12, 0.05, TAU * 0.7, 72).rotateX(Math.PI / 2).rotateZ(1.3), discLook));
  MAW.disc.forEach((radius, k) => {
    const arm = new Mesh(arc(radius, 0.16 + k * 0.08, TAU * (0.62 + 0.12 * k), 72), discLook);
    arm.rotation.y = k * 2.1;
    whirl.add(arm);
  });
  // --- the rings of light orbiting it: a fading arc each, a bright bead at its head ---
  const ringLook = nearGlow(new UnlitMaterial({
    map: fadePicture(false), color: new Color(CHAMBER.core).multiplyScalar(2.2), transparent: true,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const bead = nearGlow(new UnlitMaterial({ color: new Color(CHAMBER.core).multiplyScalar(2.2) }));
  const rings = RINGS.map(([radius, tiltX, tiltZ, round]) => {
    const tilt = new Node();
    tilt.rotation.set(tiltX, 0, tiltZ);
    tilt.position.y = STONE.float;
    stone.add(tilt);
    const turn = new Node();
    tilt.add(turn);
    const span = TAU * 0.78;
    turn.add(new Mesh(arc(radius, 0.09, span, 64), ringLook));
    const head = new Mesh(shapes.sphere(0.06, 8, 6), bead);
    head.position.set(Math.sin(span) * radius, 0, Math.cos(span) * radius);
    turn.add(head);
    return { turn, round };
  });
  // --- shards of its rock floating round it, each on its own slow orbit ---
  const shards = Array.from({ length: 9 }, (_, k) => {
    const piece = new Mesh(boulderGeo(900 + k, 1, 1), body);
    const s = 0.1 + rng() * 0.14;
    piece.scale.set(s, s * (1.6 + rng()), s * 0.9);
    stone.add(piece);
    return {
      piece, size: piece.scale.clone(), r: 1.8 + rng() * 1.2, y: STONE.float - 1.0 + rng() * 2.6, at: rng() * TAU,
      speed: (0.08 + rng() * 0.1) * (k % 3 ? 1 : -1), spin: (rng() - 0.5) * 0.6, phase: rng() * TAU,
    };
  });
  if (!afloat) {
    floating.visible = false;
    for (const ring of rings) ring.turn.parent!.visible = false;
    for (const s of shards) s.piece.visible = false;
  }
  // --- the shaft of pale light falling onto it from the roof ---
  const shaftLook = nearGlow(new UnlitMaterial({
    map: fadePicture(true), color: new Color(0xb8dcff), transparent: true, opacity: SHAFT.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shaft = new Mesh(shaftGeometry(), shaftLook);
  shaft.name = 'shaft';
  stone.add(shaft);
  keepApart(stone);
  let glow = 0, stirred = 0, turned = 0, ringTurn = 0, shardTurn = 0, near = false;
  touchedAt = -Infinity;
  updaters.push((dt, t) => {
    // (how near he is: woken to him within STIR.near, let go past STIR.far, eased either way)
    const p = G.player?.pos, d = p ? Math.hypot(p.x - STONE.x, p.z - STONE.z) : Infinity;
    if (!near && d < STIR.near) { near = true; stoneSounds.stir(); }
    else if (near && d > STIR.far) near = false;
    stirred += ((near ? 1 : 0) - stirred) * Math.min(1, dt / STIR.ease);
    if (wakeAsked) { wakeAsked = false; touchedAt = t; }
    // (its waking: one swell over WAKE.for s, eased in and out)
    let swell = 0, twist = 0;
    if (touchedAt > -Infinity) {
      const w = Math.max(0, (t - touchedAt) / WAKE.for);
      if (w >= 1) { turned += WAKE.twist; touchedAt = -Infinity; }
      else { swell = Math.sin(Math.PI * w); twist = WAKE.twist * w * w * (3 - 2 * w); }
    }
    glow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse);
    // (its black hole: grown out of it as it opens, the disc spun faster the wider it is, its veins let go)
    const open = mawOpen * mawOpen * (3 - 2 * mawOpen);
    hole.scale.setScalar(Math.max(0.02, MAW.round * open));
    disc.scale.setScalar(Math.max(0.02, open));
    rim.scale.setScalar(Math.max(0.02, MAW.round * open));
    if (G.camera) rim.lookAt(G.camera.position);
    rim.rotation.z += dt * 2;
    whirl.rotation.y -= dt * MAW.spin * (0.3 + 0.7 * open);
    discLook.opacity = Math.max(0.01, open);
    const crack = cracked * cracked * (3 - 2 * cracked);
    body.emissiveIntensity = (2.6 + 2.4 * glow) * (1 + 0.25 * stirred + 0.5 * swell + CRACK.body * crack) * (1 - 0.9 * open);
    crackLook.opacity = Math.max(0.01, CRACK.glow * crack * (1 - open));
    weave.opacity = (0.3 + 0.55 * (1 - glow)) * (1 + 0.3 * stirred);
    floating.position.y = STONE.float + BODY.bob * Math.sin(t * TAU / BODY.bobFor) + STIR.lift * stirred + WAKE.rise * swell;
    turned += dt * (0.09 + STIR.spin * stirred);
    floating.rotation.y = turned + twist;
    floating.rotation.z = 0.08 * swell * Math.sin(t * 1.3);
    // (cracking, it shudders: more as it nears bursting)
    if (crack > 0) {
      floating.position.x = CRACK.shake * crack * Math.sin(t * CRACK.rate);
      floating.position.z = CRACK.shake * crack * Math.sin(t * CRACK.rate * 1.31 + 1.7);
    } else floating.position.x = floating.position.z = 0;
    swirl.rotation.y = -t * 0.12 - turned * 0.4;
    ringTurn += dt * (1 + 1.2 * stirred + 2 * swell);
    shardTurn += dt * (1 + 0.8 * stirred + 1.5 * swell);
    for (const ring of rings) ring.turn.rotation.y = ringTurn * TAU / ring.round;
    const pulled = PULL.share, eased = pulled * pulled * (3 - 2 * pulled);
    shards.forEach((s, k) => {
      const a = s.at + shardTurn * s.speed;
      const out = 1 + 0.12 * stirred + 0.3 * swell;
      s.piece.position.set(Math.sin(a) * s.r * out, s.y + 0.18 * Math.sin(t * 0.5 + s.phase) + STIR.lift * stirred, Math.cos(a) * s.r * out);
      s.piece.rotation.set(t * s.spin, t * s.spin * 0.7 + s.phase, 0.3);
      if (!eased) {
        s.piece.scale.copy(s.size);
        return;
      }
      // (round him instead, each on its own ring about his middle, faster: in the stone's frame, as they're its)
      const b = s.at + shardTurn * s.speed * ROUND_HIM.faster, k01 = k / (shards.length - 1);
      const r = ROUND_HIM.reach[0] + (ROUND_HIM.reach[1] - ROUND_HIM.reach[0]) * ((k * 0.37) % 1);
      const hx = PULL.to.x - STONE.x + Math.sin(b) * r, hz = PULL.to.z - STONE.z + Math.cos(b) * r;
      const hy = PULL.to.y + (k01 - 0.5) * 2 * ROUND_HIM.high * Math.sin(t * 0.7 + s.phase);
      const p = s.piece.position;
      p.set(p.x + (hx - p.x) * eased, p.y + (hy - p.y) * eased, p.z + (hz - p.z) * eased);
      // (grown as they come to him: at the stone's size they were specks round a man)
      s.piece.scale.copy(s.size).multiplyScalar(1 + ROUND_HIM.grow * eased);
      s.piece.rotation.y += eased * t * 1.5;
    });
    shaftLook.opacity = SHAFT.opacity * (0.85 + 0.15 * Math.sin(t * TAU * 0.05));
  });
  return { group: stone, pulse: () => glow };
}
