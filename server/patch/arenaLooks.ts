// What an arena and its foes wear, with nothing to draw: their painted maps,
// the trees' simple shapes, the colour a hero picks. The game's own modules are typed here, so a new export asked for
// by the fight fails the build until it's answered.
import { DataTexture, Texture, Vec2 } from '../../src/engine/api/index.ts';
import type * as Textures from '../../src/core/textures';
import type * as Colours from '../../src/data/heroColours';
import type * as Noise from '../../src/engine/looks/noiseTable';
import type * as Trees from '../../src/world/simpleTrees';
import type * as Foliage from '../../src/world/foliage';

const skip = () => undefined;

// --- the painted maps (core/textures.ts) ---------------------------------------------------------------------------

type Canvas = HTMLCanvasElement;
/** Answers every stroke of a brush, and every question of one with itself. */
const brush: unknown = new Proxy(() => brush, { get: () => brush, set: () => true });
const canvas = { width: 1, height: 1, getContext: () => brush } as unknown as Canvas;
const painted = { albedo: canvas, normal: canvas, rough: canvas };
const recipe = () => painted;

export const canvasOf: typeof Textures.canvasOf = () => canvas;
export const ctx2d: typeof Textures.ctx2d = () => brush as CanvasRenderingContext2D;
export const readCtx2d = ctx2d;
// (a texture of its own each time: a prop may set how its own repeats)
const texture = () => new Texture() as ReturnType<typeof Textures.toTexture>;
export const toTexture: typeof Textures.toTexture = texture;
export const textureFromCanvas: typeof Textures.textureFromCanvas = texture;
export const bannerCloth: typeof Textures.bannerCloth = texture;
export const radialBand: typeof Textures.radialBand = texture;
export const radialDecal: typeof Textures.radialDecal = texture;
export const runeCircle: typeof Textures.runeCircle = texture;
export const veins: typeof Textures.veins = texture;
export const readyMap: typeof Textures.readyMap = () => Promise.resolve();
export const pbrMaterialMaps: typeof Textures.pbrMaterialMaps = () =>
  ({ map: texture(), normalMap: texture(), roughnessMap: texture(), normalScale: new Vec2(1, 1) });

export const ashlar: typeof Textures.ashlar = recipe;
export const bark: typeof Textures.bark = recipe;
export const bowWood: typeof Textures.bowWood = recipe;
export const burlap: typeof Textures.burlap = recipe;
export const charcoal: typeof Textures.charcoal = recipe;
export const cobblestone: typeof Textures.cobblestone = recipe;
export const driedHide: typeof Textures.driedHide = recipe;
export const flagstone: typeof Textures.flagstone = recipe;
export const forestFloor: typeof Textures.forestFloor = recipe;
export const granite: typeof Textures.granite = recipe;
export const grunge: typeof Textures.grunge = recipe;
export const hammered: typeof Textures.hammered = recipe;
export const herringbone: typeof Textures.herringbone = recipe;
export const lavaCrust: typeof Textures.lavaCrust = recipe;
export const leather: typeof Textures.leather = recipe;
export const limestone: typeof Textures.limestone = recipe;
export const marble: typeof Textures.marble = recipe;
export const moonWing: typeof Textures.moonWing = recipe;
export const moss: typeof Textures.moss = recipe;
export const needles: typeof Textures.needles = recipe;
export const rock: typeof Textures.rock = recipe;
export const rootWood: typeof Textures.rootWood = recipe;
export const skin: typeof Textures.skin = recipe;
export const slate: typeof Textures.slate = recipe;
export const soil: typeof Textures.soil = recipe;
export const wood: typeof Textures.wood = recipe;

export const noiseTable: typeof Noise.noiseTable = () => new DataTexture(new Uint8Array(4), 1, 1);
export const noiseWgsl: typeof Noise.noiseWgsl = () => '';

// --- the trees ---------------------------------------------------------------------------------------

export const simpleTree: typeof Trees.simpleTree = skip;
export const leafClusterTexture: typeof Foliage.leafClusterTexture = texture;
export const leafTexture: typeof Foliage.leafTexture = texture;

export const heroColour: typeof Colours.heroColour = () => null;
