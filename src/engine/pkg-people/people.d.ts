/* tslint:disable */
/* eslint-disable */

/**
 * One person's face, from moment to moment.
 */
export class ActingFace {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The face `dt` seconds on: how much of each of `face_moves`, how far its mouth is open (what `face_numbers`
     * takes: up to 1.6 for a vowel said out loud), its lids as asked, and how
     * far a blink has them shut.
     */
    frame(dt: number): Float32Array;
    /**
     * The expression it goes to: how much of each of `face_moves` (0 to 1.5), how far its lips are parted (0 to 1), its
     * lids lowered (over 0) or raised (-1 to 1). Asked for again, it changes nothing.
     */
    look(amounts: Float32Array | number[], open: number, lids: number): void;
    /**
     * `seed` gives a face its own ways; `pace` is how quick it is, 1 as most are.
     */
    constructor(seed: number, pace: number);
    /**
     * There at once, for a picture.
     */
    settle(): void;
    /**
     * What it says now (`SpokenLine.at`; nothing, with none), and how far a vowel leant on lifts its brows, or lowers
     * them under 0.
     */
    speak(mouth: Float32Array | number[], accent: number): void;
}

/**
 * The shape every grown body is made from.
 */
export class BodyShape {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * An outfit cut on its own body, but for what `told` says of it (`Outfit::told`): gloves off, a coat of another colour.
     */
    cut(bytes: Uint8Array | number[], told: string): CutOutfit;
    /**
     * Clothes on any body. `ask`: sex (0 a woman to 1 a man), age (years, 25 to 90), height (m), then weight, muscle and
     * proportions (0 to 1, 0.5 usual; muscle to 1.6 and weight to 3), and the shares of African, Asian and European; what is left out is usual.
     */
    dress(bytes: Uint8Array | number[], level: number, ask: Float64Array | number[]): DressedPerson;
    constructor(bytes: Uint8Array | number[]);
    /**
     * Whatever someone wears: a file of clothes already cut, or an outfit (its file, or its settings alone as text) that
     * is cut here. `ask` as `dress` has it, or empty for the body it is told for.
     */
    wear(bytes: Uint8Array | number[], level: number, ask: Float64Array | number[]): DressedPerson;
}

/**
 * An outfit already cut, which is most of the work: to be sewn in each fineness it is seen in.
 */
export class CutOutfit {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    sewn(level: number): DressedPerson;
}

/**
 * What someone wears and their hands, at one detail. Each part's arrays are taken once: they are moved out.
 */
export class DressedPerson {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * How far out (radians) their arms must hang to clear their hips.
     */
    arms_out(): number;
    /**
     * Each joint's inverse from there, 16 numbers, column by column.
     */
    inverses(): Float32Array;
    /**
     * The joints' names, in the order the parts are bound to them.
     */
    joints(): string[];
    /**
     * 2 clothes, 3 shoes, 9 skin.
     */
    kind(part: number): number;
    map_side(part: number): number;
    /**
     * The numbers of a part's material.
     */
    material(part: number): Float32Array;
    /**
     * Their throat joined to `grown`, their own head, whose neck's foot is bent to it: before either's skin is taken. How
     * many points met.
     */
    meet(base: PeopleBase, grown: GrownPerson): number;
    constructor(bytes: Uint8Array | number[], level: number);
    /**
     * Each joint's parent among them, or -1.
     */
    parents(): Int32Array;
    parts(): number;
    /**
     * Where each joint is in a figure standing with arms and legs straight down, nothing turned: x, y and z.
     */
    rest(): Float32Array;
    /**
     * A forearm's turn shared along it, by the joints `StoodPerson` gives past the cells' own. Once, before
     * `take_joints` and `take_weights`; a page that stands its people itself leaves it.
     */
    share_twist(): void;
    stand(): Float32Array;
    /**
     * `kind` 0 the places, 1 the normals, 2 the colours (four a point), 3 where on its map a point lies.
     */
    take(part: number, kind: number): Float32Array;
    /**
     * What `HangingCloth` is made from; empty where nothing hangs.
     */
    take_cloth(): Float32Array;
    take_indices(part: number): Uint32Array;
    take_joints(part: number): Uint16Array;
    take_map(part: number): Uint8Array;
    take_weights(part: number): Float32Array;
}

/**
 * One person at one detail. Each part's arrays are taken once: they are moved out.
 */
export class GrownPerson {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The skin's points round the foot of the neck, to tuck into a collar: the same at every level, so one grown
     * far answers for them all.
     */
    foot(): Uint32Array;
    /**
     * How far each point of a part goes with the head, where it is hair long enough to lie on the back (the rest of it
     * goes with the back); empty for any other part, which goes with the head alone.
     */
    hangs(part: number): Float32Array;
    /**
     * 1 skin, 4 hair, 6 teeth, gums and tongue, 7 eye, 8 frame, 10 clear lens (blended by its alpha).
     */
    kind(part: number): number;
    /**
     * A part's material's key, and the first of its flags.
     */
    look(part: number): Uint32Array;
    /**
     * The numbers of a part's material; `head_bone` is the head's place among the skin's bones, from 1 (0: none).
     */
    material(part: number, head_bone: number): Float32Array;
    /**
     * The figure's height, where the head turns, the eyes' height and depth, and the lower lip's height.
     */
    measures(): Float64Array;
    parts(): number;
    /**
     * Every part but the skin cut to at most `most` points, before any is taken. Which part each of the parts there are
     * now was before: those of one are drawn alike.
     */
    split(most: number): Uint32Array;
    /**
     * `kind` 0 the places, 1 the normals, 2 the colours (four a point), 3 the masks (two a point).
     */
    take(part: number, kind: number): Float32Array;
    take_indices(part: number): Uint32Array;
    /**
     * The skin tucked into a collar, for a body with a chest, a neck and a head joint: before its arrays are taken.
     * `collar` is the points of what is worn round the neck, in the chest's frame, `neck` the neck's joint there, and
     * `on_chest` (16 numbers) takes the skin's space to that frame, all as the body stands straight. The skin's bones
     * are then chest, neck and head, so `material`'s `head_bone` is 3.
     */
    tuck(base: PeopleBase, collar: Float32Array | number[], neck: Float32Array | number[], on_chest: Float32Array | number[]): TuckedSkin;
}

/**
 * What of one wearer's clothes hangs, as it moves.
 */
export class HangingCloth {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The hanging cells' bones for a frame, 16 numbers each, to follow the joints' own in the skin. `stands` is the
     * figure's matrix in the world, `bones` each joint's from there with its inverse bind on (what the skin draws with),
     * `time` in seconds; `near` 1 swings it, 0 leaves it to the legs and lets the swing go, half a second later. Empty for too few bones.
     */
    bones(time: number, stands: Float32Array | number[], bones: Float32Array | number[], near: number): Float32Array;
    constructor(cloth: Float32Array | number[]);
    /**
     * The wind (m/s) and how high the ground is, in the world.
     */
    set_around(wind_x: number, wind_y: number, wind_z: number, ground: number): void;
    /**
     * The seat under them: the middle of its top in the world, its turn about y, its half width and half depth (0 for
     * none).
     */
    set_seat(x: number, y: number, z: number, turn: number, half_width: number, half_depth: number): void;
}

/**
 * The head everyone shares.
 */
export class PeopleBase {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * How far each of the skin's points goes with the head's bone (0 to 1), and its number in the whole figure. The finest
     * skin's: a coarser one has the first of them alone.
     */
    follow(): Float32Array;
    grow(bytes: Uint8Array | number[], level: number): GrownPerson;
    /**
     * The same in what they wear, before anything is taken from it: long hair lies on it.
     */
    grow_in(bytes: Uint8Array | number[], level: number, worn: DressedPerson): GrownPerson;
    ids(): Uint32Array;
    /**
     * How the faces of whoever is grown from now on move (`people.face.bin`): one table for everyone, a texture
     * `face_wide` texels across, four bytes each, plain numbers (not sRGB), as the second map of skin and hair.
     */
    learn(bytes: Uint8Array | number[]): void;
    constructor(bytes: Uint8Array | number[]);
    take_face(): Uint8Array;
}

/**
 * A line someone says, as its mouth goes through it.
 */
export class SpokenLine {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * The mouth so many seconds in, as `mouth_parts` names it; shut before the line and after.
     */
    at(seconds: number): Float32Array;
    long(): number;
    constructor(track: string);
    /**
     * When each word begins (s).
     */
    words(): Float32Array;
}

export class StoodPerson {
    free(): void;
    [Symbol.dispose](): void;
    bones(): number;
    /**
     * `rig`: 16 numbers a joint of `rig_joints`, in the world; `stands` the rig's root's. Empty for any other count.
     */
    frame(rig: Float32Array | number[], stands: Float32Array | number[], time: number, near: number): Float32Array;
    /**
     * `DressedPerson.take_cloth()`'s numbers; none is nothing hung.
     */
    hang(cloth: Float32Array | number[]): void;
    /**
     * Where the head's joint stood in the last `frame`, 16 numbers, before `stands` and `size`.
     */
    head(): Float32Array;
    /**
     * How large the head is worn on it (1 as it was grown; an outfit's `head`).
     */
    head_size(size: number): void;
    constructor(stand: Float32Array | number[], measures: Float32Array | number[]);
    /**
     * `HangingCloth`'s.
     */
    set_around(wind_x: number, wind_y: number, wind_z: number, ground: number): void;
    /**
     * `HangingCloth`'s.
     */
    set_seat(x: number, y: number, z: number, turn: number, half_width: number, half_depth: number): void;
    /**
     * How large this body is on the rig.
     */
    size(): number;
}

/**
 * Each array is taken once.
 */
export class TuckedSkin {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Four a point: 0 the chest, 1 the neck, 2 the head.
     */
    take_joints(): Uint16Array;
    take_normals(): Float32Array;
    take_positions(): Float32Array;
    take_weights(): Float32Array;
}

/**
 * An eye's own eight numbers: a face's, and how far it is turned (radians) to its left and down.
 */
export function eye_numbers(open: number, blink: number, amounts: Float32Array | number[], left: number, down: number): Float32Array;

/**
 * What may be asked of a face, in the order `face_numbers` takes them.
 */
export function face_moves(): string[];

/**
 * A face's own eight numbers a frame: how far the mouth is open and the lids are shut (0 to 1), and how much of each
 * of `face_moves` (0 to 1.5). The fourth, seventh and eighth are hair's and the eyes' own (`people_look`).
 */
export function face_numbers(open: number, blink: number, amounts: Float32Array | number[]): Float32Array;

export function face_wide(): number;

/**
 * A hair part's `indices` without the triangles that have a point `held` (not 0, a byte a point) by a hat.
 */
export function hair_under(indices: Uint32Array | number[], held: Uint8Array | number[]): Uint32Array;

/**
 * What each number of a mouth is, by its place: `SpokenLine.at` gives them, `ActingFace.speak` takes them.
 */
export function mouth_parts(): string[];

/**
 * What each number a part's `kind` may be is, by its place; an empty one is no kind.
 */
export function people_kinds(): string[];

/**
 * The detail (0 the nearest) someone is drawn in where a metre of them is `pixels` across: of those `ready` (a bit
 * each, 1 the nearest), and the one they are `shown` in now (-1: none) kept till a finer one is a tenth larger than it
 * asks. -1 while none is ready.
 */
export function people_level(pixels: number, shown: number, ready: number): number;

/**
 * The hooks everyone is drawn by, every kind of part in one: 4 s of a browser's compiling for each pipeline of it.
 */
export function people_look(): string;

/**
 * Which shader a kind of part is drawn by (`people_look_of`): some share one.
 */
export function people_look_group(kind: number): number;

/**
 * The hooks for the kinds of one group alone, `add_shader`'s: 0.4 to 0.9 s each, side by side.
 */
export function people_look_of(group: number): string;

/**
 * A person's skin as a square RGBA map.
 */
export function person_marks(bytes: Uint8Array | number[], level: number): Uint8Array;

/**
 * The rig's joints in the order `StoodPerson.frame` takes them, by what they are called here.
 */
export function rig_joints(): string[];

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_actingface_free: (a: number, b: number) => void;
    readonly __wbg_bodyshape_free: (a: number, b: number) => void;
    readonly __wbg_cutoutfit_free: (a: number, b: number) => void;
    readonly __wbg_dressedperson_free: (a: number, b: number) => void;
    readonly __wbg_grownperson_free: (a: number, b: number) => void;
    readonly __wbg_hangingcloth_free: (a: number, b: number) => void;
    readonly __wbg_peoplebase_free: (a: number, b: number) => void;
    readonly __wbg_spokenline_free: (a: number, b: number) => void;
    readonly __wbg_stoodperson_free: (a: number, b: number) => void;
    readonly __wbg_tuckedskin_free: (a: number, b: number) => void;
    readonly actingface_frame: (a: number, b: number, c: number) => void;
    readonly actingface_look: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly actingface_new: (a: number, b: number) => number;
    readonly actingface_settle: (a: number) => void;
    readonly actingface_speak: (a: number, b: number, c: number, d: number) => void;
    readonly bodyshape_cut: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly bodyshape_dress: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly bodyshape_new: (a: number, b: number, c: number) => void;
    readonly bodyshape_wear: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly cutoutfit_sewn: (a: number, b: number) => number;
    readonly dressedperson_arms_out: (a: number) => number;
    readonly dressedperson_inverses: (a: number, b: number) => void;
    readonly dressedperson_joints: (a: number, b: number) => void;
    readonly dressedperson_kind: (a: number, b: number) => number;
    readonly dressedperson_map_side: (a: number, b: number) => number;
    readonly dressedperson_material: (a: number, b: number, c: number) => void;
    readonly dressedperson_meet: (a: number, b: number, c: number) => number;
    readonly dressedperson_new: (a: number, b: number, c: number, d: number) => void;
    readonly dressedperson_parents: (a: number, b: number) => void;
    readonly dressedperson_parts: (a: number) => number;
    readonly dressedperson_rest: (a: number, b: number) => void;
    readonly dressedperson_share_twist: (a: number) => void;
    readonly dressedperson_stand: (a: number, b: number) => void;
    readonly dressedperson_take: (a: number, b: number, c: number, d: number) => void;
    readonly dressedperson_take_cloth: (a: number, b: number) => void;
    readonly dressedperson_take_indices: (a: number, b: number, c: number) => void;
    readonly dressedperson_take_joints: (a: number, b: number, c: number) => void;
    readonly dressedperson_take_map: (a: number, b: number, c: number) => void;
    readonly dressedperson_take_weights: (a: number, b: number, c: number) => void;
    readonly eye_numbers: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly face_moves: (a: number) => void;
    readonly face_numbers: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly face_wide: () => number;
    readonly grownperson_foot: (a: number, b: number) => void;
    readonly grownperson_hangs: (a: number, b: number, c: number) => void;
    readonly grownperson_kind: (a: number, b: number) => number;
    readonly grownperson_look: (a: number, b: number, c: number) => void;
    readonly grownperson_material: (a: number, b: number, c: number, d: number) => void;
    readonly grownperson_measures: (a: number, b: number) => void;
    readonly grownperson_parts: (a: number) => number;
    readonly grownperson_split: (a: number, b: number, c: number) => void;
    readonly grownperson_take: (a: number, b: number, c: number, d: number) => void;
    readonly grownperson_take_indices: (a: number, b: number, c: number) => void;
    readonly grownperson_tuck: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly hair_under: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly hangingcloth_bones: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly hangingcloth_new: (a: number, b: number, c: number) => void;
    readonly hangingcloth_set_around: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly hangingcloth_set_seat: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly mouth_parts: (a: number) => void;
    readonly people_kinds: (a: number) => void;
    readonly people_level: (a: number, b: number, c: number) => number;
    readonly people_look: (a: number) => void;
    readonly people_look_group: (a: number) => number;
    readonly people_look_of: (a: number, b: number) => void;
    readonly peoplebase_follow: (a: number, b: number) => void;
    readonly peoplebase_grow: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly peoplebase_grow_in: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly peoplebase_ids: (a: number, b: number) => void;
    readonly peoplebase_learn: (a: number, b: number, c: number, d: number) => void;
    readonly peoplebase_new: (a: number, b: number, c: number) => void;
    readonly peoplebase_take_face: (a: number, b: number) => void;
    readonly person_marks: (a: number, b: number, c: number, d: number) => void;
    readonly rig_joints: (a: number) => void;
    readonly spokenline_at: (a: number, b: number, c: number) => void;
    readonly spokenline_long: (a: number) => number;
    readonly spokenline_new: (a: number, b: number, c: number) => void;
    readonly spokenline_words: (a: number, b: number) => void;
    readonly stoodperson_bones: (a: number) => number;
    readonly stoodperson_frame: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly stoodperson_hang: (a: number, b: number, c: number, d: number) => void;
    readonly stoodperson_head: (a: number, b: number) => void;
    readonly stoodperson_head_size: (a: number, b: number) => void;
    readonly stoodperson_new: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly stoodperson_set_around: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly stoodperson_set_seat: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly stoodperson_size: (a: number) => number;
    readonly tuckedskin_take_joints: (a: number, b: number) => void;
    readonly tuckedskin_take_normals: (a: number, b: number) => void;
    readonly tuckedskin_take_positions: (a: number, b: number) => void;
    readonly tuckedskin_take_weights: (a: number, b: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export2: (a: number, b: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: (a: number, b: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
