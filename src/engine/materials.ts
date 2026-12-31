// The game's materials handed to the engine: each described by its numbers, maps and key, look-alikes sharing one
// engine material so their meshes batch, and a material with a look of its own (`custom.ts`) by its shader's numbers.
import {
  AdditiveBlending, BackSide, ClampToEdgeWrapping, Color, CustomBlending, DoubleSide, Material, OneFactor, Texture, Vec2,
  VolumeTexture,
} from './api/index.ts';
import { COLUMN_SHAFT, type SeeThrough } from '../core/seeThrough';
import type { Core } from './core';
import { lookOf, LOOK_FLOATS, RUST_SHADERS, type RustLook, type RustShader } from './custom';
import { TUNE } from './globals';
import { NEAR_GLOW } from '../core/materials';
import { isDualQuaternionSkinned } from '../entities/models/dualQuaternion';
import { kitLookOf } from './looks/kit';
import { noiseWgslForWebgl } from './looks/noiseTable';
import { HandedAs } from './handedAs';
import { mapStamp, type Maps } from './maps';
import { PIPELINES } from './pipelinesAside';
import type { SeeKinds } from './seeKinds';
import { SharedMaterials } from './sharedMaterials';

/** a material key's bit: its shader leaves its vertices where they are, so it casts (`CASTS_AS_PLACED` in plan.rs) */
const CASTS_AS_PLACED = 32;
/** how many times a material's numbers may move before it stops sharing the engine's materials (1 keeps static and
 *  one-off toggled materials shared while letting continuously animated effects update in-place from frame 2) */
const SHARED_CHANGES = 1;
const WHITE = new Color(1, 1, 1);
/** which of a look's own maps, as the engine takes them (`add_custom_material`'s `extra`), is its volume */
const EXTRA_VOLUME = 2;

/** Whether a map asks to be read clamped at its edges both ways (the engine has one sampler a material). */
const clampedAtEdges = (map: Texture | null): boolean =>
  !!map && map.wrapS === ClampToEdgeWrapping && map.wrapT === ClampToEdgeWrapping;

interface MaterialEntry {
  id: number; params: Float32Array; maps: Uint32Array; key: number; seen: number;
  /** the pictures `maps` named as last sent: an id the engine gives again names another */
  handed?: HandedAs;
  /** how often its numbers moved, and whether the engine's material is its own by now */
  changes: number; own: boolean;
  /** its own shader's numbers as last sent, and its volume */
  custom?: Float32Array;
  volume?: number;
  /** its look's own maps as last sent, and its every map's stamp added up then (`mapsStamp`) */
  extra?: Uint32Array;
  extraHanded?: HandedAs;
  mapsAt?: number;
  /** its version, maps and see-through kind as it was last described (`stillPlain`) */
  version?: number;
  textures?: (Texture | null | undefined)[];
  texturesAt?: number;
  kind?: number;
  /** unsubscribes `material.onDispose` once this dedicated engine material is dropped */
  dispose?: () => void;
}

export type AnyMaterial = Material & Partial<{
  /** lit on both sides as its front (a hair card's: `bothSidesOut` in entities/models/head.ts) */
  litBothSides: boolean;
  color: Color; map: Texture | null; roughness: number; metalness: number; emissive: Color;
  emissiveIntensity: number; emissiveMap: Texture | null; normalMap: Texture | null;
  normalScale: Vec2; roughnessMap: Texture | null; metalnessMap: Texture | null;
  isLitMaterial: boolean; isUnlitMaterial: boolean; isLookMaterial: boolean; alphaMap: Texture | null;
  flatShading: boolean; bumpMap: Texture | null; bumpScale: number;
  clearcoat: number; clearcoatRoughness: number;
  sheen: number; sheenColor: Color; sheenRoughness: number; sheenColorMap: Texture | null;
  seeThrough: unknown;
}>;

/** the name the engine's module of the looks joined is known by (a breakdown's rows: perf/gpuParts.ts) */
const JOINED_NAME = 'looks joined';

/** What a frame asked of the materials it drew, by look (a harness's: `lab perf`'s census). */
export interface MaterialsLooked {
  /** whether they're counted at all: a harness turns it on (in play every ask counted by name was a map's
   *  update or three, and a string made for its why) */
  on: boolean;
  /** the frame they were counted on */
  frame: number;
  /** asked whether they changed, and described again (their numbers or their fields read), by look or type */
  looked: Map<string, number>;
  described: Map<string, number>;
  /** why each look's material was described again: first seen, its maps moved, no test of its own, or moved */
  why: Map<string, number>;
}

export class Materials {
  private materials = new WeakMap<Material, MaterialEntry>();
  /** what the last frame asked of its materials (`MaterialsLooked`) */
  /** every material ever asked for its id, for the census's why (one asked again with no entry kept) */
  private everAsked = new WeakSet<Material>();
  readonly counted: MaterialsLooked = {
    on: false, frame: -1, looked: new Map(), described: new Map(), why: new Map(),
  };
  /** the engine's materials by what they hold: two of the game's that look alike are one there, and their meshes
   *  one draw call (each foe's pieces have materials of their own) */
  private shared = this.sharing();
  /** a shared look's engine material: its numbers past those that tell its materials apart, as last sent */
  private tails = new Map<number, Float32Array>();
  private shaders = new Map<string, number>();
  private volumes = new WeakMap<VolumeTexture, { id: number; version: number; cells: number }>();
  private forgetGen = 0;
  private scratchParams = new Float32Array(32);
  private scratchMaps = new Uint32Array(4);
  private scratchLook = new Float32Array(LOOK_FLOATS);
  /** a look's two maps, then its volume */
  private scratchExtra = new Uint32Array(5);

  constructor(private core: Core, private maps: Maps, private seeKinds: SeeKinds) {
    maps.dropped = (map) => this.shared.mapGone(map);
    this.joinLooks();
  }

  /** Every look's shader the game has (`RUST_SHADERS`) handed over and drawn by one module of the engine's (its
   *  `join_shaders`), each picked by its material: compiled once for them all, where a module each was compiled
   *  for each. Any met only as a material is made has a module of its own. */
  private joinLooks(): void {
    // Keep kit separate on both backends. The skinned and pooled hero shaders otherwise
    // compile the entire village too, and the village's layers compile the hero's kit.
    // WebGL2 also splits the effects: whole, FXC takes some 9 s over them (PATC-8TW2), and in parts
    // the driver compiles them side by side.
    const webgl = this.core.engine.backend() === 'webgl2';
    // The Crypt, Thornwood and swarms can wait for their first battle.
    // Their hooks otherwise get compiled in every layer of the village on a cold boot.
    for (const group of [undefined, 'effects', 'battle'] as const) {
      const ids = RUST_SHADERS
        .filter(shader => shader.name !== 'kit' && shader.group === group)
        .map((shader) => this.shaderIdOf(shader));
      if (webgl && group === 'effects') {
        for (let at = 0; at < ids.length; at += 6) {
          const joint = this.core.engine.join_shaders(Uint32Array.from(ids.slice(at, at + 6)));
          if (joint) this.shaders.set(`${JOINED_NAME}: effects ${at / 6}`, joint);
          this.core.freshViews();
        }
        continue;
      }
      const joint = this.core.engine.join_shaders(Uint32Array.from(ids));
      if (joint) this.shaders.set(`${JOINED_NAME}: ${group ?? 'the world\'s'}`, joint);
      this.core.freshViews();
    }
  }

  /** What's kept of the materials handed over forgotten: the next frame hands each over again. */
  forget(): void {
    this.forgetGen++;
    this.materials = new WeakMap();
    this.shared = this.sharing();
    this.tails = new Map();
    this.shaders = new Map();
    this.volumes = new WeakMap();
    this.joinLooks();
  }

  private sharing(): SharedMaterials {
    return new SharedMaterials((id) => this.drop(id));
  }

  /** The engine's material `id` dropped. */
  private drop(id: number): void {
    this.core.engine.drop_material(id);
    this.core.held.materials--;
    // (its id is another's next)
    this.tails.delete(id);
  }

  /** The engine's material `entry` was drawn with given up: its own dropped, a shared one left to the rest. */
  private giveUp({ id, own }: { id: number; own: boolean }): void {
    if (!id) return;
    if (own) this.drop(id);
    else this.shared.leave(id);
  }

  /** Its engine material given up when a `Material` is disposed of. */
  private bindDispose(material: Material, entry: MaterialEntry): void {
    if (entry.dispose) return;
    const gen = this.forgetGen, core = this.core;
    entry.dispose = material.onDispose(() => {
      if (this.forgetGen !== gen || core.tapeFrozen) return;
      const held = this.materials.get(material);
      if (!held) return;
      this.materials.delete(material);
      this.giveUp(held);
      held.dispose?.();
    });
  }

  /** `texture` handed to the engine now, ahead of the material that's drawn with it. */
  handOver(texture: Texture): void {
    this.maps.textureId(texture);
  }

  /** The pictures `material` is drawn with that the engine hasn't yet, for a hand-over that gives each a turn of its own
   *  (`Ahead.handOver`): not one cut out by an alpha map, which is joined with it as the material is made. */
  *toHandOver(material: AnyMaterial): Generator<Texture> {
    const look = lookOf(material) ?? kitLookOf(material);
    const own = [material.alphaMap ? (material.map ? null : material.alphaMap) : material.map,
      material.normalMap ?? material.bumpMap, material.roughnessMap ?? material.metalnessMap, material.emissiveMap];
    for (const map of [...own, ...(look?.maps ?? [])]) if (map && !this.maps.has(map)) yield map;
  }

  /** A material's numbers, maps and key written to the scratch arrays; false for one the engine can't draw. */
  private describe(material: AnyMaterial, look?: RustLook): number {
    // (a shader material is drawn by its look alone: unlit, white under whatever its look writes)
    if (!look && (!material.color || material.isLookMaterial)) return -1;
    const p = this.scratchParams, maps = this.scratchMaps, held = this.maps;
    const unlit = !!(material.isUnlitMaterial || material.isLookMaterial);
    const map = material.map ?? null;
    const tint = material.color ?? WHITE;
    p[0] = tint.r; p[1] = tint.g; p[2] = tint.b; p[3] = material.opacity;
    const glow = material.emissive, glowBy = material.emissiveIntensity ?? 1;
    p[4] = glow ? glow.r * glowBy : 0; p[5] = glow ? glow.g * glowBy : 0; p[6] = glow ? glow.b * glowBy : 0;
    p[7] = material.alphaTest;
    p[8] = material.roughness ?? (material.isLitMaterial ? 0.5 : 1);
    p[9] = material.metalness ?? 0;
    p[10] = material.normalScale?.x ?? 1;
    // (what the game dissolves where it hides the hero: core/seeThrough.ts marks it)
    // (or what its look fades with: a flame over a brazier, a gate's membrane)
    p[11] = this.seeKinds.kindFor(material, look?.fades);
    const placed = map ?? material.alphaMap ?? material.normalMap ?? null;
    p[12] = placed ? placed.repeat.x : 1; p[13] = placed ? placed.repeat.y : 1;
    p[14] = placed ? placed.offset.x : 0; p[15] = placed ? placed.offset.y : 0;
    const rough = material.roughnessMap ?? material.metalnessMap ?? null;
    // (an alpha map alone is handed over as it is and read as one by the shader, `flags.w`: every one the game
    // has. With a base map the two are joined on the page, their bytes read back, `cutOutId`)
    const alphaAlone = !!material.alphaMap && !map;
    if (alphaAlone) maps[0] = held.textureId(material.alphaMap);
    else maps[0] = material.alphaMap ? held.cutOutId(map, material.alphaMap) : held.textureId(map);
    // (a height map in the normal's slot where there's no normal map: fx/rubble.ts's stones, the hoard's pile)
    const bumped = !material.normalMap && !!material.bumpMap;
    maps[1] = held.textureId(material.normalMap ?? material.bumpMap ?? null);
    maps[2] = held.textureId(rough);
    maps[3] = held.textureId(material.emissiveMap);
    // (2: light added or laid over, shown only where the hero sees: no surface for the sight's fog to grey)
    const light = material.blending === AdditiveBlending
      || (material.blending === CustomBlending && material.blendSrc === OneFactor);
    // (4: lit on both sides as its front, a hair card's: `bothSidesOut` in entities/models/head.ts)
    // (8: skinned by dual quaternions, a hand's: entities/models/dualQuaternion.ts)
    p[16] = (unlit ? 1 : 0) + (light ? 2 : 0) + (material.litBothSides ? 4 : 0)
      + (isDualQuaternionSkinned(material) ? 8 : 0)
      // (16: shaded flat; 32: drawn a hair nearer, a mark laid on a floor, three's `polygonOffset` towards the
      // eye; 64: its sheen tinted by its base map; 128: the normal's slot holds a height map)
      + (material.flatShading ? 16 : 0)
      + (material.polygonOffset && material.polygonOffsetFactor < 0 ? 32 : 0)
      + (material.sheenColorMap && material.sheenColorMap === map ? 64 : 0)
      + (bumped ? 128 : 0)
      // (256: fades by its alpha where its kind is seen through; 512: its colour already multiplied by its alpha)
      + (look?.fades ? 256 : 0)
      + (material.blending === CustomBlending && material.blendSrc === OneFactor ? 512 : 0)
      // (1024: its maps read clamped at their edges, as its placed map's wraps ask: read repeated, a sheet cut in
      // panels drew its far edge along each panel's rim, a line over the village's map as it unfolded)
      + (TUNE.edgesClamped && clampedAtEdges(placed) ? 1024 : 0)
      // (2048: surface_hook samples its own warped/displaced maps, so skip pre-hook base/normal/ORM reads & TBN)
      + (look?.ownMaps ? 2048 : 0)
      + (look?.temporal ? 4096 : 0);
    // (a clear coat and its roughness, how much a height map bumps it; a cloth's sheen and its roughness)
    p[24] = material.clearcoat ?? 0; p[25] = material.clearcoatRoughness ?? 0;
    p[26] = bumped ? material.bumpScale ?? 1 : 0; p[27] = 0;
    const sheen = material.sheen ?? 0, sheenColor = material.sheenColor;
    p[28] = sheenColor ? sheenColor.r * sheen : 0; p[29] = sheenColor ? sheenColor.g * sheen : 0;
    p[30] = sheenColor ? sheenColor.b * sheen : 0; p[31] = material.sheenRoughness ?? 1;
    // (the most light it gives back, a painted sign's under the bloom; and an effect's light dimmed near the eye)
    const near = material.userData?.nearGlow ? NEAR_GLOW : null;
    p[20] = material.userData?.litMost ?? 0;
    p[21] = near ? near.ref : 0; p[22] = near ? near.pow : 0; p[23] = near ? near.min : 0;
    p[17] = material.vertexColors ? 1 : 0;
    p[18] = maps[1] ? 1 : 0;
    p[19] = (maps[2] ? 1 : 0) + (alphaAlone && maps[0] ? 2 : 0);
    // (3: its colour already multiplied by its alpha, the flames' light over what they hide)
    const multiplied = material.blending === CustomBlending && material.blendSrc === OneFactor;
    const blend = multiplied ? 3 : material.blending === AdditiveBlending ? 2 : material.transparent ? 1 : 0;
    const side = material.side === DoubleSide ? 1 : material.side === BackSide ? 2 : 0;
    // (what a column wears, its iron band and its capital, writes its depth whatever the game's own thinning
    // says: with none written, the shaft's ghost, drawn after, lay over its own band, from play "why the
    // stripes on columns disappear". Not the shaft: a flame behind it shows through its ghost)
    const see = (material as { seeThrough?: SeeThrough }).seeThrough;
    const worn = !!see?.reach && !!see.cover && !material.userData?.[COLUMN_SHAFT];
    return blend | (side << 2) | (material.depthWrite || worn ? 16 : 0);
  }

  /** The scratch maps as each was last given (`Maps.handedAs`), used only when hashing a shared material key. */
  private handedNow(): string {
    const m = this.scratchMaps, held = this.maps;
    return `${held.handedAs(m[0])},${held.handedAs(m[1])},${held.handedAs(m[2])},${held.handedAs(m[3])}`;
  }

  /** Whether the scratch maps name the pictures `kept` was last sent with. */
  private mapsAsSent(kept: MaterialEntry): boolean { return !!kept.handed?.same(this.scratchMaps, this.maps); }

  /** The engine's material for the numbers, maps and key in the scratch arrays: one for every material alike. */
  private sharedId(key: number): number {
    const core = this.core;
    // (its maps as each was last given, not their ids alone: a canvas written again after it was first drawn (the
    // house of records' plaques) is handed over again, its old picture dropped, and the engine can give the new one
    // the old one's id; by ids the signature matched the material made with the dropped picture, and drew it)
    const signature = `${key}|${this.handedNow()}|${this.scratchParams.join(',')}`;
    return this.shared.take(signature, this.scratchMaps, () => {
      core.held.materials++;
      core.stats.newMaterials++;
      core.freshViews();
      return core.engine.add_material(this.scratchParams, this.scratchMaps, key);
    });
  }

  /** A material's id, its numbers sent again if they moved since the last frame it was drawn in; 0: not drawn.
   *  A material alike another shares its engine material; one whose numbers keep moving (a glow that pulses) is
   *  given one of its own after `SHARED_CHANGES` moves, and written in place from then on. */
  materialId(material: AnyMaterial): number {
    const core = this.core, frame = core.frame;
    let entry = this.materials.get(material);
    if (entry && entry.seen === frame) return entry.id;
    const look = lookOf(material) ?? kitLookOf(material);
    const counting = this.counted.on;
    const firstAsk = counting && !this.everAsked.has(material);
    if (counting) this.everAsked.add(material);
    const name = look?.shader.name ?? material.type;
    this.count('looked', name, frame);
    // (not once a map of its own has changed, by its version or its picture's size: it's handed over again and its
    // old one dropped, and a look that stood still was never asked its maps again and kept drawing with it, the village's ground and its grass white with nothing to read; from play, "village loaded
    // with white ground", "same problem on desktop")
    const stamp = look ? this.lookMapsStamp(material, look, entry) : 0;
    const mapsKept = entry?.mapsAt === stamp || !TUNE.looksByMaps;
    if (TUNE.still && look?.moved && entry?.id && mapsKept && !look.moved(frame)) {
      entry.seen = frame;
      return entry.id;
    }
    if (look) {
      this.count('described', name, frame);
      if (counting) this.countWhy(material, name, entry, firstAsk, mapsKept, look, frame);
      const id = look.shared ? this.sharedLookId(material, look, entry) : this.lookId(material, look, entry);
      const now = this.materials.get(material);
      if (now) now.mapsAt = stamp;
      return id;
    }
    if (entry && this.stillPlain(material, entry)) {
      entry.seen = frame;
      return entry.id;
    }
    this.count('described', name, frame);
    if (this.counted.on) this.countPlainWhy(material, name, entry, frame);
    const key = this.describe(material);
    if (key < 0) {
      if (!entry) {
        entry = { id: 0, params: new Float32Array(0), maps: new Uint32Array(0), key: -1, seen: 0, changes: 0, own: false };
        this.materials.set(material, entry);
      }
      entry.seen = frame;
      return 0;
    }
    const p = this.scratchParams, maps = this.scratchMaps;
    if (!entry || !entry.id) {
      entry = {
        id: this.sharedId(key), params: p.slice(), maps: maps.slice(), key, seen: frame, changes: 0, own: false,
      };
      entry.handed = new HandedAs(entry.maps, this.maps);
      this.materials.set(material, entry);
      this.bindDispose(material, entry);
      this.keepPlain(material, entry);
      return entry.id;
    }
    entry.seen = frame;
    const kept = entry, before = { id: kept.id, own: kept.own };
    const sameMaps = kept.key === key && this.mapsAsSent(kept);
    let sameParams = true;
    const kp = kept.params;
    for (let i = 0; i < p.length; i++) {
      if (p[i] !== kp[i]) { sameParams = false; break; }
    }
    if (sameMaps && sameParams) {
      // (kept as described now: its version moved and it came out the same, and left as it was, `stillPlain` read
      // the old version for good and it was described again every frame, 32 of the crypt's a frame at wave 36)
      if (kept.version !== material.version) this.keepPlain(material, kept);
      return kept.id;
    }
    kept.changes++;
    if (!kept.own && kept.changes > SHARED_CHANGES) {
      kept.own = true;
      kept.id = core.engine.add_material(p, maps, key);
      this.giveUp(before);
      core.held.materials++;
      core.freshViews();
    } else if (!kept.own) {
      kept.id = this.sharedId(key);
      this.giveUp(before);
    } else if (sameMaps) {
      core.engine.set_material_params(kept.id, p);
    } else {
      core.engine.replace_material(kept.id, p, maps, key);
    }
    if (!sameMaps) {
      kept.maps.set(maps);
      kept.key = key;
      kept.handed!.keep(this.maps);
    }
    kept.params.set(p);
    this.keepPlain(material, kept);
    return kept.id;
  }

  /** Why a plain material was described again, counted with its name (`MaterialsLooked.why`). */
  private countPlainWhy(material: AnyMaterial, name: string, entry: MaterialEntry | undefined, frame: number): void {
    const why = !entry ? 'first seen' : !entry.id ? 'no engine id' : entry.version !== material.version ? 'its version'
      : !TUNE.still ? 'no test' : 'its maps or kind';
    this.count('why', `${name} ${why}${material.name ? ` (${material.name})` : ''}`, frame);
  }

  /** Why a look's material was described again, counted (`MaterialsLooked.why`). */
  private countWhy(
    material: AnyMaterial, name: string, entry: MaterialEntry | undefined, firstAsk: boolean, mapsKept: boolean,
    look: RustLook, frame: number,
  ): void {
    const why = !entry ? (firstAsk ? 'first seen' : 'kept no entry') : !entry.id ? 'no engine id'
      : !mapsKept ? 'its maps' : !look.moved || !TUNE.still ? 'no test' : 'moved';
    this.count('why', `${name} ${why}${firstAsk && material.name ? ` (${material.name})` : ''}`, frame);
  }

  /** One more material `how` on `frame` by its look `name` (`counted`), while a harness counts. */
  private count(how: 'looked' | 'described' | 'why', name: string, frame: number): void {
    const counted = this.counted;
    if (!counted.on) return;
    if (counted.frame !== frame) {
      counted.frame = frame;
      counted.looked.clear();
      counted.described.clear();
      counted.why.clear();
    }
    const counts = counted[how];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }

  /**
   * Whether a plain material drawn before is as it was described: its version (every field that changes how it's
   * drawn moves it, a map swapped among them), its maps' own stamps and its see-through kind the same. Its fields are
   * accessors, and every material described again every frame was a fifth of a slowed CPU's wave 36 (`lab perf
   * --wave 36 --throttle 4 --profile=materialId`). `TUNE.still` off describes each every frame, to compare.
   */
  private stillPlain(material: AnyMaterial, entry: MaterialEntry): boolean {
    if (!TUNE.still || !entry.id || entry.version !== material.version || !entry.textures) return false;
    if (entry.kind !== this.seeKinds.kindFor(material)) return false;
    let stamp = 0;
    for (const texture of entry.textures) stamp += mapStamp(texture);
    return stamp === entry.texturesAt;
  }

  /**
   * A look's material described into the scratch arrays (`describe`), or what it was described as last where it's
   * as it was then (`stillPlain`): a foe's look moves every frame its fur sways or its gear glows, and each move
   * described its material again, field by field.
   */
  private describedNow(material: AnyMaterial, look: RustLook, entry: MaterialEntry | undefined): number {
    if (!entry || !this.stillPlain(material, entry)) return this.describe(material, look);
    this.scratchMaps.set(entry.maps);
    // (one of its pictures let go since, its number another picture's now: handed over again)
    if (!this.mapsAsSent(entry)) return this.describe(material, look);
    this.scratchParams.set(entry.params);
    return entry.key & ~CASTS_AS_PLACED;
  }

  /** A look's every map's stamp added up (`mapsStamp`): its material's maps read from the list kept as it was last
   *  described where its version stands (each map field is an accessor, and a wave's foes read seven each a frame). */
  private lookMapsStamp(material: AnyMaterial, look: RustLook, entry: MaterialEntry | undefined): number {
    if (!entry?.textures || entry.version !== material.version) return mapsStamp(material, look);
    let sum = 0;
    for (const texture of entry.textures) sum += mapStamp(texture);
    return sum + ownMapsStamp(look);
  }

  /** What `stillPlain` compares a plain material by, kept as it's described (reuses `entry.textures` in-place). */
  private keepPlain(material: AnyMaterial, entry: MaterialEntry): void {
    const textures = entry.textures ?? (entry.textures = new Array(7));
    textures[0] = material.map;
    textures[1] = material.alphaMap;
    textures[2] = material.normalMap;
    textures[3] = material.bumpMap;
    textures[4] = material.roughnessMap;
    textures[5] = material.metalnessMap;
    textures[6] = material.emissiveMap;
    let stamp = 0;
    for (let i = 0; i < 7; i++) stamp += mapStamp(textures[i]);
    entry.version = material.version;
    entry.texturesAt = stamp;
    entry.kind = this.seeKinds.kindFor(material);
  }

  /** The page's shaders' names by the ids the engine gave them (a breakdown's rows: perf/gpuParts.ts). */
  shaderNames(): Map<number, string> {
    return new Map([...this.shaders].map(([name, id]) => [id, name]));
  }

  /** A look's shader's id, handed over the first time it's asked for. */
  private shaderId(look: RustLook): number {
    return this.shaderIdOf(look.shader);
  }

  /** A shader of the page's by its name, handed over the first time it's asked for. */
  private shaderIdOf(shader: RustShader): number {
    let id = this.shaders.get(shader.name);
    if (id === undefined) {
      const hooks = this.core.engine.backend() === 'webgl2' ? noiseWgslForWebgl(shader.hooks) : shader.hooks;
      id = this.core.engine.add_shader(hooks);
      // (one first met once the loading screens are done with: its pipelines compile as the player plays)
      if (PIPELINES.waitLeft === Infinity) {
        PIPELINES.notes.push([Math.round(performance.now()), `(a shader first met in play: ${shader.name})`]);
      }
      this.shaders.set(shader.name, id);
      this.core.freshViews();
    }
    return id;
  }

  /** The version of `volume` the engine holds (a harness's: `lab village --only firesStillInFog`); -1 for none. */
  volumeHeld(volume: VolumeTexture): number { return this.volumes.get(volume)?.version ?? -1; }

  /** A volume's id, its cells sent again as its version moves on (a new one made when its size does). */
  private volumeId(volume: VolumeTexture | undefined): number {
    if (!volume) return 0;
    const core = this.core;
    const { data, width, height, depth } = volume.image as { data: Uint8Array; width: number; height: number; depth: number };
    const entry = this.volumes.get(volume);
    if (entry && entry.version === volume.version) return entry.id;
    if (!(data instanceof Uint8Array) || data.length !== width * height * depth) return 0;
    if (entry && entry.cells === data.length) {
      core.engine.set_volume(entry.id, data);
      entry.version = volume.version;
      return entry.id;
    }
    const id = core.engine.add_volume(width, height, depth, data);
    this.volumes.set(volume, { id, version: volume.version, cells: data.length });
    core.freshViews();
    return id;
  }

  /** The engine's material for a look's shader, the numbers, maps and key in the scratch arrays: made the first time
   *  they're met, one for every material alike. */
  private sharedLook(look: RustLook, key: number): number {
    const core = this.core, p = this.scratchParams, maps = this.scratchMaps;
    const numbers = this.scratchLook.subarray(0, look.shared);
    // (its maps as each was last given, as `sharedId`'s: a hero drawn while a worker still painted his face was handed
    // over with a blank one, and the painted one, given the blank's number, matched the material made with it: his face
    // stayed dark and flat till the page was loaded again; from play, "like he became a ghoul or something")
    const signature = `${look.shader.name}|${key}|${this.handedNow()}|${p.join(',')}|${numbers.join(',')}`;
    return this.shared.take(signature, maps, () => {
      this.scratchExtra.fill(0);
      core.held.materials++;
      core.stats.newMaterials++;
      core.freshViews();
      return core.engine.add_custom_material(this.shaderId(look), p, maps, key, this.scratchLook, this.scratchExtra);
    });
  }

  /** A material whose look is shared (`RustLook.shared`): the engine's material for what it holds now, as a plain
   *  material's is (`materialId`); one whose numbers keep moving (a foe dissolving) gets its own after
   *  `SHARED_CHANGES` moves, written in place from then on. Such a look has no maps or volume of its own. */
  private sharedLookId(material: AnyMaterial, look: RustLook, entry: MaterialEntry | undefined): number {
    const core = this.core, frame = core.frame;
    const described = this.describedNow(material, look, entry);
    if (described < 0) return 0;
    const key = described | (look.casts ? CASTS_AS_PLACED : 0);
    const p = this.scratchParams, maps = this.scratchMaps, numbers = this.scratchLook;
    // (only the numbers that tell two apart are written and read: a foe's every piece comes through here a frame)
    const count = look.shared!;
    numbers.fill(0, 0, count);
    look.numbers(numbers);
    if (!entry) {
      entry = {
        id: this.sharedLook(look, key), params: p.slice(), maps: maps.slice(), key, seen: frame, changes: 0, own: false,
        custom: numbers.slice(0, count),
      };
      entry.handed = new HandedAs(entry.maps, this.maps);
      this.materials.set(material, entry);
      this.bindDispose(material, entry);
      this.keepPlain(material, entry);
      return entry.id;
    }
    entry.seen = frame;
    const kept = entry, sent = entry.custom!, before = { id: kept.id, own: kept.own };
    const sameMaps = kept.key === key && this.mapsAsSent(kept);
    let sameParams = true;
    const kp = kept.params;
    for (let i = 0; i < p.length; i++) if (p[i] !== kp[i]) { sameParams = false; break; }
    let sameNumbers = true;
    for (let index = 0; index < count; index++) {
      if (numbers[index] !== sent[index]) { sameNumbers = false; break; }
    }
    if (sameMaps && sameParams && sameNumbers) {
      this.sendTail(kept.id, look);
      if (kept.version !== material.version) this.keepPlain(material, kept);
      return kept.id;
    }
    kept.changes++;
    if (!kept.own && kept.changes > SHARED_CHANGES && sameMaps) {
      kept.own = true;
      this.scratchExtra.fill(0);
      kept.id = core.engine.add_custom_material(this.shaderId(look), p, maps, key, numbers, this.scratchExtra);
      this.giveUp(before);
      core.held.materials++;
      core.freshViews();
    } else if (!kept.own || !sameMaps) {
      kept.own = false;
      kept.id = this.sharedLook(look, key);
      this.giveUp(before);
    } else {
      if (!sameParams) core.engine.set_material_params(kept.id, p);
      if (!sameNumbers) core.engine.set_material_custom(kept.id, numbers);
    }
    kept.maps.set(maps);
    kept.handed!.keep(this.maps);
    kept.params.set(p);
    sent.set(numbers.subarray(0, count));
    kept.key = key;
    this.keepPlain(material, kept);
    this.sendTail(kept.id, look);
    return kept.id;
  }

  /**
   * A shared look's numbers past those that tell its materials apart (`RustLook.numbersUsed`: the glow's clock, shape
   * and strength, the fur's clock), sent to the engine's material `id` when they've moved since it was last sent or
   * made, from the scratch numbers just written. Compared with the first `shared` alone, they were written once, as
   * the material was made: the gear's glow stood still, and Settings' Gear glow off left it drawn (`lab glowcost`).
   */
  private sendTail(id: number, look: RustLook): void {
    const from = look.shared!;
    const to = look.numbersUsed ?? from;
    if (to <= from) return;
    const numbers = this.scratchLook;
    const sent = this.tails.get(id);
    if (!sent) {
      // (just made: made with these)
      this.tails.set(id, numbers.slice(from, to));
      return;
    }
    let same = true;
    for (let index = from; index < to; index++) {
      if (numbers[index] !== sent[index - from]) { same = false; break; }
    }
    if (same) return;
    this.core.engine.set_material_custom(id, numbers);
    sent.set(numbers.subarray(from, to));
  }

  /** A material with a look of its own: an engine material to itself, its shader's numbers sent as they move. */
  private lookId(material: AnyMaterial, look: RustLook, entry: MaterialEntry | undefined): number {
    const core = this.core, held = this.maps;
    const described = this.describedNow(material, look, entry);
    if (described < 0) return 0;
    const key = described | (look.casts ? CASTS_AS_PLACED : 0);
    const p = this.scratchParams, maps = this.scratchMaps, numbers = this.scratchLook;
    const used = look.numbersUsed ?? LOOK_FLOATS;
    numbers.fill(0, 0, used);
    look.numbers(numbers);
    const volume = this.volumeId(look.volume?.());
    const extra = this.scratchExtra;
    // (its own maps asked after every frame, not as it's first met alone: the game hands a map out blank while a
    // worker makes it, and a look met before its maps had come drew with the blanks for good, the village's ground,
    // its paving and its grass white; from play, "village loaded with white ground", "same problem on desktop")
    const held0 = entry;
    const asked = !held0 || !!TUNE.looksByMaps;
    if (asked) {
      extra[0] = held.textureId(look.maps?.[0]);
      extra[1] = held.textureId(look.maps?.[1]);
      extra[2] = volume;
      extra[3] = held.textureId(look.maps?.[2]);
      extra[4] = held.textureId(look.maps?.[3]);
    }
    // (a volume made anew, a loop baked since, or a map handed over again, under another id or its old one: the
    // material made again round it)
    const sameMaps = !held0 || !asked || (this.mapsAsSent(held0) && !!held0.extraHanded?.same(extra, held));
    if (entry && (entry.volume !== volume || !sameMaps)) {
      entry.dispose?.();
      this.giveUp(entry);
      entry = undefined;
    }
    if (!entry) {
      if (used < LOOK_FLOATS) numbers.fill(0, used);
      const id = core.engine.add_custom_material(this.shaderId(look), p, maps, key, numbers, extra);
      entry = {
        id, params: p.slice(), maps: maps.slice(), key, seen: core.frame, changes: 0, own: true,
        custom: numbers.slice(0, used), volume, extra: extra.slice(),
      };
      entry.handed = new HandedAs(entry.maps, held);
      entry.extraHanded = new HandedAs(entry.extra!, held, EXTRA_VOLUME);
      this.materials.set(material, entry);
      this.bindDispose(material, entry);
      this.keepPlain(material, entry);
      core.held.materials++;
      core.stats.newMaterials++;
      core.freshViews();
      return id;
    }
    entry.seen = core.frame;
    const kept = entry, sent = entry.custom!;
    let paramsDiff = false;
    const kp = kept.params;
    for (let i = 0; i < p.length; i++) if (p[i] !== kp[i]) { paramsDiff = true; break; }
    if (paramsDiff) {
      core.engine.set_material_params(kept.id, p);
      kp.set(p);
    }
    if (kept.version !== material.version) this.keepPlain(material, kept);
    let numbersDiff = false;
    for (let i = 0; i < used; i++) if (numbers[i] !== sent[i]) { numbersDiff = true; break; }
    if (numbersDiff) {
      if (used < LOOK_FLOATS) numbers.fill(0, used);
      core.engine.set_material_custom(kept.id, numbers);
      sent.set(numbers.subarray(0, used));
    }
    return kept.id;
  }
}

/** A material's every map's stamp added up (`mapStamp`), its look's own maps with them: moved when any of them
 *  would be handed to the engine again. */
function mapsStamp(material: AnyMaterial, look: RustLook): number {
  let sum = mapStamp(material.map) + mapStamp(material.alphaMap) + mapStamp(material.normalMap) + mapStamp(material.bumpMap)
    + mapStamp(material.roughnessMap) + mapStamp(material.metalnessMap) + mapStamp(material.emissiveMap);
  return sum + ownMapsStamp(look);
}

/** A look's own maps' stamps, and its volume's: the fires' loop is decoded into its volume frame by frame, its moment
 *  the flames' own numbers (`ownNumbers.ts`), so the look's numbers stand still. Its volume left out of the stamp, it
 *  was never asked for again and every fire stood at the two frames it held (from play, "flame frozen between like 2
 *  frames", "all flames in village broken"). */
function ownMapsStamp(look: RustLook): number {
  let sum = TUNE.volumeStamp ? mapStamp(look.volume?.()) : 0;
  const own = look.maps;
  if (own) for (let slot = 0; slot < own.length; slot++) sum += mapStamp(own[slot]);
  return sum;
}
