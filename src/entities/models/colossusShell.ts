// Colossus Form's shell (combat/colossusState.ts, docs/agents/colossus-form.md): slabs of stone bound with iron that grow
// over the warrior's own armour, from his shins up to his helm, glowing runes cut into them and a visor whose slit
// burns. Every piece rides one of his joints (`Joints`), so it moves with his pose, and grows from nothing as the
// form takes him (`ColossusShell.grow`) and falls off him at its end (`crumble`). Each piece draws alone
// (`userData.drawsAlone`): merged with his body (`models/heroAsOne.ts`) its own scale would be baked in. Built once a
// model, the first time the form takes him; its geometry is made once and shared by every build.
import { Geometry, Material, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { createKit } from '../../core/materials';
import { granite, hammered, pbrMaterialMaps } from '../../core/textures';
import { mulberry } from '../../util';
import type { Joints } from './rig';
import type { Model } from '../../types';

/** the runes' and the visor's glow: a molten orange, the stone's heat inside it */
export const COLOSSUS_GLOW = 0xff7a2a;

type Kit = ReturnType<typeof createKit>;
type JointName = Exclude<keyof Joints, 'P' | 'chestMesh'>;

/** a stone's geometry: a polyhedron whose corners are pushed in and out (a corner shared by faces moved alike, so it
 *  stays closed), squashed to `sx, sy, sz` */
function boulder(r: number, sx: number, sy: number, sz: number, seed: number): Geometry {
  const g = shapes.dodecahedron(r, 1);
  const pos = g.getAttribute('position');
  const a = pos.array as Float32Array, rnd = mulberry(seed), moved = new Map<string, number>();
  for (let i = 0; i < a.length; i += 3) {
    const key = `${a[i].toFixed(3)},${a[i + 1].toFixed(3)},${a[i + 2].toFixed(3)}`;
    let k = moved.get(key);
    if (k === undefined) { k = 0.82 + rnd() * 0.3; moved.set(key, k); }
    a[i] *= k * sx; a[i + 1] *= k * sy; a[i + 2] *= k * sz;
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

/** a piece of the shell: its geometry, the material it's of, the joint it rides, where on it and in what order it
 *  grows (0, first: his shins; 1, last: his helm) */
interface PieceSpec { geo: () => Geometry; mat: 'stone' | 'iron' | 'rune'; on: JointName; at: [number, number, number]; turn?: [number, number, number]; order: number }

const once = <T>(make: () => T): (() => T) => { let v: T | undefined; return () => (v ??= make()); };

// the pieces' geometry, made once (every build shares it: `userData.shared`, which a model's dispose keeps)
const G = {
  greave: once(() => shapes.cylinder(0.085, 0.07, 0.34, 9, 1).translate(0, -0.21, 0.01)),
  greaveRune: once(() => shapes.box(0.03, 0.22, 0.014).translate(0, -0.2, 0.09)),
  tasset: once(() => boulder(0.13, 1, 1.15, 0.55, 11).translate(0, -0.16, 0.07)),
  belt: once(() => shapes.torus(0.215, 0.03, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 0.72)),
  breast: once(() => shapes.roundedBox(0.44, 0.36, 0.1, 2, 0.04).translate(0, 0.12, 0.13)),
  back: once(() => shapes.roundedBox(0.46, 0.4, 0.1, 2, 0.04).translate(0, 0.12, -0.12)),
  band: once(() => shapes.box(0.48, 0.045, 0.27).translate(0, 0.02, 0)),
  runeV: once(() => shapes.box(0.045, 0.26, 0.014).translate(0, 0.13, 0.185)),
  runeH: once(() => shapes.box(0.24, 0.04, 0.014).translate(0, 0.17, 0.185)),
  pauldron: once(() => boulder(0.17, 1.25, 0.85, 1.15, 23).translate(0, 0.05, 0)),
  pauldronRim: once(() => shapes.torus(0.15, 0.022, 6, 16).rotateX(Math.PI / 2).translate(0, -0.03, 0)),
  bracer: once(() => shapes.cylinder(0.08, 0.07, 0.22, 9, 1).translate(0, -0.14, 0)),
  bracerRune: once(() => shapes.torus(0.082, 0.014, 4, 16).rotateX(Math.PI / 2).translate(0, -0.12, 0)),
  helm: once(() => boulder(0.16, 1.05, 1.1, 1.08, 37).translate(0, 0.1, 0.005)),
  crest: once(() => shapes.box(0.04, 0.05, 0.3).translate(0, 0.26, -0.01)),
  visor: once(() => shapes.box(0.17, 0.028, 0.03).translate(0, 0.1, 0.155)),
};

const SPECS: readonly PieceSpec[] = [
  { geo: G.greave, mat: 'stone', on: 'kneeL', at: [0, 0, 0], order: 0 },
  { geo: G.greave, mat: 'stone', on: 'kneeR', at: [0, 0, 0], order: 0 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeL', at: [0, 0, 0], order: 0.1 },
  { geo: G.greaveRune, mat: 'rune', on: 'kneeR', at: [0, 0, 0], order: 0.1 },
  { geo: G.tasset, mat: 'stone', on: 'thighL', at: [0.02, 0, 0], order: 0.2 },
  { geo: G.tasset, mat: 'stone', on: 'thighR', at: [-0.02, 0, 0], order: 0.2 },
  { geo: G.belt, mat: 'iron', on: 'hips', at: [0, 0.04, 0], order: 0.3 },
  { geo: G.back, mat: 'stone', on: 'chest', at: [0, 0, 0], order: 0.4 },
  { geo: G.breast, mat: 'stone', on: 'chest', at: [0, 0, 0], order: 0.45 },
  { geo: G.band, mat: 'iron', on: 'chest', at: [0, 0, 0], order: 0.5 },
  { geo: G.runeV, mat: 'rune', on: 'chest', at: [0, 0, 0], order: 0.55 },
  { geo: G.runeH, mat: 'rune', on: 'chest', at: [0, 0, 0], order: 0.55 },
  { geo: G.pauldron, mat: 'stone', on: 'shoulderL', at: [0.02, 0, 0], order: 0.6 },
  { geo: G.pauldron, mat: 'stone', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.6 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderL', at: [0.02, 0, 0], order: 0.65 },
  { geo: G.pauldronRim, mat: 'iron', on: 'shoulderR', at: [-0.02, 0, 0], order: 0.65 },
  { geo: G.bracer, mat: 'stone', on: 'elbowL', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracer, mat: 'stone', on: 'elbowR', at: [0, 0, 0], order: 0.7 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowL', at: [0, 0, 0], order: 0.75 },
  { geo: G.bracerRune, mat: 'rune', on: 'elbowR', at: [0, 0, 0], order: 0.75 },
  { geo: G.helm, mat: 'stone', on: 'head', at: [0, 0, 0], order: 0.85 },
  { geo: G.crest, mat: 'iron', on: 'head', at: [0, 0, 0], order: 0.9 },
  { geo: G.visor, mat: 'rune', on: 'head', at: [0, 0, 0], order: 1 },
];

/** the shell's three materials, of a kit (the hero's own, so it dissolves and flashes with him) */
function shellMaterials(kit: Kit): Record<PieceSpec['mat'], Material> {
  const stone = pbrMaterialMaps(granite(17), 1.5, 1.2), iron = pbrMaterialMaps(hammered(), 1, 0.8);
  return {
    stone: kit.std({ color: 0xa8a49c, roughness: 1, map: stone.map, normalMap: stone.normalMap, roughnessMap: stone.roughnessMap, normalScale: stone.normalScale }),
    iron: kit.std({ color: 0x5a5d64, metalness: 0.9, roughness: 1, map: iron.map, normalMap: iron.normalMap, roughnessMap: iron.roughnessMap, normalScale: iron.normalScale }),
    // (not dimmed near the camera: through the eyes his bracers' runes are in view, as a hero's glows are kept)
    rune: kit.glow(COLOSSUS_GLOW, 3.2, false),
  };
}

interface Piece { mesh: Mesh; spec: PieceSpec; off: Vec3; spin: Vec3 }

/** The shell on one hero's model. */
export class ColossusShell {
  private readonly pieces: Piece[] = [];
  private readonly rune: Material & { emissiveIntensity?: number };

  constructor(model: Model, kit: Kit = model.kit) {
    const j = model.joints;
    const mats = shellMaterials(kit);
    this.rune = mats.rune as Material & { emissiveIntensity?: number };
    const rnd = mulberry(91);
    for (const spec of SPECS) {
      const mesh = new Mesh(spec.geo(), mats[spec.mat]);
      mesh.position.set(...spec.at);
      mesh.userData.drawsAlone = true;
      mesh.userData.shared = true;
      mesh.castShadow = spec.mat !== 'rune';
      mesh.visible = false;
      mesh.name = `colossus ${spec.on}`;
      (j ? j[spec.on] : model.root).add(mesh);
      // (where it falls as it crumbles: out from his middle and down, turning)
      const side = spec.on.endsWith('L') ? 1 : spec.on.endsWith('R') ? -1 : rnd() - 0.5;
      this.pieces.push({ mesh, spec, off: new Vec3(side * (0.1 + rnd() * 0.12), -0.25 - rnd() * 0.2, 0.05 + rnd() * 0.1), spin: new Vec3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5) });
    }
  }

  /** Meshes of the shell, for a warm-up: one of each material on a kit of their own. */
  static samples(): Node[] {
    const kit = createKit();
    const mats = shellMaterials(kit);
    return (['stone', 'iron', 'rune'] as const).map((m) => new Mesh(m === 'stone' ? G.helm() : m === 'iron' ? G.band() : G.visor(), mats[m]));
  }

  /** Grown `k` of the way (0..1): each piece from nothing to its size in its turn, shins first, helm last, overshooting
   *  a little as it sets. `glow`: the runes' light now (1, full). `helm`: whether what rides the head is shown (not
   *  through his own eyes, where it would close round the camera). */
  grow(k: number, glow: number, helm: boolean): void {
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - p.spec.order * 0.55) / 0.45));
      const s = own <= 0 ? 0 : own < 1 ? settle(own) : 1;
      this.place(p, s, 0, helm);
    }
    if (this.rune.emissiveIntensity !== undefined) this.rune.emissiveIntensity = 3.2 * glow;
  }

  /** Falling off him `k` of the way (0..1): each piece drops out and down from where it rode, turning, and shrinks to
   *  nothing, the helm first and the greaves last (the reverse of its growth). */
  crumble(k: number, helm: boolean): void {
    for (const p of this.pieces) {
      const own = Math.min(1, Math.max(0, (k - (1 - p.spec.order) * 0.4) / 0.6));
      this.place(p, 1 - own * own, own, helm);
    }
    if (this.rune.emissiveIntensity !== undefined) this.rune.emissiveIntensity = 3.2 * Math.max(0, 1 - k * 2);
  }

  /** Every piece's world position now that is shown (where the dust of its crumbling rises), into `out`. */
  shownAt(out: Vec3[]): Vec3[] {
    out.length = 0;
    for (const p of this.pieces) if (p.mesh.visible && p.spec.mat === 'stone') out.push(p.mesh.getWorldPosition(new Vec3()));
    return out;
  }

  /** Gone: every piece hidden and back where it rides. */
  hide(): void { for (const p of this.pieces) this.place(p, 0, 0, false); }

  dispose(): void {
    for (const p of this.pieces) p.mesh.removeFromParent();
    this.pieces.length = 0;
  }

  private place(p: Piece, s: number, fall: number, helm: boolean): void {
    const shown = s > 0.001 && (helm || p.spec.on !== 'head');
    p.mesh.visible = shown;
    if (!shown) return;
    p.mesh.scale.setScalar(s);
    p.mesh.position.set(p.spec.at[0] + p.off.x * fall, p.spec.at[1] + p.off.y * fall * fall, p.spec.at[2] + p.off.z * fall);
    p.mesh.rotation.set(p.spin.x * fall * 2, p.spin.y * fall * 2, p.spin.z * fall * 2);
  }
}

/** an ease that overshoots by a few per cent and settles (a slab slammed into place) */
function settle(t: number): number {
  const c = 1.6;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}
