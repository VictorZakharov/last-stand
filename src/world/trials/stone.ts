// The Waking Stone (world/houses/trials.ts places it and lights it; data/houses/trials.ts `STONE`): a great jagged stone
// floating over a broken pedestal, veins of cold light running through it, rising and falling a hand's breadth and
// turning slowly; two rings of light orbiting it, each a fading arc with a bright head; shards of its rock floating
// round it; a swirl of runes glowing on the pedestal's top, turning; a shaft of pale light falling onto it from high
// in the roof. Everything slow: its veins wax and wane once every 4.5 s (`CHAMBER.pulse`), the rings go round in
// 15 to 25 s, and nothing flashes. What moves is kept out of the room's merge and casts no shadow (the still shadows are
// drawn once).
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { canvasOf, ctx2d, granite, pbrMaterialMaps, runeCircle, textureFromCanvas, veins } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';
import { boulderGeo, type Updater } from '../props';
import { keepApart } from '../rooms';
import { OPENING, ROOF } from './shape';

/** the pedestal's height (m) and how far round it is */
export const PEDESTAL = { high: 0.95, round: 1.75 };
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

/** The Waking Stone, its pedestal, rings, shards, runes and shaft, built into `group` (their motion into `updaters`). */
export function buildStone(group: Node, updaters: Updater[], loose: LitMaterial): WakingStone {
  const rng = mulberry(8123);
  const stone = new Node();
  stone.name = 'waking stone';
  stone.position.set(STONE.x, 0, STONE.z);
  group.add(stone);
  // --- the pedestal: a round of old dressed stone, broken, its blocks fallen against its foot ---
  const drum = shapes.cylinder(PEDESTAL.round * 0.92, PEDESTAL.round, PEDESTAL.high, 11, 2);
  const dp = drum.attributes.position;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i), y = dp.getY(i), z = dp.getZ(i), a = Math.atan2(x, z);
    // (its rim broken away in places, its sides chipped)
    const broken = y > 0 ? -Math.max(0, Math.sin(a * 3 + 1.3)) * 0.22 * (rng() * 0.6 + 0.4) : 0;
    const k = 1 + (rng() - 0.5) * 0.08;
    dp.setXYZ(i, x * k, y + broken + PEDESTAL.high / 2, z * k);
  }
  const plinth = new Mesh(drum.toNonIndexed(), loose);
  plinth.geometry.computeVertexNormals();
  plinth.castShadow = plinth.receiveShadow = true;
  stone.add(plinth);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + rng() * 0.5, r = PEDESTAL.round + 0.2 + rng() * 0.35, size = 0.28 + rng() * 0.25;
    const block = new Mesh(boulderGeo(830 + k, 1, 1), loose);
    block.scale.set(size * 1.5, size, size * 1.1);
    block.position.set(Math.sin(a) * r, size * 0.35, Math.cos(a) * r);
    block.rotation.set((rng() - 0.5) * 0.5, a + rng(), (rng() - 0.5) * 0.4);
    block.castShadow = block.receiveShadow = true;
    stone.add(block);
  }
  // (the runes on its top: a swirl of them, turning slowly)
  const runes = nearGlow(new UnlitMaterial({
    map: runeCircle(7, 512), color: new Color(CHAMBER.vein).multiplyScalar(0.9), transparent: true,
    blending: AdditiveBlending, depthWrite: false,
  }));
  const swirl = new Mesh(shapes.plane(PEDESTAL.round * 1.7, PEDESTAL.round * 1.7).rotateX(-Math.PI / 2), runes);
  swirl.position.y = PEDESTAL.high + 0.015;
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
      piece, r: 1.8 + rng() * 1.2, y: STONE.float - 1.0 + rng() * 2.6, at: rng() * TAU,
      speed: (0.08 + rng() * 0.1) * (k % 3 ? 1 : -1), spin: (rng() - 0.5) * 0.6, phase: rng() * TAU,
    };
  });
  // --- the shaft of pale light falling onto it from the roof ---
  const shaftLook = nearGlow(new UnlitMaterial({
    map: fadePicture(true), color: new Color(0xb8dcff), transparent: true, opacity: SHAFT.opacity,
    blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  }));
  const shaft = new Mesh(shaftGeometry(), shaftLook);
  shaft.name = 'shaft';
  stone.add(shaft);
  keepApart(stone);
  let glow = 0;
  updaters.push((_dt, t) => {
    glow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse);
    body.emissiveIntensity = 2.6 + 2.4 * glow;
    weave.opacity = 0.3 + 0.55 * (1 - glow);
    floating.position.y = STONE.float + BODY.bob * Math.sin(t * TAU / BODY.bobFor);
    floating.rotation.y = t * 0.09;
    swirl.rotation.y = -t * 0.12;
    for (const ring of rings) ring.turn.rotation.y = t * TAU / ring.round;
    for (const s of shards) {
      const a = s.at + t * s.speed;
      s.piece.position.set(Math.sin(a) * s.r, s.y + 0.18 * Math.sin(t * 0.5 + s.phase), Math.cos(a) * s.r);
      s.piece.rotation.set(t * s.spin, t * s.spin * 0.7 + s.phase, 0.3);
    }
    shaftLook.opacity = SHAFT.opacity * (0.85 + 0.15 * Math.sin(t * TAU * 0.05));
  });
  return { group: stone, pulse: () => glow };
}
