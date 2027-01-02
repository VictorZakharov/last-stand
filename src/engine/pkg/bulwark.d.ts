/* tslint:disable */
/* eslint-disable */

/**
 * What one arm remembers from solve to solve.
 */
export class ArmMemory {
    free(): void;
    [Symbol.dispose](): void;
    constructor();
    /**
     * What it remembers (`remembered`): its elbow, girdle, slant and turn about a handle, each after a flag.
     */
    read(out: Float64Array): void;
    /**
     * Remembering `numbers` again (`recall`), as `read` gives them; its elbow's last swing kept.
     */
    write(numbers: Float64Array | number[]): void;
}

export class Engine {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Mesh `mesh` given clusters: `indices` every level's (the mesh's own vertices), `runs` two numbers a cluster
     * (its first index, how many: at most 384, whole triangles), `bones` a cluster's bone (of the mesh's skin; 0
     * where it has none), `balls` four floats a cluster (its middle and radius, in the mesh's own space as it
     * was bound), `levels` two numbers a level, the finest first (how many clusters, its error in the mesh's
     * units). Whether the engine took it: not on WebGL2, nor for a mesh it hasn't.
     */
    add_clusters(mesh: number, indices: Uint32Array | number[], runs: Uint32Array | number[], bones: Uint32Array | number[], balls: Float32Array | number[], levels: Float32Array | number[]): boolean;
    /**
     * A material drawn by a shader of the page's, with up to 192 floats of that shader's own, its two maps and
     * (the third of `extra`) its volume.
     */
    add_custom_material(shader: number, params: Float32Array | number[], maps: Uint32Array | number[], key: number, custom: Float32Array | number[], extra: Uint32Array | number[]): number;
    add_material(params: Float32Array | number[], maps: Uint32Array | number[], key: number): number;
    add_mesh(positions: Float32Array | number[], normals: Float32Array | number[], uvs: Float32Array | number[], colors: Float32Array | number[], color_size: number, indices: Uint32Array | number[], joints: Uint16Array | number[], weights: Float32Array | number[]): number;
    /**
     * A mesh drawn from mesh `base`'s vertices under indices of its own (`Gpu::add_mesh_sharing`): its id, 0 for
     * none.
     */
    add_mesh_sharing(base: number, indices: Uint32Array | number[]): number;
    /**
     * A node under `parent` (`u32::MAX`: under nothing), for what moves (nodes.rs): its place, turn and size
     * written by the page into `node_locals`, ten floats a node by its id, and whether it's shown into `node_shown`.
     */
    add_node(parent: number): number;
    /**
     * Parent-first node indices relative to the batch. The external parent takes each root (u32::MAX).
     */
    add_node_branch(parent: number, parents: Uint32Array | number[]): Uint32Array;
    /**
     * Like `add_clusters` with worker-prepared meshlets. Each run names the first word
     * and corner count. The next words are its local corners, then the mesh vertex table
     * up to the start of the next run. Invalid input or an unavailable pool returns false.
     */
    add_packed_clusters(mesh: number, indices: Uint32Array | number[], runs: Uint32Array | number[], bones: Uint32Array | number[], balls: Float32Array | number[], levels: Float32Array | number[]): boolean;
    /**
     * A complete mesh from `pack_mesh`, with no vertex conversion or bounds scan on the renderer.
     */
    add_packed_mesh(bytes: Uint8Array | number[]): number;
    /**
     * A clustered mesh handed over: its vertices (`positions` and `normals` three floats each, `uvs` two), its
     * indices (every level's clusters, a run each) and each cluster's run (two numbers each: its first index and
     * how many, at most 384). Its id, for `add_pulled_tests`; 0 where the engine has none (WebGL2).
     */
    add_pulled(positions: Float32Array | number[], normals: Float32Array | number[], uvs: Float32Array | number[], indices: Uint32Array | number[], runs: Uint32Array | number[]): number;
    /**
     * Its clusters as the GPU's cut tests them (`TEST_FLOATS`, 16 each: the ball its error is measured over, its
     * parents', the ball round its triangles, then its error, its parents' and its number), those whose parents'
     * errors are largest first (`Clustered::tests`).
     */
    add_pulled_tests(id: number, tests: Float32Array | number[]): void;
    /**
     * A shader of the page's: WGSL for the lit shader's two hooks (lit/*.wgsl). Its id.
     */
    add_shader(hooks: string): number;
    /**
     * A skin whose bones follow the nodes `joints`, each bound with its inverse in `inverses`, 16 floats a bone.
     */
    add_skin(joints: Uint32Array | number[], inverses: Float32Array | number[]): number;
    /**
     * A map from its RGBA bytes; 0 if they don't fit its size.
     */
    add_texture(width: number, height: number, pixels: Uint8Array | number[], srgb: boolean): number;
    /**
     * A map copied on the GPU from a picture of the page's (a canvas, an image, a bitmap), its foot at v 0 if
     * `flip`; 0 for a kind it can't take.
     */
    add_texture_from(source: any, srgb: boolean, flip: boolean): number;
    /**
     * A volume (a 3D map), a byte a cell; 0 if they don't fit its size.
     */
    add_volume(width: number, height: number, depth: number, cells: Uint8Array | number[]): number;
    /**
     * Apply all queued changes, even if only the newest frame will be drawn.
     */
    apply_changes(data: Uint8Array | number[]): void;
    /**
     * The batches whose pipeline was first met in a frame's draw (`Gpu::asked_in_draw`): place, material and
     * mesh each, flat.
     */
    asked_in_draw(): Uint32Array;
    /**
     * Which graphics backend the engine booted on: `"webgl2"` or `"webgpu"`.
     */
    backend(): string;
    /**
     * The light of a world lit by its sky, baked into the light cache (`Gpu::bake_diffuse`: two bounces of diffuse
     * light): `grid` the volume's low corner, its high and a cell's side (m), each of `boxes` ten floats (its
     * middle, its half sizes, its turn round y and its colour: what stands, and how much of each colour it sends
     * on), `lamps` eight floats each (place and reach, colour and the cosine of its cone: -1 a point's), and
     * `light` the way toward the sun, its light and the sky's (three floats each). Within the volume what it
     * keeps stands for the sky's fill. Whether it was baked: not, for a volume over 256 cells a side or over a
     * million of them, or a number that isn't one.
     */
    bake_diffuse(grid: Float32Array | number[], boxes: Float32Array | number[], lamps: Float32Array | number[], light: Float32Array | number[]): boolean;
    /**
     * A face of a lamp's shadow drawn (`Engine::bake_lamp_face`).
     */
    bake_lamp_face(layer: number, records: number, bone_floats: number): void;
    /**
     * The still lights baked into the light cache (`Engine::bake_lights`): `bounds` the volume's low corner and
     * its high, `lights` eight floats each, the first `casters` records what stands still, `shelter` its box and
     * its walls' tops. How many cells it's made of.
     */
    bake_lights(bounds: Float32Array | number[], cell: number, lights: Float32Array | number[], casters: number, near: number, shelter: Float32Array | number[]): number;
    /**
     * The still lights' bake's next step (`Engine::bake_step`), at the head of a frame, before its records:
     * whether more is left. The game takes them, so it knows the frame its lights move into the volume.
     */
    bake_step(): boolean;
    /**
     * Whether the still lights' bake is still under way (`bake_step`).
     */
    baking(): boolean;
    /**
     * What's outlined in `style` (0 to 3) stands before the page's pictures of shapes that `ui_cut_picture` names, from the next
     * frame on, with no line of its own round it: they are left out where it shows, the hero's arms through his eyes no further
     * than `within` m from them. A style past 3 (`u32::MAX`): nothing does.
     */
    before_pictures(style: number, within: number): void;
    /**
     * Where the page writes the skinned meshes' bones, 16 floats each, with room for `floats`.
     */
    bones(floats: number): number;
    /**
     * Each part's time in the last frame broken down whose stamps have come back (ms), then how many passes
     * it was stamped in, how many frames have been, and whether one's are on their way (1). Read with no frame drawn: it asks for what's come.
     */
    breakdown(): Float32Array;
    /**
     * The last frame broken down's parts' times by each shader of the page's that drew in them, three numbers
     * each: the part's place among `breakdown_names`, the shader's id (`add_shader`'s), its time (ms).
     */
    breakdown_by_shader(): Float32Array;
    /**
     * The parts' names, one a line, in the order `breakdown` has their times.
     */
    breakdown_names(): string;
    /**
     * Solid draws, reused draws, discarded draws, object bytes, bone bytes, then instance_counts.
     */
    command_counts(): Uint32Array;
    /**
     * The engine drawing to `canvas`, at the canvas's own size; with `hdr`, the canvas made in extended range where
     * the browser can make one (`hdr()` says whether it did).
     */
    static create(canvas: HTMLCanvasElement, hdr: boolean): Promise<Engine>;
    /**
     * A dedicated worker owns the surface and GPU. Input remains with the original page element.
     */
    static create_offscreen(canvas: OffscreenCanvas, hdr: boolean): Promise<Engine>;
    /**
     * A body running `program` on `nodes` (its rig's joints, the root first), each as `joints` has it (14 numbers:
     * place, angles, their order, quaternion, size), its parents in the rig (-1 the root's), its named joints in the
     * rig's `Named` order, its legs' lengths and whether it walks: its id, or why it can't run.
     */
    crowd_add(program: number, nodes: Uint32Array | number[], parents: Int32Array | number[], named: Uint32Array | number[], thigh: number, shin: number, walks: boolean, joints: Float64Array | number[]): number;
    /**
     * A body the crowd draws itself as `form`, on no nodes: a rig of `parents.len()` joints, the rest as
     * `crowd_add`'s. Its id, or why it can't run.
     */
    crowd_add_drawn(program: number, form: number, parents: Int32Array | number[], named: Uint32Array | number[], thigh: number, shin: number, walks: boolean, joints: Float64Array | number[]): number;
    /**
     * A crowd begun again, empty, each body reading `inputs` inputs and writing `outputs` outputs.
     */
    crowd_begin(inputs: number, outputs: number): void;
    /**
     * How fast a body's legs step against its cycle (1 with no legs).
     */
    crowd_cadence(body: number): number;
    /**
     * What the last frame drew of the crowd's own bodies: their records, their bones' floats, and how many bodies
     * were out of view.
     */
    crowd_drawn(): Float32Array;
    /**
     * A body let go.
     */
    crowd_drop(body: number): void;
    /**
     * Where the page writes each body's flags, a byte a body (1 posed this frame, 2 its legs on). Adding a body may
     * move it.
     */
    crowd_flags(): number;
    /**
     * A form of drawn bodies reaching `reach` from their roots, its skinned pieces on `joints`' bones (each a joint
     * of the rig), bound with `inverses` (16 floats a bone): its id.
     */
    crowd_form(reach: number, joints: Uint32Array | number[], inverses: Float32Array | number[]): number;
    /**
     * A form cut to its first `pieces` pieces.
     */
    crowd_form_cut(form: number, pieces: number): void;
    /**
     * Piece `at` of a form set (one past its last: added): its record as the page writes one, its record from afar
     * (empty: none), the joint it's placed by (below 0: on the form's bones), its matrix after it (16 floats), and
     * the output its glow follows (below 0: none) with the value its light was made with. False where it can't be.
     */
    crowd_form_piece(form: number, at: number, record: Float32Array | number[], far: Float32Array | number[], joint: number, offset: Float32Array | number[], glow: number, made: number): boolean;
    /**
     * Where the page writes each body's inputs, the crowd's count a body by its id. Adding a body may move it.
     */
    crowd_inputs(): number;
    /**
     * A drawn body's joint in the world as it's posed now, 16 numbers column by column (empty: no such joint).
     */
    crowd_joint_world(body: number, joint: number): Float64Array;
    /**
     * A drawn body's joints as it's posed now, ten floats a joint in its rig's order (the root's its row): where
     * they are, until the next ask. How many joints (0: no such body) is `crowd_joints_read`.
     */
    crowd_joints_of(body: number): number;
    /**
     * How many floats the last `crowd_joints_of` gave.
     */
    crowd_joints_read(): number;
    /**
     * Whether a body's walk cycle may set off now: none while its legs walk, or with no legs (`crowd_set_off` would
     * give its phase back as it is).
     */
    crowd_may_set_off(body: number): boolean;
    /**
     * A body on nodes taken off them and drawn by the crowd as `form` again. False where it can't be.
     */
    crowd_off_nodes(body: number, form: number): boolean;
    /**
     * A drawn body put onto `nodes` (one a joint, in its rig's order), its pose's state kept: posed onto them and
     * drawn by them from now on. False where it can't be.
     */
    crowd_onto_nodes(body: number, nodes: Uint32Array | number[]): boolean;
    /**
     * Where each body's outputs are, as its last pose wrote them. Adding a body may move it.
     */
    crowd_outputs(): number;
    /**
     * Where the page writes each drawn body's own numbers (`plan::OWN_FLOATS` a body by its id), handed to its
     * every record. Adding a body may move it.
     */
    crowd_own(): number;
    /**
     * A pose program from its numbers (three an instruction), checked: its id, or why it's refused.
     */
    crowd_program(numbers: Float64Array | number[]): number;
    /**
     * Where the page writes each drawn body's root in the world, ten floats a body by its id (its place, its turn
     * as a quaternion, its size). Adding a body may move it.
     */
    crowd_roots(): number;
    /**
     * A body's walk cycle setting off from standing, its root at `root_world` (16 numbers): the phase it starts at.
     */
    crowd_set_off(body: number, phase: number, root_world: Float64Array | number[]): number;
    /**
     * A drawn body's walk cycle setting off from standing, its root where its row has it: the phase it starts at.
     */
    crowd_set_off_drawn(body: number, phase: number): number;
    /**
     * A body's feet's shapes (sole, toe, heel, the left then the right).
     */
    crowd_shape(body: number, numbers: Float64Array | number[]): void;
    /**
     * Where the page writes each drawn body's shown byte (1 drawn, 2 its casters too, 4 from afar). Adding a body
     * may move it.
     */
    crowd_shown(): number;
    /**
     * A clustered mesh drawn from the next frame on as its kept rows, with `material`, its cut made on the GPU
     * for `view` (21 floats: the view and projection, the eye, how many pixels a metre takes a metre off, the
     * largest error drawn in pixels). Called each frame the view moves; no rows draws nothing.
     */
    cut_pulled(id: number, material: number, view: Float32Array | number[]): void;
    /**
     * What keeps the scene from being drawn straight onto the screen now, a bit each: 1 the screen has no sRGB
     * view, 2 more than one sample a pixel, 4 the scene isn't the screen's size, 8 a photo's look, 16 the grade
     * draws HDR, 32 the game didn't ask for it (none: it is, or will be once its making's pipelines are made).
     */
    direct_blocks(): number;
    draw_changes(red: number, green: number, blue: number): void;
    /**
     * A record drawn on a node every frame it's seen: `record` as the page writes one, its matrix the node's after
     * `offset` (16 floats) where `placed`, else `offset` alone; on `skin`'s bones (`u32::MAX`: none); culled by a
     * sphere `reach` round the node (0: not here).
     */
    draw_on_node(node: number, record: Float32Array | number[], offset: Float32Array | number[], placed: boolean, skin: number, reach: number): number;
    /**
     * The last frame's bodies, four floats each (`plan::BODY`).
     */
    drawn_bodies(): Float32Array;
    /**
     * The last frame's bones, as its records read them.
     */
    drawn_bones(): Float32Array;
    /**
     * What the last frame's planned draws drew, mesh by mesh (`Engine::drawn_by_mesh`), for a harness to say what
     * its triangles went on: three numbers a mesh, its id, the triangles the scene drew of it and those the sun's
     * shadow drew of it.
     */
    drawn_by_mesh(): Float64Array;
    /**
     * The last frame as the engine drew it (`drawn_frame`): its records, the page's, the nodes', the crowd's and
     * the kept ones drawn. A tape writes these down, so its replay draws what the frame drew.
     */
    drawn_records(): Float32Array;
    /**
     * Whether the scene is drawn straight onto the screen now (`Gpu::draws_direct`).
     */
    draws_direct(): boolean;
    /**
     * Mesh `mesh`'s clusters let go: drawn as any mesh again.
     */
    drop_clusters(mesh: number): void;
    drop_instances(id: number): void;
    /**
     * A run of kept records let go.
     */
    drop_kept(first: number, count: number): void;
    /**
     * The light cache let go (`Gpu::drop_lights`).
     */
    drop_lights(): void;
    drop_material(id: number): void;
    drop_mesh(id: number): void;
    /**
     * A node let go.
     */
    drop_node(id: number): void;
    /**
     * A record drawn on a node let go.
     */
    drop_node_drawn(id: number): void;
    /**
     * A skin let go.
     */
    drop_skin(id: number): void;
    drop_texture(id: number): void;
    /**
     * The light cache kept for `place` let go (`Gpu::forget_light_place`).
     */
    forget_light_place(place: number): void;
    /**
     * Where the page writes the frame's globals (`Globals` in common.wgsl).
     */
    globals(): number;
    /**
     * Whether the canvas can be drawn in extended range: a float16 canvas whose values past 1 show brighter than the
     * screen's white on a display in HDR mode. The grade's HDR numbers (`Pass.hdr`) say what it draws there. It's
     * configured SDR while the scene is drawn straight onto it (`screen_hdr` says how it is now).
     */
    hdr(): boolean;
    /**
     * Whether the next frame leaves the sun's shadow as it was last drawn: the page draws it in turns.
     * The frames drawn with none of the nodes' draws, or with them again: for a profile of what a frame costs
     * with nothing in it (its passes, its particles).
     */
    hide_nodes(hidden: boolean): void;
    /**
     * A clustered mesh drawn no more (its buffers kept, for drawing again).
     */
    hide_pulled(id: number, material: number): void;
    hold_shadow(held: boolean): void;
    /**
     * Shaders of the page's drawn by one module from now on (joined.rs): their materials made after this draw
     * with its pipelines, one compile for them all. Those that place their instances are left as they are. The
     * joined shader's id; 0 if fewer than two could be joined.
     */
    join_shaders(ids: Uint32Array | number[]): number;
    /**
     * `count` of the records the page wrote, from the one at `first` on, kept by the engine (kept.rs): what
     * stands still, handed over once and drawn every frame after with no record of the page's. The id of the
     * first, the rest following. Growing what's kept moves this module's memory, as `records` does.
     */
    keep(first: number, count: number): number;
    /**
     * Whether a frame drawn over a still scene (`render_over`) lays a kept picture of it where the scene is drawn
     * straight onto the screen, on by default; off, each draws the scene again.
     */
    keep_over(on: boolean): void;
    /**
     * How many records the engine keeps.
     */
    kept(): number;
    /**
     * How many of the screen's cells the particles drawn marked a frame or two ago, then how many there are
     * (`Gpu::low_cells_marked`).
     */
    low_cells_marked(): Uint32Array;
    /**
     * Outline style `style` drawn no more, from the next frame on.
     */
    no_outline_style(style: number): void;
    /**
     * Where the page writes each record drawn on a node's glow (`plan::GLOW`: its light times one and this), a float
     * a record by its id. Drawing a record may move it.
     */
    node_drawn_glows(): number;
    /**
     * Where the page writes the nodes' numbers, ten floats a node by its id. Adding a node may move it.
     */
    node_locals(): number;
    /**
     * Where every node's matrix under its parent is, 16 floats a node by its id, as last placed.
     */
    node_matrices(): number;
    /**
     * Where the page writes each node's own numbers, 8 floats a node by its id, handed to every record drawn on it
     * (`plan::OWN`). Adding a node may move it.
     */
    node_own(): number;
    /**
     * Where the page writes whether each node is shown, a byte a node by its id. Adding a node may move it.
     */
    node_shown(): number;
    /**
     * Where every node's matrix is, 16 floats a node by its id, as last placed. Adding a node may move it.
     */
    node_worlds(): number;
    /**
     * Opt into sparse placement for this submission. Mark direct local and visibility writes by id.
     */
    node_writes(): number;
    /**
     * What the last frame drew of the nodes: their records, their bones' floats, how many were out of view, and
     * how many nodes are held.
     */
    nodes_drawn(): Float32Array;
    /**
     * Instances of mesh `mesh`'s draws that count their own (a crowd's) outlined from the next frame on, six
     * numbers each: the instance's number, its style, and where its sphere stands (x, y, z) and its radius, which
     * the engine culls it by and frames the outline round. None: none of that mesh's.
     */
    outline_instances(mesh: number, outlined: Float32Array | number[]): void;
    /**
     * Node `node` and everything under it outlined in `style` (0 to 3) from the next frame on, wherever the
     * camera sees it; a style past 3 (`u32::MAX`), not outlined.
     */
    outline_node(node: number, style: number): void;
    /**
     * Outline style `style` (0 to 3) from the next frame on: `red`, `green`, `blue` as the screen shows them, at
     * `opacity` (0 to 1), its line `line` screen pixels wide and its soft glow reaching `glow` past it. What's
     * outlined in a style is named by `outline_node`, `outline_instances`, or its records' flags (`OUTLINED`,
     * `ALSO_OUTLINED` with the style's bits, plan.rs). The engine finds where on the screen it is.
     */
    outline_style(style: number, red: number, green: number, blue: number, opacity: number, line: number, glow: number): void;
    /**
     * The overlay's atlas made `side` pixels square, cleared, if it isn't so already.
     */
    overlay_atlas(side: number): void;
    /**
     * The `width` by `height` pixels of a canvas of the page's from `from_x`, `from_y` copied into the atlas at `x`,
     * `y`, its colours premultiplied by its alpha (as the overlay draws them); false for a source it can't take.
     * (Read where the page painted them: copied to a canvas's top left first, each run was drawn twice on the CPU.)
     */
    overlay_paint(source: any, from_x: number, from_y: number, width: number, height: number, x: number, y: number): boolean;
    /**
     * The atlas packed again on the GPU: made anew `side` pixels square, each of `moves` (six numbers a picture: from
     * x, y, to x, y, width, height) copied over from the old one.
     */
    overlay_repack(side: number, moves: Uint32Array | number[]): void;
    /**
     * The overlay's rows from the next frame on (`ROW_FLOATS` each: a box of the screen in its pixels, its slot's
     * corners' uv, its share), over a screen of `width` by `height` pixels; none, nothing laid over it.
     */
    overlay_rows(rows: Float32Array | number[], width: number, height: number): void;
    paint_pixels(bytes: Uint8Array | number[], w: number, h: number, x: number, y: number): boolean;
    /**
     * How many of pool `which`'s particles were alive a frame or two ago (the GPU's count).
     */
    particles_alive(which: number): number;
    /**
     * The most pixels a frame's particles may cover, a share of the scene's (0: no budget): past it a share of
     * them is drawn, each brighter by the light of those let go.
     */
    particles_budget(share: number): void;
    /**
     * Pool `which`'s particles let go (below 0: every pool's).
     */
    particles_clear(which: number): void;
    /**
     * The pixels the particles covered as of a frame or two ago, every layer: what a phone's GPU pays for them.
     */
    particles_fill(): number;
    /**
     * The share of the particles drawn to fit the budget (1: all).
     */
    particles_kept(): number;
    /**
     * Pool `which` (0 blended by its alpha, 1 added) made with room for `capacity` particles in each band of life,
     * none alive (each band's ring starts small and grows as it needs to, up to that).
     */
    particles_make(which: number, capacity: number): void;
    /**
     * How many slots pool `which`'s rings move and draw a frame: those alive and the dead among them.
     */
    particles_moved(which: number): number;
    /**
     * Whether pool `which` is drawn.
     */
    particles_show(which: number, shown: boolean): void;
    /**
     * `particles` spawned into pool `which`, 20 floats each (`PARTICLE_FLOATS`: where it is and its life; its
     * velocity and its whole life; its sizes at birth and death, its alpha, its gravity; its first colour and its
     * drag; its last colour and how high the ground it falls to is, m).
     */
    particles_spawn(which: number, particles: Float32Array | number[]): void;
    /**
     * Every particle moved on by `dt` s at the next frame.
     */
    particles_step(dt: number): void;
    /**
     * Each particle spawned from here on spawned `times` times, a little apart: a harness's, to find how many
     * the engine holds.
     */
    particles_times(times: number): void;
    /**
     * The fill the particles would have had every one been drawn, as of a frame or two ago (pixels).
     */
    particles_whole_fill(): number;
    /**
     * The page's pipeline `number` is made (`Gpu::pipeline_made`).
     */
    pipeline_made(number: number): void;
    /**
     * Every node's matrix made now, ahead of the frame, for the page to read back (`node_worlds`).
     */
    place_nodes(): void;
    /**
     * The frame's time read if it has come back, with no frame drawn (`stats` says when it has).
     */
    poll_clock(): void;
    /**
     * What the pool drew last frame: its things, its draws (a material each), and the triangles of the levels it
     * chose, before the cut left out what's out of view.
     */
    pool_drawn(): Uint32Array;
    /**
     * The pool's vertex buffer in bytes: as made, as taken, and as taken by meshes let go (packed away once they
     * take half); and the meshes it refused for want of room, past the device's largest buffer (each drawn as any
     * mesh).
     */
    pool_held(): Float64Array;
    /**
     * Every flagged body posed onto its nodes, from its root as the page wrote it: how many were posed.
     */
    pose_crowd(): number;
    /**
     * Compile the backend's temporal resolves before play, even on a level with no history.
     */
    prepare_temporal_aa(): void;
    /**
     * The wind's pipelines made now, if they aren't yet: early in a boot, so they've compiled by the time a logo
     * blows (made as it blew, its first frame would wait for them).
     */
    prepare_wind(): void;
    present(packet: Float32Array | number[], red: number, green: number, blue: number): void;
    /**
     * A shadow face has its own globals and records, which the next face overwrites.
     */
    present_face(layer: number, packet: Float32Array | number[]): void;
    /**
     * The paced light cache has to use the caster records captured on the producer at issue time.
     */
    present_lights(packet: Float32Array | number[], bounds: Float32Array | number[], cell: number, lights: Float32Array | number[], near: number, shelter: Float32Array | number[]): void;
    /**
     * Panel rows were laid out on the page, where hits and scrolls are resolved.
     */
    present_panels(packet: Uint8Array | number[]): void;
    /**
     * A material's pipeline for a kind of mesh made ahead of its first draw.
     */
    ready_material(material: number, skinned: boolean, raw: boolean): void;
    /**
     * A material's pipelines by its look's own code made ahead, used from `use_apart` on
     * (`Gpu::ready_material_apart`).
     */
    ready_material_apart(material: number, skinned: boolean, raw: boolean, quarter: boolean): void;
    /**
     * A material's pipelines as a layer of which the nearest alone is drawn, made ahead of its first draw.
     */
    ready_material_layers(material: number, skinned: boolean, raw: boolean, apart: boolean): void;
    /**
     * A material's pipeline that draws it into the outline's mask by its own vertices (a look's hook, a draw that
     * counts its instances: a crowd's), made ahead of its first outline, for a mesh that's `skinned` or not and
     * draws its instances itself (`raw`) or not.
     */
    ready_material_outline(material: number, skinned: boolean, raw: boolean): void;
    /**
     * A material's pool pipelines made ahead of its first draw in the pool (`Gpu::ready_material_pooled`): for
     * a mesh given clusters.
     */
    ready_material_pooled(material: number): void;
    /**
     * A material's pipeline at a quarter of the scene's pixels where it's drawn straight onto the screen, made
     * ahead of its first draw (`Gpu::ready_material_quarter`).
     */
    ready_material_quarter(material: number, skinned: boolean, raw: boolean): void;
    /**
     * A material's pipeline that draws it again at the screen's pixels (`set_sharp_drawn`) made ahead of its
     * first draw there, for a mesh that's `skinned` or not: a game asks as it readies what bears lettering.
     */
    ready_material_sharp(material: number, skinned: boolean): void;
    /**
     * Where the page writes the frame's records, with room for `count` of them. Growing it moves this module's
     * memory: the page takes its views of it again after each call.
     */
    records(count: number): number;
    /**
     * Release the lamp array. The host must refresh its shadow slots before sampling them again.
     */
    release_lamp_shadows(): void;
    /**
     * The frame drawn from the first `records` records and `bone_floats` floats of bones the page wrote, over
     * a screen cleared to a colour.
     */
    render(records: number, bone_floats: number, red: number, green: number, blue: number): void;
    /**
     * The last frame's scene kept and only what's laid over it drawn again (the grade, the outline, the labels,
     * the panels): for a frame whose world, camera and grade are the last frame's and whose UI changed.
     */
    render_over(): void;
    /**
     * The replayed tape's frame drawn (`replay_tape`).
     */
    render_replayed(): void;
    replace_material(id: number, params: Float32Array | number[], maps: Uint32Array | number[], key: number): void;
    /**
     * A tape's things handed to this engine and its frame's records written: its records, its floats of bones,
     * and how many of its records name something the tape never handed over (a harness's: `render_replayed`).
     */
    replay_tape(tape: Uint8Array | number[]): Uint32Array;
    /**
     * Apply a live producer's id to the immediately following device allocation.
     */
    reserve_upload(id: number): void;
    /**
     * The canvas drawn onto at `width` by `height`, its own pixels: the grade scales the scene up to it, and the
     * outline, the labels and the panels are drawn at it (`resize_scene` is the scene's size).
     */
    resize(width: number, height: number): void;
    /**
     * The canvas at `width` by `height` and the scene at `scene_width` by `scene_height`, sized together: the
     * way of drawing the frame fits is chosen once, after both (`resize` then `resize_scene` chose it between
     * them too, with one of the two still at its old size).
     */
    resize_both(width: number, height: number, scene_width: number, scene_height: number): void;
    /**
     * The scene drawn at `width` by `height`: a quality level's share of the canvas's pixels, or all of them.
     */
    resize_scene(width: number, height: number): void;
    /**
     * Actual samples per pixel, including WebGL2's limit of one.
     */
    scene_samples(): number;
    /**
     * Whether the canvas is configured in extended range now (a harness's, and a profile's note).
     */
    screen_hdr(): boolean;
    /**
     * The last frame's rows (`Engine::seen_rows`), six numbers each: the row as a pixel names it, its mesh's id, its
     * material's and where it stands. Read right after the frame that asked, before another is drawn.
     */
    seen_rows(): Float64Array;
    /**
     * The light in the air, as a game states it (`Gpu::set_air`: `AIR_FLOATS` numbers).
     */
    set_air(numbers: Float32Array | number[]): void;
    /**
     * The bloom's passes drawn or left out, for a profile of the frame.
     */
    set_bloom(on: boolean): void;
    /**
     * The bloom at the quality level's share of the scene's pixels each way: 1, 0.5, or 0 for none.
     */
    set_bloom_share(share: number): void;
    /**
     * The frames broken down from now on, each pass stamped and the scene a pass for each kind of its draws, or
     * drawn as they are. A frame broken down isn't timed whole (`stats`' time stays the last whole frame's).
     */
    set_breakdown(on: boolean): void;
    /**
     * How far the eye opens in the dark: a large area of the frame darker than `goal` brought up toward it,
     * `most` times at most (1: not at all, as by default: the eye only closes to a bright area). For a place
     * whose rooms are lit by daylight through their openings alone; not where the frame is drawn straight onto
     * the screen.
     */
    set_dark_adaptation(most: number, goal: number): void;
    /**
     * The scene's depth drawn ahead of its shading, or not (`Gpu::set_depth_first`).
     */
    set_depth_first(on: boolean): void;
    /**
     * The scene's depth stored as its last pass ends, or let go where nothing reads it after
     * (`Gpu::set_depth_kept`).
     */
    set_depth_kept(on: boolean): void;
    /**
     * The map of what shows round the screen's edges (`Gpu::set_edges_map`).
     */
    set_edges_map(texture: number): void;
    /**
     * What a game marks `LOW_RES` drawn at a quarter of the scene's pixels where it's drawn straight onto the
     * screen (`Gpu::set_effects_quarter`).
     */
    set_effects_quarter(on: boolean): void;
    /**
     * A counted draw in the depth drawn first too, or not (`Gpu::set_fields_first`).
     */
    set_fields_first(on: boolean): void;
    /**
     * A field's instance its hook asks to be lit lit once as it's placed, or each of its pixels
     * (`Gpu::set_fields_lit`).
     */
    set_fields_lit(on: boolean): void;
    /**
     * A field's instances placed by a pass ahead of its draws, or at every vertex (`Gpu::set_fields_placed`).
     */
    set_fields_placed(on: boolean): void;
    /**
     * Enable or disable film grain at either grade resolution.
     */
    set_film_grain(enabled: boolean): void;
    /**
     * The depth drawn first at the start of the scene's own pass, or in a pass of its own (`Gpu::set_first_in_scene`).
     */
    set_first_in_scene(on: boolean): void;
    /**
     * Lab comparison of resident instances, direct commands and expanded rows.
     */
    set_instance_mode(mode: number): void;
    /**
     * A set of instances: each one's matrix (16 floats) and, if `tints` has them, its colour (4 floats). `id` 0
     * makes a set, another replaces that one's instances. Its id.
     */
    set_instances(id: number, matrices: Float32Array | number[], tints: Float32Array | number[]): number;
    /**
     * A kept record's flags set again: a record's own, and 128 where the game hides it.
     */
    set_kept_flags(id: number, flags: number): void;
    /**
     * The place's baked lights light a surface at the lower levels as their loop does (`Gpu::set_light_as_loop`).
     */
    set_light_as_loop(on: boolean): void;
    /**
     * One baked light that's no lamp's read by a strength of its own within its reach
     * (`Gpu::set_light_of_its_own`).
     */
    set_light_of_its_own(x: number, y: number, z: number, reach: number, strength: number): void;
    /**
     * The light cache read and baked from here on is `place`'s own (`Gpu::set_light_place`).
     */
    set_light_place(place: number): void;
    /**
     * How bright the baked lights are read, out in the open and under the shelter (`Gpu::set_light_strength`).
     */
    set_light_strength(open: number, sheltered: number, apart: number): void;
    /**
     * Where the baked lights that are no lamp's reach (`Gpu::set_lights_apart`).
     */
    set_lights_apart(places: Float32Array | number[]): void;
    /**
     * The making of the scene's pipelines a game asks for (`Gpu::set_lit_mode`): by the lit shaders made for
     * the plain levels alone, and straight onto the screen.
     */
    set_lit_mode(plain: boolean, direct: boolean, bare: boolean): void;
    /**
     * The grade's look, a game's own over the frame (`Gpu::set_look`).
     */
    set_look(numbers: Float32Array | number[]): void;
    /**
     * Each look of a joined shader drawn by pipelines of its own, or all by the joined ones
     * (`Gpu::set_looks_apart`).
     */
    set_looks_apart(on: boolean): void;
    /**
     * Whether the shaders joined from now on pick their material's look by a `switch`, or by an `if` each as they do
     * till told (`Gpu::set_looks_picked`): Apple's GPUs want the `if`s, and the page knows whose it draws on. Told
     * before `join_shaders`.
     */
    set_looks_by_switch(on: boolean): void;
    /**
     * What's drawn at a quarter of the screen's pixels laid over the cells it's drawn in alone, or over all of the
     * screen (`Gpu::set_low_cells`).
     */
    set_low_cells(on: boolean): void;
    /**
     * The marks laid on the world's surfaces (`Engine::set_marks`: `count` of `marks::FLOATS` numbers each).
     */
    set_marks(numbers: Float32Array | number[], count: number): void;
    /**
     * Material antialiasing strength from 0 (disabled) to 1.
     */
    set_material_aa(strength: number): void;
    set_material_custom(id: number, custom: Float32Array | number[]): void;
    set_material_params(id: number, params: Float32Array | number[]): void;
    /**
     * A mesh's indices replaced, its vertices kept (`Gpu::set_mesh_indices`): false for no such mesh.
     */
    set_mesh_indices(id: number, indices: Uint32Array | number[]): boolean;
    /**
     * A contiguous span of a position-only mesh. First is in vertices, not floats.
     */
    set_mesh_span(id: number, first: number, xyz: Float32Array | number[]): boolean;
    /**
     * A mesh's vertices written again in place; false if their count changed.
     */
    set_mesh_vertices(id: number, positions: Float32Array | number[], normals: Float32Array | number[], uvs: Float32Array | number[], colors: Float32Array | number[], color_size: number): boolean;
    /**
     * The lamps' faces of what moves the next frame draws from its own records marked `MOVER`
     * (`Engine::set_mover_faces`: 21 floats a face, its layer, whether anything is drawn into it, the lamp's place
     * and the face's view).
     */
    set_mover_faces(faces: Float32Array | number[]): void;
    /**
     * Compare persistent opaque ranges with the fixed-offset cache in the lab.
     */
    set_moving_reuse(enabled: boolean): void;
    /**
     * A record drawn on a node given other flags.
     */
    set_node_drawn_flags(id: number, flags: number): void;
    /**
     * Replace a retained draw's mesh, keeping its skin, node, flags and other bindings.
     */
    set_node_drawn_mesh(id: number, mesh: number): void;
    /**
     * A node moved under another.
     */
    set_node_parent(id: number, parent: number): void;
    /**
     * What's over the scene drawn (the edges, the outline, the labels, the panels), or left out
     * (`Gpu::set_over_drawn`).
     */
    set_over_drawn(on: boolean): void;
    /**
     * The particles drawn at a quarter of the scene's pixels where it's drawn straight onto the screen
     * (`Gpu::set_particles_quarter`).
     */
    set_particles_quarter(on: boolean): void;
    /**
     * For a page that compiles its pipelines aside and leaves out the draws set with one not made yet: `ask`
     * answers the number of the pipeline it was handed last while it's a stand-in, 0 where it's made. No depth is
     * laid for a thing whose shading waits, so what's behind it shows (`Gpu::set_pipelines_aside`).
     */
    set_pipelines_aside(ask: Function): void;
    /**
     * The scene's maps read plainly, or as they are (`Gpu::set_plain_maps`).
     */
    set_plain_maps(on: boolean): void;
    /**
     * The scene drawn by the lit shaders made for the plain levels alone, or not (`Gpu::set_plain_only`).
     */
    set_plain_only(on: boolean): void;
    /**
     * Each of the pool's buffers held to at most `bytes` from now on, as a device of that limit holds them, for a
     * lab: past it the pool packs, then refuses a mesh (drawn as any mesh).
     */
    set_pool_most(bytes: number): void;
    /**
     * The largest error the pool draws, in pixels on the screen (1 by default).
     */
    set_pool_pixels(most: number): void;
    /**
     * The things drawn of a clustered mesh, kept until changed: `rows` as many rows as things (`ObjectRow`, 32
     * floats each).
     */
    set_pulled_rows(id: number, rows: Float32Array | number[]): void;
    /**
     * The scene's samples a pixel and the sun's shadow map's side, as the page's quality level has them.
     */
    set_quality(samples: number, shadow_size: number): void;
    /**
     * Commit both `(samples, shadow_size)` and `(plain, direct, bare)` in one step with no intermediate mode rebuild.
     */
    set_quality_and_mode(samples: number, shadow_size: number, plain: boolean, direct: boolean, bare: boolean): void;
    /**
     * What a game marks as bearing lettering (its records' `SHARP` flag, 8192: a sign's painted face, a label)
     * drawn again at the screen's pixels where the scene is drawn at a share of them and laid onto the screen
     * (`Gpu::set_sharp_drawn`): a far sign's letters, a few of the scene's pixels tall, are no laying's to bring
     * back. Its pipelines are asked for ahead (`ready_material_sharp`).
     */
    set_sharp_drawn(on: boolean): void;
    /**
     * The frame's sight, for the fog over what a watcher doesn't see (`Gpu::set_sight`).
     */
    set_sight(numbers: Float32Array | number[], rays: Uint16Array | number[]): void;
    /**
     * The roofs over the ground, for what stays seen over what isn't (`Gpu::set_sight_roofs`).
     */
    set_sight_roofs(texels: Uint8Array | number[], side: number): void;
    /**
     * A skinned mesh in the depth drawn first too, or not (`Gpu::set_skinned_first`).
     */
    set_skinned_first(on: boolean): void;
    /**
     * What never cuts drawn by pipelines that never cut, or by those that may (`Gpu::set_solids_uncut`).
     */
    set_solids_uncut(on: boolean): void;
    /**
     * The frame's particles, 8 floats each (where it is, how wide, its colour): those blended by their alpha,
     * and those added. Kept until set again.
     */
    set_sprites(blended: Float32Array | number[], added: Float32Array | number[]): void;
    /**
     * Accumulate subpixel samples of the world. Reset on a cut even when the camera stays put.
     */
    set_temporal_aa(enabled: boolean, reset: boolean): void;
    /**
     * Restrict temporal sampling to opaque materials marked with flag 4096.
     */
    set_temporal_selective(selective: boolean): void;
    /**
     * How a scene drawn at fewer pixels than the screen is laid onto it: through a cubic (`cubic`, its share
     * of the laying, 0 to 1: five reads a pixel, as sharp as the scene's own pixels) and by one filtered read,
     * which blurs it, for the rest; the cubic's `pull` (0.5
     * Catmull-Rom's, more is sharper), whether it's held to the range of the texels round a pixel (`held`, a
     * read more: no line of overshoot along an edge), and whether the frame's grain is added as it's laid
     * (`grain_after`: a grain a screen pixel, where the grade's is a scene pixel scaled up with the frame);
     * and how much finer the scene's maps are read for the scaling (`finer`: at 1 at the level a frame drawn at
     * every screen pixel reads them, at 0 at the coarser one the scene's own pixels pick); and how far the laid
     * frame is sharpened by the four pixels round each (`sharp`, 0 to 1: four reads a pixel more, 0 none).
     */
    set_upscale(cubic: number, pull: number, held: boolean, grain_after: boolean, finer: number, sharp: number): void;
    set_volume(id: number, cells: Uint8Array | number[]): void;
    /**
     * A run of kept records shown or not, each as its own flags leave it.
     */
    show_kept(first: number, count: number, on: boolean): void;
    /**
     * What the last frame drew: draw calls, the shadow's draw calls, objects, things out of view, triangles, and
     * the GPU's time for its passes (ms; 0 where the browser doesn't time them), how many frames' times have
     * come back so far, and whether one is on its way (1: a frame drawn now isn't timed); the shadow's
     * triangles, the frames its map was kept, the draws at a share of the pixels, and how many times a point
     * light was left out of a ground cell it reaches; the instances its placed fields kept, and how many they
     * counted (a few frames late); the frame's number on the clock (0: not stamped, `take_clock_times`).
     */
    stats(): Float32Array;
    /**
     * The frames' times read back since last asked, as threes of the frame's number on the clock (`stats`' last),
     * its time (ms) and when it began on the GPU's own clock (ms), oldest first: a profile times each frame it
     * draws by its number, and reads what the GPU spent between two drawn one after the other from where each
     * began.
     */
    take_clock_times(): Float64Array;
    /**
     * What the last frame drawn in look 13, 14 or 15 shows, pixel by pixel (`Gpu::take_seen`); none until it's back.
     */
    take_seen(): Float32Array | undefined;
    /**
     * Did the last world frame pass through temporal resolve?
     */
    temporal_resolved(): boolean;
    /**
     * A panel's picture `width` by `height` of the UI's pixels (a negative width: none).
     */
    ui_content(id: number, width: number, height: number): void;
    /**
     * The cursor the panels ask for at `x`, `y` (the UI's pixels): a split's handle's (1 up and down, 2 left and
     * right), or none (0).
     */
    ui_cursor(x: number, y: number): number;
    /**
     * A panel's picture of shapes left out where what stands before it shows (`before_pictures`), and its shade on it: two places
     * in the UI's pixels of the screen, each the line it lies round (x, y to x, y), then how far from it at both ends of the first and of the second (0
     * at both: none there), then how much further to where no shade falls. No numbers: nothing stands before it.
     */
    ui_cut_picture(id: number, cut: Float32Array | number[]): void;
    /**
     * Retained disc layer. Style is view width, radius, outside rim width and centre and rim RGBA.
     */
    ui_discs(id: number, xy: Float32Array | number[], style: Float32Array | number[]): void;
    /**
     * Faults planted for a harness's canary (`ui/scroll.rs`'s `Faults`; 0: none).
     */
    ui_faults(faults: number): void;
    /**
     * Whether the last finger's press dragged a scroller: its lift presses nothing.
     */
    ui_finger_dragged(): boolean;
    /**
     * The handle of the split being dragged, or -1.
     */
    ui_held_handle(): number;
    /**
     * The topmost panel that takes the pointer at `x`, `y` (the UI's pixels), or -1.
     */
    ui_hit(x: number, y: number): number;
    /**
     * What a press holds: a thumb or a handle (1), a finger scrolling (2), or nothing (0).
     */
    ui_holding(): number;
    /**
     * A page's event told to the panels: the browser's own pointer events (down, move, up, cancel), the wheel, the
     * mouse leaving the page and the window's blur, each as the page captures it, before its own handlers. A bar's
     * press, a handle's drag and the wheel over a scroller are the engine's (taken: no handler of the page's hears
     * them, `taken::TAKEN`); a finger's drag on a scroller says so (`taken::FINGER_DRAGGED`).
     */
    ui_input(event: Event): number;
    /**
     * A panel made with the page's id `id` inside `parent` (-1: the screen), before its child `before` (-1: at
     * its end), laid out by `style` (`ui/style.rs`'s numbers) and painted by `look` (`ui/look.rs`'s).
     */
    ui_make(id: number, parent: number, before: number, style: Float32Array | number[], look: Float32Array | number[]): void;
    /**
     * A panel moved before its sibling `before` (under 0: to its parent's end).
     */
    ui_move(id: number, before: number): void;
    /**
     * A panel's box as last laid out (x, y, width, height in the UI's pixels); empty if it isn't shown.
     */
    ui_rect(id: number): Float32Array;
    ui_relook(id: number, look: Float32Array | number[]): void;
    /**
     * A panel taken away, with all inside it.
     */
    ui_remove(id: number): void;
    ui_restyle(id: number, style: Float32Array | number[]): void;
    /**
     * How many rows the panels' pass draws.
     */
    ui_rows(): number;
    /**
     * The panels' screen: `width` by `height` of the UI's pixels, `scale` of the screen's pixels each.
     */
    ui_screen(width: number, height: number, scale: number): void;
    /**
     * A scroller's bar as last painted, for a harness: its track's left, top, width and height, its thumb's top and
     * length (the UI's pixels), whether it shows and is lit; empty where it has none.
     */
    ui_scroll_bar(id: number): Float32Array;
    /**
     * A scroller scrolled to `to` (the UI's pixels), held within its room as last laid out, gliding there where
     * `glides`, its look does and the player didn't ask for reduced motion.
     */
    ui_scroll_to(id: number, to: number, glides: boolean): void;
    /**
     * How far a scroller stands scrolled, where its glide is going and how far it can scroll (the UI's pixels);
     * empty where it's none.
     */
    ui_scrolled(id: number): Float32Array;
    /**
     * A panel's picture is the picture of shapes `shapes`, its look's corners in that one's units (-1: of the atlas).
     */
    ui_show_shapes(id: number, shapes: number): void;
    /**
     * The panes `first` and `second` sharing their room by the handle `handle`, one over the other (`across`: side
     * by side), each keeping `least_first` and `least_second` of it (the UI's pixels), the first `share` of both as
     * it's first made.
     */
    ui_split(handle: number, first: number, second: number, across: boolean, least_first: number, least_second: number, share: number): void;
    /**
     * A split's share moved by `by` (a key's step), each pane keeping its least.
     */
    ui_split_by(handle: number, by: number): void;
    /**
     * A split's share (-1: none is made).
     */
    ui_split_share(handle: number): number;
    /**
     * Whether a scroller moved or a bar showed, hid or lit since last asked: the page's frame is drawn again.
     */
    ui_take_changed(): boolean;
    /**
     * Changed (id, flags) pairs: width 1, height 2, local position 4, horizontal insets 8.
     */
    ui_take_layout(): Uint32Array | undefined;
    /**
     * Consume scroll damage once. None while idle, empty for bar paint alone, otherwise
     * (panel id, offset) pairs. Scrolling changes positions, never the widths used to wrap text.
     */
    ui_take_scroll(): Float32Array | undefined;
    /**
     * Turn the picture without relayout or an atlas upload.
     */
    ui_turn_picture(id: number, radians: number): void;
    /**
     * The split by `handle` taken away, its panes' own styles given back.
     */
    ui_unsplit(handle: number): void;
    /**
     * The panels' glides stepped and the panels laid out now, if anything changed (the frame does it too): so a box
     * is read as it will be drawn.
     */
    ui_update(): void;
    /**
     * The materials asked for apart drawn by their looks' own pipelines from now on (`Gpu::use_apart`).
     */
    use_apart(): void;
    /**
     * Pre-warm every already-met scene, layer, quarter, sharp and pool pipeline for `(samples, plain, direct, bare)`
     * without resizing or tearing down render targets or wiping `spare_pipelines`.
     */
    warm_quality_pipelines(samples: number, plain: boolean, direct: boolean, bare: boolean): void;
    /**
     * A field drawn onto `canvas` (laid over the page by the page), its points `places` (two floats each, a place
     * in the letters' box, 0 to 1 across it), `colors` and `randoms` (four bytes each). The canvas keeps its size.
     */
    wind_field(canvas: HTMLCanvasElement, places: Float32Array | number[], colors: Uint8Array | number[], randoms: Uint8Array | number[]): WindField;
}

/**
 * A deadline shared by all producers of background work. Change the reserve only between
 * frames. The admission test includes the last indivisible operation, even when several
 * clients consume the same allowance. Never promise preemption of synchronous work.
 */
export class FrameBudget {
    free(): void;
    [Symbol.dispose](): void;
    begin(start: number, now: number, target: number, reserve: number, preferred: number, wait: number): number;
    constructor();
    forced(): boolean;
    left(now: number): number;
}

export class Front {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * A node under `parent` (`u32::MAX`: under nothing), for what moves (nodes.rs): its place, turn and size
     * written by the page into `node_locals`, ten floats a node by its id, and whether it's shown into `node_shown`.
     */
    add_node(parent: number): number;
    /**
     * Parent-first node indices relative to the batch. The external parent takes each root (u32::MAX).
     */
    add_node_branch(parent: number, parents: Uint32Array | number[]): Uint32Array;
    /**
     * A skin whose bones follow the nodes `joints`, each bound with its inverse in `inverses`, 16 floats a bone.
     */
    add_skin(joints: Uint32Array | number[], inverses: Float32Array | number[]): number;
    bones(floats: number): number;
    /**
     * A body running `program` on `nodes` (its rig's joints, the root first), each as `joints` has it (14 numbers:
     * place, angles, their order, quaternion, size), its parents in the rig (-1 the root's), its named joints in the
     * rig's `Named` order, its legs' lengths and whether it walks: its id, or why it can't run.
     */
    crowd_add(program: number, nodes: Uint32Array | number[], parents: Int32Array | number[], named: Uint32Array | number[], thigh: number, shin: number, walks: boolean, joints: Float64Array | number[]): number;
    /**
     * A body the crowd draws itself as `form`, on no nodes: a rig of `parents.len()` joints, the rest as
     * `crowd_add`'s. Its id, or why it can't run.
     */
    crowd_add_drawn(program: number, form: number, parents: Int32Array | number[], named: Uint32Array | number[], thigh: number, shin: number, walks: boolean, joints: Float64Array | number[]): number;
    /**
     * A crowd begun again, empty, each body reading `inputs` inputs and writing `outputs` outputs.
     */
    crowd_begin(inputs: number, outputs: number): void;
    /**
     * How fast a body's legs step against its cycle (1 with no legs).
     */
    crowd_cadence(body: number): number;
    /**
     * What the last frame drew of the crowd's own bodies: their records, their bones' floats, and how many bodies
     * were out of view.
     */
    crowd_drawn(): Float32Array;
    /**
     * A body let go.
     */
    crowd_drop(body: number): void;
    /**
     * Where the page writes each body's flags, a byte a body (1 posed this frame, 2 its legs on). Adding a body may
     * move it.
     */
    crowd_flags(): number;
    /**
     * A form of drawn bodies reaching `reach` from their roots, its skinned pieces on `joints`' bones (each a joint
     * of the rig), bound with `inverses` (16 floats a bone): its id.
     */
    crowd_form(reach: number, joints: Uint32Array | number[], inverses: Float32Array | number[]): number;
    /**
     * A form cut to its first `pieces` pieces.
     */
    crowd_form_cut(form: number, pieces: number): void;
    /**
     * Piece `at` of a form set (one past its last: added): its record as the page writes one, its record from afar
     * (empty: none), the joint it's placed by (below 0: on the form's bones), its matrix after it (16 floats), and
     * the output its glow follows (below 0: none) with the value its light was made with. False where it can't be.
     */
    crowd_form_piece(form: number, at: number, record: Float32Array | number[], far: Float32Array | number[], joint: number, offset: Float32Array | number[], glow: number, made: number): boolean;
    /**
     * Where the page writes each body's inputs, the crowd's count a body by its id. Adding a body may move it.
     */
    crowd_inputs(): number;
    /**
     * A drawn body's joint in the world as it's posed now, 16 numbers column by column (empty: no such joint).
     */
    crowd_joint_world(body: number, joint: number): Float64Array;
    /**
     * A drawn body's joints as it's posed now, ten floats a joint in its rig's order (the root's its row): where
     * they are, until the next ask. How many joints (0: no such body) is `crowd_joints_read`.
     */
    crowd_joints_of(body: number): number;
    /**
     * How many floats the last `crowd_joints_of` gave.
     */
    crowd_joints_read(): number;
    /**
     * Whether a body's walk cycle may set off now: none while its legs walk, or with no legs (`crowd_set_off` would
     * give its phase back as it is).
     */
    crowd_may_set_off(body: number): boolean;
    /**
     * A body on nodes taken off them and drawn by the crowd as `form` again. False where it can't be.
     */
    crowd_off_nodes(body: number, form: number): boolean;
    /**
     * A drawn body put onto `nodes` (one a joint, in its rig's order), its pose's state kept: posed onto them and
     * drawn by them from now on. False where it can't be.
     */
    crowd_onto_nodes(body: number, nodes: Uint32Array | number[]): boolean;
    /**
     * Where each body's outputs are, as its last pose wrote them. Adding a body may move it.
     */
    crowd_outputs(): number;
    /**
     * Where the page writes each drawn body's own numbers (`plan::OWN_FLOATS` a body by its id), handed to its
     * every record. Adding a body may move it.
     */
    crowd_own(): number;
    /**
     * A pose program from its numbers (three an instruction), checked: its id, or why it's refused.
     */
    crowd_program(numbers: Float64Array | number[]): number;
    /**
     * Where the page writes each drawn body's root in the world, ten floats a body by its id (its place, its turn
     * as a quaternion, its size). Adding a body may move it.
     */
    crowd_roots(): number;
    /**
     * A body's walk cycle setting off from standing, its root at `root_world` (16 numbers): the phase it starts at.
     */
    crowd_set_off(body: number, phase: number, root_world: Float64Array | number[]): number;
    /**
     * A drawn body's walk cycle setting off from standing, its root where its row has it: the phase it starts at.
     */
    crowd_set_off_drawn(body: number, phase: number): number;
    /**
     * A body's feet's shapes (sole, toe, heel, the left then the right).
     */
    crowd_shape(body: number, numbers: Float64Array | number[]): void;
    /**
     * Where the page writes each drawn body's shown byte (1 drawn, 2 its casters too, 4 from afar). Adding a body
     * may move it.
     */
    crowd_shown(): number;
    /**
     * Byte stream borrowed until the next frame. Copy directly into transferable storage.
     */
    device_changes(count: number, floats: number, hidden: boolean): number;
    /**
     * A record drawn on a node every frame it's seen: `record` as the page writes one, its matrix the node's after
     * `offset` (16 floats) where `placed`, else `offset` alone; on `skin`'s bones (`u32::MAX`: none); culled by a
     * sphere `reach` round the node (0: not here).
     */
    draw_on_node(node: number, record: Float32Array | number[], offset: Float32Array | number[], placed: boolean, skin: number, reach: number): number;
    /**
     * A node let go.
     */
    drop_node(id: number): void;
    /**
     * A record drawn on a node let go.
     */
    drop_node_drawn(id: number): void;
    /**
     * A skin let go.
     */
    drop_skin(id: number): void;
    global_width(): number;
    globals(): number;
    constructor(canvas: HTMLCanvasElement);
    /**
     * Where the page writes each record drawn on a node's glow (`plan::GLOW`: its light times one and this), a float
     * a record by its id. Drawing a record may move it.
     */
    node_drawn_glows(): number;
    /**
     * Where the page writes the nodes' numbers, ten floats a node by its id. Adding a node may move it.
     */
    node_locals(): number;
    /**
     * Where every node's matrix under its parent is, 16 floats a node by its id, as last placed.
     */
    node_matrices(): number;
    /**
     * Where the page writes each node's own numbers, 8 floats a node by its id, handed to every record drawn on it
     * (`plan::OWN`). Adding a node may move it.
     */
    node_own(): number;
    /**
     * Where the page writes whether each node is shown, a byte a node by its id. Adding a node may move it.
     */
    node_shown(): number;
    /**
     * Where every node's matrix is, 16 floats a node by its id, as last placed. Adding a node may move it.
     */
    node_worlds(): number;
    /**
     * Opt into sparse placement for this submission. Mark direct local and visibility writes by id.
     */
    node_writes(): number;
    /**
     * What the last frame drew of the nodes: their records, their bones' floats, how many were out of view, and
     * how many nodes are held.
     */
    nodes_drawn(): Float32Array;
    outline_node(node: number, style: number): void;
    /**
     * Every node's matrix made now, ahead of the frame, for the page to read back (`node_worlds`).
     */
    place_nodes(): void;
    /**
     * Every flagged body posed onto its nodes, from its root as the page wrote it: how many were posed.
     */
    pose_crowd(): number;
    prepare(records: number, floats: number, hidden: boolean): number;
    prepared_len(): number;
    record_width(): number;
    records(count: number): number;
    /**
     * A record drawn on a node given other flags.
     */
    set_node_drawn_flags(id: number, flags: number): void;
    /**
     * Replace a retained draw's mesh, keeping its skin, node, flags and other bindings.
     */
    set_node_drawn_mesh(id: number, mesh: number): void;
    /**
     * A node moved under another.
     */
    set_node_parent(id: number, parent: number): void;
    take_panels(): Uint8Array | undefined;
    /**
     * A panel's picture `width` by `height` of the UI's pixels (a negative width: none).
     */
    ui_content(id: number, width: number, height: number): void;
    /**
     * The cursor the panels ask for at `x`, `y` (the UI's pixels): a split's handle's (1 up and down, 2 left and
     * right), or none (0).
     */
    ui_cursor(x: number, y: number): number;
    /**
     * A panel's picture of shapes left out where what stands before it shows (`before_pictures`), and its shade on it: two places
     * in the UI's pixels of the screen, each the line it lies round (x, y to x, y), then how far from it at both ends of the first and of the second (0
     * at both: none there), then how much further to where no shade falls. No numbers: nothing stands before it.
     */
    ui_cut_picture(id: number, cut: Float32Array | number[]): void;
    /**
     * Retained disc layer. Style is view width, radius, outside rim width and centre and rim RGBA.
     */
    ui_discs(id: number, xy: Float32Array | number[], style: Float32Array | number[]): void;
    /**
     * Faults planted for a harness's canary (`ui/scroll.rs`'s `Faults`; 0: none).
     */
    ui_faults(faults: number): void;
    /**
     * Whether the last finger's press dragged a scroller: its lift presses nothing.
     */
    ui_finger_dragged(): boolean;
    /**
     * The handle of the split being dragged, or -1.
     */
    ui_held_handle(): number;
    /**
     * The topmost panel that takes the pointer at `x`, `y` (the UI's pixels), or -1.
     */
    ui_hit(x: number, y: number): number;
    /**
     * What a press holds: a thumb or a handle (1), a finger scrolling (2), or nothing (0).
     */
    ui_holding(): number;
    /**
     * A page's event told to the panels: the browser's own pointer events (down, move, up, cancel), the wheel, the
     * mouse leaving the page and the window's blur, each as the page captures it, before its own handlers. A bar's
     * press, a handle's drag and the wheel over a scroller are the engine's (taken: no handler of the page's hears
     * them, `taken::TAKEN`); a finger's drag on a scroller says so (`taken::FINGER_DRAGGED`).
     */
    ui_input(event: Event): number;
    /**
     * A panel made with the page's id `id` inside `parent` (-1: the screen), before its child `before` (-1: at
     * its end), laid out by `style` (`ui/style.rs`'s numbers) and painted by `look` (`ui/look.rs`'s).
     */
    ui_make(id: number, parent: number, before: number, style: Float32Array | number[], look: Float32Array | number[]): void;
    /**
     * A panel moved before its sibling `before` (under 0: to its parent's end).
     */
    ui_move(id: number, before: number): void;
    /**
     * A panel's box as last laid out (x, y, width, height in the UI's pixels); empty if it isn't shown.
     */
    ui_rect(id: number): Float32Array;
    ui_relook(id: number, look: Float32Array | number[]): void;
    /**
     * A panel taken away, with all inside it.
     */
    ui_remove(id: number): void;
    ui_restyle(id: number, style: Float32Array | number[]): void;
    /**
     * How many rows the panels' pass draws.
     */
    ui_rows(): number;
    /**
     * The panels' screen: `width` by `height` of the UI's pixels, `scale` of the screen's pixels each.
     */
    ui_screen(width: number, height: number, scale: number): void;
    /**
     * A scroller's bar as last painted, for a harness: its track's left, top, width and height, its thumb's top and
     * length (the UI's pixels), whether it shows and is lit; empty where it has none.
     */
    ui_scroll_bar(id: number): Float32Array;
    /**
     * A scroller scrolled to `to` (the UI's pixels), held within its room as last laid out, gliding there where
     * `glides`, its look does and the player didn't ask for reduced motion.
     */
    ui_scroll_to(id: number, to: number, glides: boolean): void;
    /**
     * How far a scroller stands scrolled, where its glide is going and how far it can scroll (the UI's pixels);
     * empty where it's none.
     */
    ui_scrolled(id: number): Float32Array;
    /**
     * A panel's picture is the picture of shapes `shapes`, its look's corners in that one's units (-1: of the atlas).
     */
    ui_show_shapes(id: number, shapes: number): void;
    /**
     * The panes `first` and `second` sharing their room by the handle `handle`, one over the other (`across`: side
     * by side), each keeping `least_first` and `least_second` of it (the UI's pixels), the first `share` of both as
     * it's first made.
     */
    ui_split(handle: number, first: number, second: number, across: boolean, least_first: number, least_second: number, share: number): void;
    /**
     * A split's share moved by `by` (a key's step), each pane keeping its least.
     */
    ui_split_by(handle: number, by: number): void;
    /**
     * A split's share (-1: none is made).
     */
    ui_split_share(handle: number): number;
    /**
     * Whether a scroller moved or a bar showed, hid or lit since last asked: the page's frame is drawn again.
     */
    ui_take_changed(): boolean;
    /**
     * Changed (id, flags) pairs: width 1, height 2, local position 4, horizontal insets 8.
     */
    ui_take_layout(): Uint32Array | undefined;
    /**
     * Consume scroll damage once. None while idle, empty for bar paint alone, otherwise
     * (panel id, offset) pairs. Scrolling changes positions, never the widths used to wrap text.
     */
    ui_take_scroll(): Float32Array | undefined;
    /**
     * Turn the picture without relayout or an atlas upload.
     */
    ui_turn_picture(id: number, radians: number): void;
    /**
     * The split by `handle` taken away, its panes' own styles given back.
     */
    ui_unsplit(handle: number): void;
    /**
     * The panels' glides stepped and the panels laid out now, if anything changed (the frame does it too): so a box
     * is read as it will be drawn.
     */
    ui_update(): void;
}

/**
 * One body's leg IK and its rig.
 */
export class Legs {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * `bodyPhase` (`side` under 0: between the two).
     */
    body_phase(phase: number, side: number): number;
    cadence(): number;
    capture_arms(): void;
    /**
     * A page with current world matrices need only send two hands. It
     * needn't transfer and reconstruct the full rig before and after IK.
     */
    capture_hands(matrices: Float64Array | number[]): void;
    /**
     * Each foot as the page reads it, `FOOT` numbers: its state (0 planted, 1 swinging, 2 a timed step), where it
     * stands (x, y, z), its yaw, whether it has a stance's spot and the spot (x, z) and its turn out, where its stride
     * lands (x, y, z) and how far through it it is; and the lab's reads: dragged, out of reach, where it is in its window,
     * its pitch and why its last stride left (`LeftFor`'s code).
     */
    feet(out: Float64Array): void;
    hips_turn(): number;
    hold_arms(weight: number): void;
    /**
     * Where the body is steered, and how hard its feet push and brake it (`Footing`): left out, as a body moves
     * whose game tells neither (`Footing::untold`).
     */
    intend(x: number, z: number, faces_way: boolean, push?: number | null, brake?: number | null): void;
    lean(): number;
    /**
     * A body of `parents.len()` joints depth first (-1 the root's), its named joints in `Named`'s order.
     */
    constructor(parents: Int32Array | number[], named: Uint32Array | number[], thigh: number, shin: number);
    pelvis_yaw(): number;
    /**
     * The rig put as the page has it: the root's matrix in the world, then each joint's `PUT` numbers.
     */
    put(state: Float64Array | number[]): void;
    /**
     * The walk cycle as the gait reads it (phase, rate, backing), the pelvis's drop (dropped, wanted) and the frame's
     * plan (duty, cycle, curve, speed).
     */
    reads(out: Float64Array): void;
    reset(): void;
    /**
     * Chest world matrix followed by shoulder, elbow and hand turns on
     * each side. Only the two hands change. Return them in the first eight slots.
     */
    restore_hands(turns: Float64Array, weight: number): boolean;
    set_off(phase: number): number;
    /**
     * Its feet's shapes (sole, toe, heel, the left then the right), as the page reads them at its first update.
     */
    shape(numbers: Float64Array | number[]): void;
    /**
     * A standing foot's spot (`none`: under its hip).
     */
    stance(i: number, none: boolean, x: number, z: number, yaw: number): void;
    /**
     * Each joint as the IK left it, `TAKEN` numbers each: which turn it wrote read before both are made fresh.
     */
    take(out: Float64Array): void;
    thigh_forward(side: number): number;
    /**
     * `update`, with what the page sets on it directly this frame (`active`, `rooted`); `leg_w` read where `own_legs`.
     */
    update(dt: number, phase: number, dead: number, weight: number, lean: number, own_legs: boolean, left: number, right: number, active: boolean, rooted: boolean): void;
    walking(): boolean;
}

/**
 * A picture's words being made.
 */
export class ShapesMaking {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * `calls` as shapes/told.rs reads them, the `colours` they name a line each, the `sizes` of the pictures they draw (a width and
     * a height each) and those pictures' `pixels`, one after another's. The picture is cut into squares `cell` across, each
     * reaching `margin` past its side: half the largest pixel it's ever drawn with. Throws for calls it can't draw.
     */
    constructor(calls: Float64Array | number[], colours: string, sizes: Uint32Array | number[], pixels: Uint8Array | number[], cell: number, margin: number);
    /**
     * Another part of it, about a millisecond's; whether there is more.
     */
    step(): boolean;
    /**
     * Its words, whatever is left of it made.
     */
    words(): Uint32Array;
}

/**
 * A watcher can move freely without sending the walls again. Coordinates stay doubles even on the web:
 * rounding a shared endpoint on a long sight line can let one ray through a corner.
 */
export class SightLines {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Fill one row of SIGHT_RAYS distances, in the sight map's angular order from -pi to pi.
     */
    cast(x: number, z: number, far: number, out: Float32Array): void;
    /**
     * Each four numbers are one segment's two ends, x0, z0, x1, z1.
     */
    constructor(segments: Float64Array | number[]);
    /**
     * One exact sight line from (x, z) along the unit direction (dx, dz), capped at far.
     */
    reach(x: number, z: number, dx: number, dz: number, far: number): number;
}

export class SkinBatch {
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Transform is a 4x4 placement, 3x3 inverse transpose, uv scale/offset, optional rgb multiplier.
     * A nonnegative joint binds a rigid part. Otherwise remap the four influences per vertex.
     */
    append(transform: Float64Array | number[], joint: number, map: Int32Array | number[], p: Float32Array | number[], n: Float32Array | number[], uv: Float32Array | number[], color: Float32Array | number[], joints: Uint16Array | number[], weights: Float32Array | number[]): boolean;
    /**
     * Same centre as the axis-aligned box of the stored f32 vertices. Measure the
     * farthest vertex in f64 before returning the streams to their owner.
     */
    bounds(): Float64Array;
    colors(): Float32Array;
    constructor(count: number, channels: number);
    indices(): Uint16Array;
    normals(): Float32Array;
    positions(): Float32Array;
    uvs(): Float32Array;
    weights(): Float32Array;
}

/**
 * An entire pose in one pass. Reuse the inverse bind transforms for every frame of a clip.
 */
export class SkinPose {
    free(): void;
    [Symbol.dispose](): void;
    constructor(inverses: Float64Array | number[]);
    /**
     * Return the palette in place, eight f32 per joint (real quaternion, dual quaternion).
     */
    evaluate(): number;
    /**
     * Evaluate each ancestor once, including non-joint nodes, in the source's f64 order.
     */
    evaluate_locals(): number;
    /**
     * Node zero is the supplied root. Intermediates need no palette entry. Validate the
     * entire topology before changing a running rig. Parents precede their children.
     */
    hierarchy(parents: Uint32Array | number[], joints: Uint32Array | number[]): boolean;
    /**
     * Root inverse, followed by the current world transforms, column major.
     */
    input(): number;
    /**
     * One root world matrix, then local position, quaternion and scale per node.
     */
    locals(): number;
}

export class SwarmKept {
    free(): void;
    [Symbol.dispose](): void;
    alloc_slot(): number;
    capacity(): number;
    clear(): void;
    /**
     * The ground's grid (`n` a side over `half` either way, its cells `cell`), and a square plinth at its middle if
     * `plinth`: its top within `top_half` at `top_height`, a step round it within `step_half` at `step_height`.
     */
    configure_relief(n: number, half: number, cell: number, plinth: boolean, top_half: number, top_height: number, step_half: number, step_height: number): void;
    ensure_cap(need: number): number;
    ensure_field(key: number, n: number, cell: number, half: number): void;
    ensure_flow(n: number, cell: number, half: number): void;
    ensure_obstacles(n: number): void;
    /**
     * A wall of any shape: its reach at `n` even angles written at `ptr_wall_reach`, then `wall_written` (0: the
     * step's own wall).
     */
    ensure_wall(n: number): void;
    featured_count(): number;
    field_dx(key: number): number;
    field_dz(key: number): number;
    field_target(key: number, x: number, z: number): void;
    /**
     * The slot freed by moving the last into it: the moved slot's id, 0 if it was the last.
     */
    free_slot(slot: number): number;
    is_empty(): boolean;
    kind_far_count(kind: number): number;
    kind_far_ptr(kind: number): number;
    kind_mid_count(kind: number): number;
    kind_mid_ptr(kind: number): number;
    kind_outlined_len(kind: number, far: boolean): number;
    /**
     * Where a kind's outlined instances of its near or far buffer are (`Engine::outline_instances`'s six numbers
     * each: a foe's flags name its style, `swarm::kept::OUTLINE_SHIFT`), and how many numbers.
     */
    kind_outlined_ptr(kind: number, far: boolean): number;
    kind_reset_counts(): void;
    kind_set_far_enabled(kind: number, enabled: boolean): void;
    len(): number;
    constructor();
    ptr_clip(): number;
    ptr_clip_t(): number;
    ptr_cull_r(): number;
    ptr_des_x(): number;
    ptr_des_z(): number;
    ptr_featured_ids(): number;
    ptr_field_id(): number;
    ptr_flags(): number;
    ptr_flow_dx(): number;
    ptr_flow_dz(): number;
    /**
     * The camera's six planes, written by the page before a step: normal and constant each.
     */
    ptr_frustum(): number;
    ptr_gait(): number;
    ptr_height(): number;
    ptr_held_at(): number;
    ptr_ids(): number;
    ptr_kind(): number;
    ptr_knock_x(): number;
    ptr_knock_z(): number;
    /**
     * Four numbers a slot, the instance's looks.
     */
    ptr_looks(): number;
    ptr_mass(): number;
    ptr_obs_flags(): number;
    ptr_obs_r(): number;
    ptr_obs_x(): number;
    ptr_obs_z(): number;
    ptr_out(): number;
    ptr_phase(): number;
    ptr_pos_x(): number;
    ptr_pos_y(): number;
    ptr_pos_z(): number;
    ptr_radius(): number;
    ptr_relief_heights(): number;
    ptr_relief_slope_x(): number;
    ptr_relief_slope_z(): number;
    ptr_scale(): number;
    ptr_speed(): number;
    ptr_target_yaw(): number;
    ptr_turn_rate(): number;
    ptr_vel_x(): number;
    ptr_vel_z(): number;
    ptr_wall_reach(): number;
    ptr_yaw(): number;
    /**
     * An instance the page places itself in `kind`'s buffer: place, yaw, scale, its pose rows and their blend, its
     * four looks, the ground's slope.
     */
    push_kind_instance(kind: number, far: boolean, x: number, y: number, z: number, yaw: number, scale: number, row_a: number, row_b: number, blend: number, look0: number, look1: number, look2: number, look3: number, slope_x: number, slope_z: number): void;
    rebuild_obstacle_grid(): void;
    /**
     * A kind whose pose bank takes `bank_floats` at the head of each of its two buffers: its id.
     */
    register_kind(bank_floats: number): number;
    /**
     * Clip `index`'s rows in every kind's bank: 0 idle, 1 walk, n + 1 the clip a slot's `clip` n plays.
     */
    set_clip(index: number, start: number, frames: number): void;
    /**
     * One frame: moved, spaced, featured and packed (`swarm::kept::StepArgs`). The most any foe moved on an axis.
     */
    step_and_pack(dt: number, time: number, wall_radius: number, wall_sides: number, sep_passes: number, max_neighbors: number, accel: number, knock_decay: number, focus_x: number, focus_z: number, target_live: number, far_start: number, far_end: number, target_x: number, target_z: number, has_target: boolean): number;
    /**
     * The game's numbers for the step (`swarm::kept::Tuning`): set before the first step.
     */
    tune(slow: number, ground_rate: number, keep_bias: number, walk_from: number, idle_period: number, grid_half: number, grid_pad: number, space_share: number, space_most: number, space_damp: number, idle_under: number): void;
    wall_written(): void;
}

export class SwarmSimulation {
    free(): void;
    [Symbol.dispose](): void;
    ensure(count: number): number;
    ensure_flow(width: number, cell: number, half: number): void;
    ensure_obstacles(count: number): void;
    constructor();
    ptr_des_x(): number;
    ptr_des_z(): number;
    ptr_flags(): number;
    ptr_flow_dx(): number;
    ptr_flow_dz(): number;
    ptr_gait(): number;
    ptr_knock_x(): number;
    ptr_knock_z(): number;
    ptr_mass(): number;
    ptr_obs_flags(): number;
    ptr_obs_r(): number;
    ptr_obs_x(): number;
    ptr_obs_z(): number;
    ptr_phase(): number;
    ptr_pos_x(): number;
    ptr_pos_z(): number;
    ptr_radius(): number;
    ptr_speed(): number;
    ptr_target_yaw(): number;
    ptr_turn_rate(): number;
    ptr_vel_x(): number;
    ptr_vel_z(): number;
    ptr_yaw(): number;
    /**
     * Retake typed views after growing a column or WebAssembly memory.
     */
    step(count: number, dt: number, wall_radius: number, wall_sides: number, passes: number, neighbors: number, acceleration: number, knock_decay_rate: number): void;
}

/**
 * A field on its canvas: drawn by `draw`, a frame at a time.
 */
export class WindField {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * How many points it draws.
     */
    count(): number;
    /**
     * A frame drawn onto the canvas at its size now: `numbers` the time and where things are (`WIND_FLOATS`), and
     * `home` whether the target's picture shows under the points.
     */
    draw(numbers: Float32Array | number[], home: boolean): void;
    /**
     * The target logo's picture (RGBA, `width` by `height`, not premultiplied), landed in from now on.
     */
    home(data: Uint8Array | number[], width: number, height: number): void;
}

/**
 * An arm solved (`solveArm`): `numbers` its arm, goal and body as the page packs them, `out` its joints and answer.
 */
export function arm_solve(memory: ArmMemory, numbers: Float64Array | number[], out: Float64Array): void;

/**
 * Cloth hung from a waist draped over a body's limbs, in place (cloth.rs): `points` three floats each, `cols` a row
 * and its first row the waist; `down` and `round` each point's length to the one above and the next round, as cut;
 * `limbs` eight floats each (an axis's two ends, its radius at each), the hands' `hands` first, then the legs'.
 */
export function drape_cloth(points: Float32Array, down: Float32Array | number[], round: Float32Array | number[], limbs: Float64Array | number[], hands: number, cols: number, layer: number, slit: boolean, tucked: boolean, angles: Float32Array | number[], passes: number): void;

/**
 * The floor's levels and edges (`GROUND_LEVELS`, `GROUND_EDGES`), and the place's relief (`heights` empty: none).
 */
export function legs_ground(levels: Float64Array | number[], edges: Float64Array | number[], heights: Float32Array | number[], half: number, cell: number, n: number, dais: boolean): void;

/**
 * Prepare an upload without a canvas or GPU, on a worker running the same module.
 */
export function pack_mesh(positions: Float32Array | number[], normals: Float32Array | number[], uvs: Float32Array | number[], colors: Float32Array | number[], color_size: number, indices: Uint32Array | number[], joints: Uint16Array | number[], weights: Float32Array | number[]): Uint8Array;

/**
 * The bytes the pictures of shapes hold on the GPU.
 */
export function shapes_bytes(engine: Engine): number;

/**
 * The parts of the atlas its labels leave (x, y, width, height each) from now on: told before a label is painted into one that was
 * free, as what stands still of a picture of shapes is kept there (gpu/shapes_kept.rs). Untold, none is.
 */
export function shapes_free(engine: Engine, free: Uint32Array | number[]): void;

/**
 * Whether what stands still of a picture of shapes is kept as its pixels in the overlay's atlas, where no label is (it is): a
 * harness's, to hold one to the other.
 */
export function shapes_keep(engine: Engine, on: boolean): void;

/**
 * Of the tiles (64 pixels a side) last frame showed of a picture that stands still, how many were kept, how many there were (more,
 * where the atlas had no room for them), and how many were painted so far.
 */
export function shapes_kept(engine: Engine): Float64Array;

/**
 * The outlines of what's drawn on a canvas `width` across, from how much of each pixel is `covered`: each how many numbers it has,
 * then its points, from the first pixel's middle. For letters, which a worker has no face of.
 */
export function shapes_outlines(covered: Uint8Array | number[], width: number): Float64Array;

/**
 * The share of what's seen of a picture painted a frame while its size changes, the rest of it shown a little stretched, and at its
 * own size within a few frames of coming to rest: for a slow GPU (0, as it is at first: drawn from its shapes each frame).
 */
export function shapes_paced(engine: Engine, share: number): void;

/**
 * The picture of shapes `id` (the page's own number, from 0) is `words` from now on; none: let go, its memory with it. False for
 * words of another build's form.
 */
export function shapes_put(engine: Engine, id: number, words: Uint32Array | number[]): boolean;

/**
 * The pipelines of pictures of shapes made ahead of the first one drawn or painted.
 */
export function shapes_ready(engine: Engine): void;

/**
 * A map `across` by `down` pixels of the part `x`, `y`, `width`, `height` of the picture of shapes `shapes`, sRGB, its foot at v 0
 * if `flip`; 0 where there's no such picture. Let go as any map is (`drop_texture`).
 */
export function shapes_texture(engine: Engine, shapes: number, x: number, y: number, width: number, height: number, across: number, down: number, flip: boolean): number;

export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_armmemory_free: (a: number, b: number) => void;
    readonly __wbg_engine_free: (a: number, b: number) => void;
    readonly __wbg_framebudget_free: (a: number, b: number) => void;
    readonly __wbg_front_free: (a: number, b: number) => void;
    readonly __wbg_legs_free: (a: number, b: number) => void;
    readonly __wbg_shapesmaking_free: (a: number, b: number) => void;
    readonly __wbg_sightlines_free: (a: number, b: number) => void;
    readonly __wbg_skinbatch_free: (a: number, b: number) => void;
    readonly __wbg_skinpose_free: (a: number, b: number) => void;
    readonly __wbg_swarmkept_free: (a: number, b: number) => void;
    readonly __wbg_swarmsimulation_free: (a: number, b: number) => void;
    readonly __wbg_windfield_free: (a: number, b: number) => void;
    readonly arm_solve: (a: number, b: number, c: number, d: number, e: number, f: any) => void;
    readonly armmemory_new: () => number;
    readonly armmemory_read: (a: number, b: number, c: number, d: any) => void;
    readonly armmemory_write: (a: number, b: number, c: number) => void;
    readonly drape_cloth: (a: number, b: number, c: any, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number) => void;
    readonly engine_add_clusters: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => void;
    readonly engine_add_custom_material: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => number;
    readonly engine_add_material: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly engine_add_mesh: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) => number;
    readonly engine_add_mesh_sharing: (a: number, b: number, c: number, d: number) => number;
    readonly engine_add_node: (a: number, b: number) => number;
    readonly engine_add_node_branch: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_add_packed_clusters: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => number;
    readonly engine_add_packed_mesh: (a: number, b: number, c: number) => number;
    readonly engine_add_pulled: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => void;
    readonly engine_add_pulled_tests: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_add_shader: (a: number, b: number, c: number) => number;
    readonly engine_add_skin: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly engine_add_texture: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly engine_add_texture_from: (a: number, b: any, c: number, d: number) => number;
    readonly engine_add_volume: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly engine_apply_changes: (a: number, b: number, c: number, d: number) => void;
    readonly engine_asked_in_draw: (a: number, b: number) => void;
    readonly engine_backend: (a: number, b: number) => void;
    readonly engine_bake_diffuse: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly engine_bake_lamp_face: (a: number, b: number, c: number, d: number) => void;
    readonly engine_bake_lights: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => number;
    readonly engine_bake_step: (a: number) => number;
    readonly engine_baking: (a: number) => number;
    readonly engine_before_pictures: (a: number, b: number, c: number) => void;
    readonly engine_bones: (a: number, b: number) => number;
    readonly engine_breakdown: (a: number, b: number) => void;
    readonly engine_breakdown_by_shader: (a: number, b: number) => void;
    readonly engine_breakdown_names: (a: number, b: number) => void;
    readonly engine_command_counts: (a: number, b: number) => void;
    readonly engine_create: (a: any, b: number) => any;
    readonly engine_create_offscreen: (a: any, b: number) => any;
    readonly engine_crowd_add: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number) => void;
    readonly engine_crowd_add_drawn: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => void;
    readonly engine_crowd_begin: (a: number, b: number, c: number) => void;
    readonly engine_crowd_cadence: (a: number, b: number) => number;
    readonly engine_crowd_drawn: (a: number, b: number) => void;
    readonly engine_crowd_drop: (a: number, b: number) => void;
    readonly engine_crowd_flags: (a: number) => number;
    readonly engine_crowd_form: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly engine_crowd_form_cut: (a: number, b: number, c: number) => void;
    readonly engine_crowd_form_piece: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => number;
    readonly engine_crowd_inputs: (a: number) => number;
    readonly engine_crowd_joint_world: (a: number, b: number, c: number, d: number) => void;
    readonly engine_crowd_joints_of: (a: number, b: number) => number;
    readonly engine_crowd_joints_read: (a: number) => number;
    readonly engine_crowd_may_set_off: (a: number, b: number) => number;
    readonly engine_crowd_off_nodes: (a: number, b: number, c: number) => number;
    readonly engine_crowd_onto_nodes: (a: number, b: number, c: number, d: number) => number;
    readonly engine_crowd_outputs: (a: number) => number;
    readonly engine_crowd_own: (a: number) => number;
    readonly engine_crowd_program: (a: number, b: number, c: number, d: number) => void;
    readonly engine_crowd_roots: (a: number) => number;
    readonly engine_crowd_set_off: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly engine_crowd_set_off_drawn: (a: number, b: number, c: number) => number;
    readonly engine_crowd_shape: (a: number, b: number, c: number, d: number) => void;
    readonly engine_crowd_shown: (a: number) => number;
    readonly engine_cut_pulled: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly engine_direct_blocks: (a: number) => number;
    readonly engine_draw_changes: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_draw_on_node: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly engine_drawn_bodies: (a: number, b: number) => void;
    readonly engine_drawn_bones: (a: number, b: number) => void;
    readonly engine_drawn_by_mesh: (a: number, b: number) => void;
    readonly engine_drawn_records: (a: number, b: number) => void;
    readonly engine_draws_direct: (a: number) => number;
    readonly engine_drop_clusters: (a: number, b: number) => void;
    readonly engine_drop_instances: (a: number, b: number) => void;
    readonly engine_drop_kept: (a: number, b: number, c: number) => void;
    readonly engine_drop_lights: (a: number) => void;
    readonly engine_drop_material: (a: number, b: number) => void;
    readonly engine_drop_mesh: (a: number, b: number) => void;
    readonly engine_drop_node: (a: number, b: number) => void;
    readonly engine_drop_node_drawn: (a: number, b: number) => void;
    readonly engine_drop_skin: (a: number, b: number) => void;
    readonly engine_drop_texture: (a: number, b: number) => void;
    readonly engine_forget_light_place: (a: number, b: number) => void;
    readonly engine_globals: (a: number) => number;
    readonly engine_hdr: (a: number) => number;
    readonly engine_hide_nodes: (a: number, b: number) => void;
    readonly engine_hide_pulled: (a: number, b: number, c: number) => void;
    readonly engine_hold_shadow: (a: number, b: number) => void;
    readonly engine_join_shaders: (a: number, b: number, c: number) => number;
    readonly engine_keep: (a: number, b: number, c: number) => number;
    readonly engine_keep_over: (a: number, b: number) => void;
    readonly engine_kept: (a: number) => number;
    readonly engine_low_cells_marked: (a: number, b: number) => void;
    readonly engine_no_outline_style: (a: number, b: number) => void;
    readonly engine_node_drawn_glows: (a: number) => number;
    readonly engine_node_locals: (a: number) => number;
    readonly engine_node_matrices: (a: number) => number;
    readonly engine_node_own: (a: number) => number;
    readonly engine_node_shown: (a: number) => number;
    readonly engine_node_worlds: (a: number) => number;
    readonly engine_node_writes: (a: number) => number;
    readonly engine_nodes_drawn: (a: number, b: number) => void;
    readonly engine_outline_instances: (a: number, b: number, c: number, d: number) => void;
    readonly engine_outline_node: (a: number, b: number, c: number) => void;
    readonly engine_outline_style: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly engine_overlay_atlas: (a: number, b: number) => void;
    readonly engine_overlay_paint: (a: number, b: any, c: number, d: number, e: number, f: number, g: number, h: number) => number;
    readonly engine_overlay_repack: (a: number, b: number, c: number, d: number) => void;
    readonly engine_overlay_rows: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_paint_pixels: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly engine_particles_alive: (a: number, b: number) => number;
    readonly engine_particles_budget: (a: number, b: number) => void;
    readonly engine_particles_clear: (a: number, b: number) => void;
    readonly engine_particles_fill: (a: number) => number;
    readonly engine_particles_kept: (a: number) => number;
    readonly engine_particles_make: (a: number, b: number, c: number) => void;
    readonly engine_particles_moved: (a: number, b: number) => number;
    readonly engine_particles_show: (a: number, b: number, c: number) => void;
    readonly engine_particles_spawn: (a: number, b: number, c: number, d: number) => void;
    readonly engine_particles_step: (a: number, b: number) => void;
    readonly engine_particles_times: (a: number, b: number) => void;
    readonly engine_particles_whole_fill: (a: number) => number;
    readonly engine_pipeline_made: (a: number, b: number) => void;
    readonly engine_place_nodes: (a: number) => void;
    readonly engine_poll_clock: (a: number) => void;
    readonly engine_pool_drawn: (a: number, b: number) => void;
    readonly engine_pool_held: (a: number, b: number) => void;
    readonly engine_pose_crowd: (a: number) => number;
    readonly engine_prepare_temporal_aa: (a: number) => void;
    readonly engine_prepare_wind: (a: number) => void;
    readonly engine_present: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly engine_present_face: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_present_lights: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => void;
    readonly engine_present_panels: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ready_material: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ready_material_apart: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_ready_material_layers: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_ready_material_outline: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ready_material_pooled: (a: number, b: number) => void;
    readonly engine_ready_material_quarter: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ready_material_sharp: (a: number, b: number, c: number) => void;
    readonly engine_records: (a: number, b: number) => number;
    readonly engine_release_lamp_shadows: (a: number) => void;
    readonly engine_render: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly engine_render_over: (a: number) => void;
    readonly engine_render_replayed: (a: number) => void;
    readonly engine_replace_material: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly engine_replay_tape: (a: number, b: number, c: number, d: number) => void;
    readonly engine_reserve_upload: (a: number, b: number) => void;
    readonly engine_resize: (a: number, b: number, c: number) => void;
    readonly engine_resize_both: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_resize_scene: (a: number, b: number, c: number) => void;
    readonly engine_scene_samples: (a: number) => number;
    readonly engine_screen_hdr: (a: number) => number;
    readonly engine_seen_rows: (a: number, b: number) => void;
    readonly engine_set_air: (a: number, b: number, c: number) => void;
    readonly engine_set_bloom: (a: number, b: number) => void;
    readonly engine_set_bloom_share: (a: number, b: number) => void;
    readonly engine_set_breakdown: (a: number, b: number) => void;
    readonly engine_set_dark_adaptation: (a: number, b: number, c: number) => void;
    readonly engine_set_depth_first: (a: number, b: number) => void;
    readonly engine_set_depth_kept: (a: number, b: number) => void;
    readonly engine_set_edges_map: (a: number, b: number) => void;
    readonly engine_set_effects_quarter: (a: number, b: number) => void;
    readonly engine_set_fields_first: (a: number, b: number) => void;
    readonly engine_set_fields_lit: (a: number, b: number) => void;
    readonly engine_set_fields_placed: (a: number, b: number) => void;
    readonly engine_set_film_grain: (a: number, b: number) => void;
    readonly engine_set_first_in_scene: (a: number, b: number) => void;
    readonly engine_set_instance_mode: (a: number, b: number) => void;
    readonly engine_set_instances: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly engine_set_kept_flags: (a: number, b: number, c: number) => void;
    readonly engine_set_light_as_loop: (a: number, b: number) => void;
    readonly engine_set_light_of_its_own: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly engine_set_light_place: (a: number, b: number) => void;
    readonly engine_set_light_strength: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_lights_apart: (a: number, b: number, c: number) => void;
    readonly engine_set_lit_mode: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_look: (a: number, b: number, c: number) => void;
    readonly engine_set_looks_apart: (a: number, b: number) => void;
    readonly engine_set_looks_by_switch: (a: number, b: number) => void;
    readonly engine_set_low_cells: (a: number, b: number) => void;
    readonly engine_set_marks: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_material_aa: (a: number, b: number) => void;
    readonly engine_set_material_custom: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_material_params: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_mesh_indices: (a: number, b: number, c: number, d: number) => number;
    readonly engine_set_mesh_span: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly engine_set_mesh_vertices: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => number;
    readonly engine_set_mover_faces: (a: number, b: number, c: number) => void;
    readonly engine_set_moving_reuse: (a: number, b: number) => void;
    readonly engine_set_node_drawn_flags: (a: number, b: number, c: number) => void;
    readonly engine_set_node_drawn_mesh: (a: number, b: number, c: number) => void;
    readonly engine_set_node_parent: (a: number, b: number, c: number) => void;
    readonly engine_set_over_drawn: (a: number, b: number) => void;
    readonly engine_set_particles_quarter: (a: number, b: number) => void;
    readonly engine_set_pipelines_aside: (a: number, b: any) => void;
    readonly engine_set_plain_maps: (a: number, b: number) => void;
    readonly engine_set_plain_only: (a: number, b: number) => void;
    readonly engine_set_pool_most: (a: number, b: number) => void;
    readonly engine_set_pool_pixels: (a: number, b: number) => void;
    readonly engine_set_pulled_rows: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_set_quality: (a: number, b: number, c: number) => void;
    readonly engine_set_quality_and_mode: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly engine_set_sharp_drawn: (a: number, b: number) => void;
    readonly engine_set_sight: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_set_sight_roofs: (a: number, b: number, c: number, d: number) => void;
    readonly engine_set_skinned_first: (a: number, b: number) => void;
    readonly engine_set_solids_uncut: (a: number, b: number) => void;
    readonly engine_set_sprites: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_set_temporal_aa: (a: number, b: number, c: number) => void;
    readonly engine_set_temporal_selective: (a: number, b: number) => void;
    readonly engine_set_upscale: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => void;
    readonly engine_set_volume: (a: number, b: number, c: number, d: number) => void;
    readonly engine_show_kept: (a: number, b: number, c: number, d: number) => void;
    readonly engine_stats: (a: number, b: number) => void;
    readonly engine_take_clock_times: (a: number, b: number) => void;
    readonly engine_take_seen: (a: number, b: number) => void;
    readonly engine_temporal_resolved: (a: number) => number;
    readonly engine_ui_content: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_cursor: (a: number, b: number, c: number) => number;
    readonly engine_ui_cut_picture: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_discs: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly engine_ui_faults: (a: number, b: number) => void;
    readonly engine_ui_finger_dragged: (a: number) => number;
    readonly engine_ui_held_handle: (a: number) => number;
    readonly engine_ui_hit: (a: number, b: number, c: number) => number;
    readonly engine_ui_holding: (a: number) => number;
    readonly engine_ui_input: (a: number, b: any) => number;
    readonly engine_ui_make: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly engine_ui_move: (a: number, b: number, c: number) => void;
    readonly engine_ui_rect: (a: number, b: number, c: number) => void;
    readonly engine_ui_relook: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_remove: (a: number, b: number) => void;
    readonly engine_ui_restyle: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_rows: (a: number) => number;
    readonly engine_ui_screen: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_scroll_bar: (a: number, b: number, c: number) => void;
    readonly engine_ui_scroll_to: (a: number, b: number, c: number, d: number) => void;
    readonly engine_ui_scrolled: (a: number, b: number, c: number) => void;
    readonly engine_ui_show_shapes: (a: number, b: number, c: number) => void;
    readonly engine_ui_split: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly engine_ui_split_by: (a: number, b: number, c: number) => void;
    readonly engine_ui_split_share: (a: number, b: number) => number;
    readonly engine_ui_take_changed: (a: number) => number;
    readonly engine_ui_take_layout: (a: number, b: number) => void;
    readonly engine_ui_take_scroll: (a: number, b: number) => void;
    readonly engine_ui_turn_picture: (a: number, b: number, c: number) => void;
    readonly engine_ui_unsplit: (a: number, b: number) => void;
    readonly engine_ui_update: (a: number) => void;
    readonly engine_use_apart: (a: number) => void;
    readonly engine_warm_quality_pipelines: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly engine_wind_field: (a: number, b: number, c: any, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly framebudget_begin: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly framebudget_create: () => number;
    readonly framebudget_forced: (a: number) => number;
    readonly framebudget_left: (a: number, b: number) => number;
    readonly front_add_node: (a: number, b: number) => number;
    readonly front_add_node_branch: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly front_add_skin: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly front_bones: (a: number, b: number) => number;
    readonly front_crowd_add: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number) => void;
    readonly front_crowd_add_drawn: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number) => void;
    readonly front_crowd_begin: (a: number, b: number, c: number) => void;
    readonly front_crowd_cadence: (a: number, b: number) => number;
    readonly front_crowd_drawn: (a: number, b: number) => void;
    readonly front_crowd_drop: (a: number, b: number) => void;
    readonly front_crowd_flags: (a: number) => number;
    readonly front_crowd_form: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly front_crowd_form_cut: (a: number, b: number, c: number) => void;
    readonly front_crowd_form_piece: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => number;
    readonly front_crowd_inputs: (a: number) => number;
    readonly front_crowd_joint_world: (a: number, b: number, c: number, d: number) => void;
    readonly front_crowd_joints_of: (a: number, b: number) => number;
    readonly front_crowd_joints_read: (a: number) => number;
    readonly front_crowd_may_set_off: (a: number, b: number) => number;
    readonly front_crowd_off_nodes: (a: number, b: number, c: number) => number;
    readonly front_crowd_onto_nodes: (a: number, b: number, c: number, d: number) => number;
    readonly front_crowd_outputs: (a: number) => number;
    readonly front_crowd_own: (a: number) => number;
    readonly front_crowd_program: (a: number, b: number, c: number, d: number) => void;
    readonly front_crowd_roots: (a: number) => number;
    readonly front_crowd_set_off: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly front_crowd_set_off_drawn: (a: number, b: number, c: number) => number;
    readonly front_crowd_shape: (a: number, b: number, c: number, d: number) => void;
    readonly front_crowd_shown: (a: number) => number;
    readonly front_device_changes: (a: number, b: number, c: number, d: number) => number;
    readonly front_draw_on_node: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly front_drop_node: (a: number, b: number) => void;
    readonly front_drop_node_drawn: (a: number, b: number) => void;
    readonly front_drop_skin: (a: number, b: number) => void;
    readonly front_global_width: (a: number) => number;
    readonly front_globals: (a: number) => number;
    readonly front_new: (a: any) => number;
    readonly front_node_drawn_glows: (a: number) => number;
    readonly front_node_locals: (a: number) => number;
    readonly front_node_matrices: (a: number) => number;
    readonly front_node_own: (a: number) => number;
    readonly front_node_shown: (a: number) => number;
    readonly front_node_worlds: (a: number) => number;
    readonly front_node_writes: (a: number) => number;
    readonly front_nodes_drawn: (a: number, b: number) => void;
    readonly front_outline_node: (a: number, b: number, c: number) => void;
    readonly front_place_nodes: (a: number) => void;
    readonly front_pose_crowd: (a: number) => number;
    readonly front_prepare: (a: number, b: number, c: number, d: number) => number;
    readonly front_prepared_len: (a: number) => number;
    readonly front_record_width: (a: number) => number;
    readonly front_records: (a: number, b: number) => number;
    readonly front_set_node_drawn_flags: (a: number, b: number, c: number) => void;
    readonly front_set_node_drawn_mesh: (a: number, b: number, c: number) => void;
    readonly front_set_node_parent: (a: number, b: number, c: number) => void;
    readonly front_take_panels: (a: number, b: number) => void;
    readonly front_ui_content: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_cursor: (a: number, b: number, c: number) => number;
    readonly front_ui_cut_picture: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_discs: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly front_ui_faults: (a: number, b: number) => void;
    readonly front_ui_finger_dragged: (a: number) => number;
    readonly front_ui_held_handle: (a: number) => number;
    readonly front_ui_hit: (a: number, b: number, c: number) => number;
    readonly front_ui_holding: (a: number) => number;
    readonly front_ui_input: (a: number, b: any) => number;
    readonly front_ui_make: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly front_ui_move: (a: number, b: number, c: number) => void;
    readonly front_ui_rect: (a: number, b: number, c: number) => void;
    readonly front_ui_relook: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_remove: (a: number, b: number) => void;
    readonly front_ui_restyle: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_rows: (a: number) => number;
    readonly front_ui_screen: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_scroll_bar: (a: number, b: number, c: number) => void;
    readonly front_ui_scroll_to: (a: number, b: number, c: number, d: number) => void;
    readonly front_ui_scrolled: (a: number, b: number, c: number) => void;
    readonly front_ui_show_shapes: (a: number, b: number, c: number) => void;
    readonly front_ui_split: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly front_ui_split_by: (a: number, b: number, c: number) => void;
    readonly front_ui_split_share: (a: number, b: number) => number;
    readonly front_ui_take_changed: (a: number) => number;
    readonly front_ui_take_layout: (a: number, b: number) => void;
    readonly front_ui_take_scroll: (a: number, b: number) => void;
    readonly front_ui_turn_picture: (a: number, b: number, c: number) => void;
    readonly front_ui_unsplit: (a: number, b: number) => void;
    readonly front_ui_update: (a: number) => void;
    readonly legs_body_phase: (a: number, b: number, c: number) => number;
    readonly legs_cadence: (a: number) => number;
    readonly legs_capture_arms: (a: number) => void;
    readonly legs_capture_hands: (a: number, b: number, c: number) => void;
    readonly legs_feet: (a: number, b: number, c: number, d: any) => void;
    readonly legs_ground: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => void;
    readonly legs_hips_turn: (a: number) => number;
    readonly legs_hold_arms: (a: number, b: number) => void;
    readonly legs_intend: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number) => void;
    readonly legs_lean: (a: number) => number;
    readonly legs_new: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly legs_pelvis_yaw: (a: number) => number;
    readonly legs_put: (a: number, b: number, c: number) => void;
    readonly legs_reads: (a: number, b: number, c: number, d: any) => void;
    readonly legs_reset: (a: number) => void;
    readonly legs_restore_hands: (a: number, b: number, c: number, d: any, e: number) => number;
    readonly legs_set_off: (a: number, b: number) => number;
    readonly legs_shape: (a: number, b: number, c: number) => void;
    readonly legs_stance: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly legs_take: (a: number, b: number, c: number, d: any) => void;
    readonly legs_thigh_forward: (a: number, b: number) => number;
    readonly legs_update: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => void;
    readonly legs_walking: (a: number) => number;
    readonly pack_mesh: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number) => void;
    readonly shapes_bytes: (a: number) => number;
    readonly shapes_free: (a: number, b: number, c: number) => void;
    readonly shapes_keep: (a: number, b: number) => void;
    readonly shapes_kept: (a: number, b: number) => void;
    readonly shapes_outlines: (a: number, b: number, c: number, d: number) => void;
    readonly shapes_paced: (a: number, b: number) => void;
    readonly shapes_put: (a: number, b: number, c: number, d: number) => number;
    readonly shapes_ready: (a: number) => void;
    readonly shapes_texture: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => number;
    readonly shapesmaking_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => void;
    readonly shapesmaking_step: (a: number, b: number) => void;
    readonly shapesmaking_words: (a: number, b: number) => void;
    readonly sightlines_cast: (a: number, b: number, c: number, d: number, e: number, f: number, g: any) => void;
    readonly sightlines_new: (a: number, b: number) => number;
    readonly sightlines_reach: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly skinbatch_append: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number) => number;
    readonly skinbatch_bounds: (a: number, b: number) => void;
    readonly skinbatch_colors: (a: number, b: number) => void;
    readonly skinbatch_create: (a: number, b: number) => number;
    readonly skinbatch_indices: (a: number, b: number) => void;
    readonly skinbatch_normals: (a: number, b: number) => void;
    readonly skinbatch_positions: (a: number, b: number) => void;
    readonly skinbatch_uvs: (a: number, b: number) => void;
    readonly skinbatch_weights: (a: number, b: number) => void;
    readonly skinpose_create: (a: number, b: number) => number;
    readonly skinpose_evaluate: (a: number) => number;
    readonly skinpose_evaluate_locals: (a: number) => number;
    readonly skinpose_hierarchy: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly skinpose_input: (a: number) => number;
    readonly skinpose_locals: (a: number) => number;
    readonly start: () => void;
    readonly swarmkept_alloc_slot: (a: number) => number;
    readonly swarmkept_capacity: (a: number) => number;
    readonly swarmkept_clear: (a: number) => void;
    readonly swarmkept_configure_relief: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly swarmkept_ensure_cap: (a: number, b: number) => number;
    readonly swarmkept_ensure_field: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly swarmkept_ensure_flow: (a: number, b: number, c: number, d: number) => void;
    readonly swarmkept_ensure_obstacles: (a: number, b: number) => void;
    readonly swarmkept_ensure_wall: (a: number, b: number) => void;
    readonly swarmkept_featured_count: (a: number) => number;
    readonly swarmkept_field_dx: (a: number, b: number) => number;
    readonly swarmkept_field_dz: (a: number, b: number) => number;
    readonly swarmkept_field_target: (a: number, b: number, c: number, d: number) => void;
    readonly swarmkept_free_slot: (a: number, b: number) => number;
    readonly swarmkept_is_empty: (a: number) => number;
    readonly swarmkept_kind_far_count: (a: number, b: number) => number;
    readonly swarmkept_kind_far_ptr: (a: number, b: number) => number;
    readonly swarmkept_kind_mid_count: (a: number, b: number) => number;
    readonly swarmkept_kind_mid_ptr: (a: number, b: number) => number;
    readonly swarmkept_kind_outlined_len: (a: number, b: number, c: number) => number;
    readonly swarmkept_kind_outlined_ptr: (a: number, b: number, c: number) => number;
    readonly swarmkept_kind_reset_counts: (a: number) => void;
    readonly swarmkept_kind_set_far_enabled: (a: number, b: number, c: number) => void;
    readonly swarmkept_len: (a: number) => number;
    readonly swarmkept_new: () => number;
    readonly swarmkept_ptr_clip: (a: number) => number;
    readonly swarmkept_ptr_clip_t: (a: number) => number;
    readonly swarmkept_ptr_cull_r: (a: number) => number;
    readonly swarmkept_ptr_des_x: (a: number) => number;
    readonly swarmkept_ptr_des_z: (a: number) => number;
    readonly swarmkept_ptr_featured_ids: (a: number) => number;
    readonly swarmkept_ptr_field_id: (a: number) => number;
    readonly swarmkept_ptr_flags: (a: number) => number;
    readonly swarmkept_ptr_flow_dx: (a: number) => number;
    readonly swarmkept_ptr_flow_dz: (a: number) => number;
    readonly swarmkept_ptr_frustum: (a: number) => number;
    readonly swarmkept_ptr_gait: (a: number) => number;
    readonly swarmkept_ptr_height: (a: number) => number;
    readonly swarmkept_ptr_held_at: (a: number) => number;
    readonly swarmkept_ptr_ids: (a: number) => number;
    readonly swarmkept_ptr_kind: (a: number) => number;
    readonly swarmkept_ptr_knock_x: (a: number) => number;
    readonly swarmkept_ptr_knock_z: (a: number) => number;
    readonly swarmkept_ptr_looks: (a: number) => number;
    readonly swarmkept_ptr_mass: (a: number) => number;
    readonly swarmkept_ptr_obs_flags: (a: number) => number;
    readonly swarmkept_ptr_obs_r: (a: number) => number;
    readonly swarmkept_ptr_obs_x: (a: number) => number;
    readonly swarmkept_ptr_obs_z: (a: number) => number;
    readonly swarmkept_ptr_out: (a: number) => number;
    readonly swarmkept_ptr_phase: (a: number) => number;
    readonly swarmkept_ptr_pos_x: (a: number) => number;
    readonly swarmkept_ptr_pos_y: (a: number) => number;
    readonly swarmkept_ptr_pos_z: (a: number) => number;
    readonly swarmkept_ptr_radius: (a: number) => number;
    readonly swarmkept_ptr_relief_heights: (a: number) => number;
    readonly swarmkept_ptr_relief_slope_x: (a: number) => number;
    readonly swarmkept_ptr_relief_slope_z: (a: number) => number;
    readonly swarmkept_ptr_scale: (a: number) => number;
    readonly swarmkept_ptr_speed: (a: number) => number;
    readonly swarmkept_ptr_target_yaw: (a: number) => number;
    readonly swarmkept_ptr_turn_rate: (a: number) => number;
    readonly swarmkept_ptr_vel_x: (a: number) => number;
    readonly swarmkept_ptr_vel_z: (a: number) => number;
    readonly swarmkept_ptr_wall_reach: (a: number) => number;
    readonly swarmkept_ptr_yaw: (a: number) => number;
    readonly swarmkept_push_kind_instance: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number) => void;
    readonly swarmkept_rebuild_obstacle_grid: (a: number) => void;
    readonly swarmkept_register_kind: (a: number, b: number) => number;
    readonly swarmkept_set_clip: (a: number, b: number, c: number, d: number) => void;
    readonly swarmkept_step_and_pack: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number) => number;
    readonly swarmkept_tune: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) => void;
    readonly swarmkept_wall_written: (a: number) => void;
    readonly swarmsimulation_ensure: (a: number, b: number) => number;
    readonly swarmsimulation_ensure_flow: (a: number, b: number, c: number, d: number) => void;
    readonly swarmsimulation_ensure_obstacles: (a: number, b: number) => void;
    readonly swarmsimulation_new: () => number;
    readonly swarmsimulation_ptr_des_x: (a: number) => number;
    readonly swarmsimulation_ptr_des_z: (a: number) => number;
    readonly swarmsimulation_ptr_flags: (a: number) => number;
    readonly swarmsimulation_ptr_flow_dx: (a: number) => number;
    readonly swarmsimulation_ptr_flow_dz: (a: number) => number;
    readonly swarmsimulation_ptr_gait: (a: number) => number;
    readonly swarmsimulation_ptr_knock_x: (a: number) => number;
    readonly swarmsimulation_ptr_knock_z: (a: number) => number;
    readonly swarmsimulation_ptr_mass: (a: number) => number;
    readonly swarmsimulation_ptr_obs_flags: (a: number) => number;
    readonly swarmsimulation_ptr_obs_r: (a: number) => number;
    readonly swarmsimulation_ptr_obs_x: (a: number) => number;
    readonly swarmsimulation_ptr_obs_z: (a: number) => number;
    readonly swarmsimulation_ptr_phase: (a: number) => number;
    readonly swarmsimulation_ptr_pos_x: (a: number) => number;
    readonly swarmsimulation_ptr_pos_z: (a: number) => number;
    readonly swarmsimulation_ptr_radius: (a: number) => number;
    readonly swarmsimulation_ptr_speed: (a: number) => number;
    readonly swarmsimulation_ptr_target_yaw: (a: number) => number;
    readonly swarmsimulation_ptr_turn_rate: (a: number) => number;
    readonly swarmsimulation_ptr_vel_x: (a: number) => number;
    readonly swarmsimulation_ptr_vel_z: (a: number) => number;
    readonly swarmsimulation_ptr_yaw: (a: number) => number;
    readonly swarmsimulation_step: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly windfield_count: (a: number) => number;
    readonly windfield_draw: (a: number, b: number, c: number, d: number) => void;
    readonly windfield_home: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly __wasm_bindgen_func_elem_2163: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_2163_506: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_2163_507: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_3669: (a: number, b: number, c: number, d: any) => void;
    readonly __wasm_bindgen_func_elem_3686: (a: number, b: number, c: any, d: any) => void;
    readonly __wasm_bindgen_func_elem_2167: (a: number, b: number, c: any) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export4: (a: number) => void;
    readonly __wbindgen_export5: () => number;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __wbindgen_export6: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export7: (a: number) => void;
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

// Shared host binding declarations. These entry points are independent of the selected renderer.
type HostRow = Int8Array | Uint8Array | Uint8ClampedArray | Int16Array | Uint16Array | Int32Array | Uint32Array | Float32Array | Float64Array;
type HostVector = { x: number; y: number; z: number };
type HostMatrix = { elements: ArrayLike<number> };
type HostIndex = Uint16Array | Uint32Array;
type HostAttribute = { array: HostRow; itemSize: number; normalized: boolean };
interface HostMesh {
    attributes: Record<string, { array: ArrayLike<number>; version: number; itemSize: number; count: number } | undefined>;
    index: { array: ArrayLike<number>; version: number; itemSize: number; count: number } | null;
    onDispose?(fn: () => void): () => void;
}
export interface PackedClusters {
    indices: Uint32Array; runs: Uint32Array; bones: Uint32Array; balls: Float32Array; levels: Float32Array;
}
export interface ClusterSource {
    levels: Uint32Array[]; errors: number[]; positions: Float32Array; joints: ArrayLike<number>; weights: ArrayLike<number>;
}
interface HostMeshlets {meshlets: Uint32Array; meshletCount: number; triangles: Uint8Array; vertices: Uint32Array}
export declare function packClusters(builder: {
    buildMeshlets(ix: Uint32Array, p: Float32Array, stride: number, vertices: number, triangles: number): HostMeshlets;
    computeMeshletBounds(set: HostMeshlets, p: Float32Array, stride: number): {centerX:number; centerY:number; centerZ:number; radius:number}[];
}, source: ClusterSource): PackedClusters;
export interface Detail {share:number; error:number; sloppy:number; most?:number; rung?:boolean; looks?:number}
export type Looks = Float32Array;
type HostFlags = ('ErrorAbsolute' | 'Prune' | 'Permissive')[];
export interface Simplifier {
    getScale(p: Float32Array, stride: number): number;
    simplify(ix: Uint32Array, p: Float32Array, stride: number, target: number, error: number, flags: HostFlags): [Uint32Array,number];
    simplifySloppy(ix: Uint32Array, p: Float32Array, stride: number, lock: null, target: number, error: number): [Uint32Array,number];
    simplifyWithAttributes(ix: Uint32Array, p: Float32Array, stride: number, attrs: Float32Array, width: number, weights: number[], lock: null, target: number, error: number, flags: HostFlags): [Uint32Array,number];
}
export declare const FIRST_RUNG_ERROR: number, LOOK_FLOATS: number;
export declare function simplifiedIndex(api: Simplifier, ix: Uint32Array, xyz: Float32Array, detail: Detail, looks?: Looks|null): Uint32Array|null;
export declare function welded(ix: Uint32Array, xyz: Float32Array, looks: Looks): {index:Uint32Array; positions:Float32Array; looks:Looks; back:Uint32Array; place:Uint32Array};
export declare function partsBySize(ix: Uint32Array, xyz: Float32Array, error: number, corners?: Uint32Array): {index:Uint32Array; error:number}[];
export declare class DetailResidency<T extends object,O> {
    constructor(now:()=>number, upload:(owner:O,level:T)=>void);
    begin(ms:number, count:number):void;
    resident(level:T):boolean;
    prepare(owner:O,level:T):void;
    select(owner:O,levels:readonly (T|null)[],want:number,allow:boolean):T|undefined;
}
export interface Used {vertices:Uint32Array; index:Uint32Array}
export interface BoneMatrices {places:Float32Array; normals:Float32Array}
export declare function usedVertices(count:number,index:ArrayLike<number>|null):Used;
export declare function layCopied(src:HostAttribute,dest:HostRow,start:number,vertices:Uint32Array):void;
export declare function layTurned(src:HostAttribute,dest:HostRow,start:number,vertices:Uint32Array,point:boolean,bones:BoneMatrices,skin:Record<string,HostAttribute>|null):void;
export declare function layTriangles(out:HostIndex,corner:number,used:Used,start:number,mirror:boolean):void;
export declare function placeAll(src:HostAttribute,matrix:HostMatrix,dest:Float32Array,start:number):void;
export declare const turnAll: typeof placeAll;
export declare function weldParts<T extends {mesh:{geometry:HostMesh};joint:number}>(parts: readonly T[], colors:boolean,budget:number,
    transform:(part:T,p:Float32Array,n:Float32Array)=>void, ranges?:{start:number;count:number}[]):Generator<void,{
    position:Float32Array; normal:Float32Array; uv:Float32Array; colour:Float32Array; colourSize:number;
    skinIndex:Uint16Array; skinWeight:Float32Array; indices:Uint32Array; unique:number},undefined>;
interface HostPart {baseVertex:number; vCount:number; mirrored:boolean}
export interface SkinPart extends HostPart {
    place:number[]; joint:number; map:Int32Array|null; position:Float32Array; normal:Float32Array;
    uv?:Float32Array; color?:Float32Array; joints?:Uint16Array|Float32Array; weights?:Float32Array; triangles?:ArrayLike<number>;
}
export interface Streams {
    position:Float32Array; normal:Float32Array; uv:Float32Array; colour:Float32Array; skinIndex:Uint16Array;
    skinWeight:Float32Array; triangles:HostIndex; bounds:Float64Array;
}
export declare function detailTriangles<T extends HostPart>(parts:readonly T[],count:number,whole:(part:T)=>ArrayLike<number>|null,
    reduced:((part:T)=>ArrayLike<number>|null|undefined)|null,requireReduction?:boolean):HostIndex|null;
export declare function geometry(batch:typeof SkinBatch,parts:SkinPart[],count:number,width:number):Streams|undefined;
export declare function canAssemble():boolean;
export declare function assemble(parts:SkinPart[],count:number,width:number,gl:boolean):Promise<Streams|undefined>;
export declare function stageMeshes<T extends {source:HostMesh;steps?:readonly number[]}>(items:readonly T[],gl:boolean,
    install:(item:T)=>void):Generator<void|Promise<void>,void,undefined>;
export declare function ribbonLevel(index:NonNullable<HostMesh['index']>,steps:readonly number[],step:number):Uint32Array|null;
export declare function takeMesh(source:HostMesh):Uint8Array|undefined;
export declare function streams(count:number,width:number):Omit<Streams,'bounds'|'triangles'|'colour'> & {colour:Float32Array|null};
export declare function appendAttributes(out:ReturnType<typeof streams>,base:number,src:Record<string,HostAttribute|undefined>,
    matrix:HostMatrix,turn:HostMatrix,width:number,tint:readonly number[]|null,color:boolean,joint:number,map:Int32Array|null,
    rx:number,ry:number,ox:number,oy:number,slice:number):Generator<void,void,undefined>;
export interface FlowGrid {n:number; step:number; half:number; diagonal:number; steps:Int32Array}
export interface FlowField {open:Uint8Array; ring:Uint8Array; edge:Int32Array; cost:Float32Array; dirX:Float32Array; dirZ:Float32Array}
export declare function flowGrid(n:number,step:number):FlowGrid;
export declare function flowField(grid:FlowGrid,space:Float32Array,radius:number,rings:number):FlowField;
export declare function solveFlow(grid:FlowGrid,field:FlowField,target:number,x:number,z:number,radius:number,visible:(x:number,z:number)=>boolean,escape?:boolean):void;

export interface CompiledPose {numbers:Float64Array; nodes:readonly string[]; outputs:readonly string[]; kept:number; walks:boolean}
export interface PoseNames {inputs:readonly string[]; constants:Readonly<Record<string,number>>}
export declare function compilePose(text:string,names:PoseNames):CompiledPose;
export declare class ScriptPose {
    constructor(pose:CompiledPose,nodes:readonly {position:HostVector; rotation:HostVector; scale:HostVector}[],legs:object|null);
    readonly pose:CompiledPose;
    snapshot():Float64Array;
    restore(slots:Float64Array):void;
    run(inputs:ArrayLike<number>,outputs:Float64Array):void;
    fork():(row:Float64Array)=>void;
}
export declare function clipInputs<C extends {start:number;frames:number;duration:number;loop?:boolean},T>(clips:readonly C[],sample:(clip:C,time:number,fraction:number)=>T):T[];
export declare function bakePalette<T>(out:Float32Array,bones:number,rows:readonly T[],pose:(row:T)=>void,write:(out:Float32Array,offset:number)=>void):Generator<void,void,undefined>;
type HostPlaced = {matrixWorld:HostMatrix; parent:object|null; position:HostVector; quaternion:HostVector & {w:number}; scale:HostVector};
export declare function palette(pose:typeof SkinPose,memory:WebAssembly.Memory,root:HostPlaced,bones:readonly HostPlaced[],inverses:readonly HostMatrix[],inverse:()=>ArrayLike<number>):{write(out:Float32Array,offset:number):void;free():void};
export declare function writeDual(q:HostVector & {w:number},p:HostVector,out:Float32Array,offset:number):void;
export declare function rigidLocals(matrices:Float32Array,locals:Float64Array):number;
export declare function constraintGround(levels:Float64Array,half:number,cell:number,side:number,heights:Float32Array):boolean;
export declare function stepChains(records:Float64Array,settings:Float64Array):number;
export declare function radialPulse(rows:Float64Array,radius:number,inner:number,reach:number,gain:number,tangent:number,radial:number):number;
export declare function refillPool(rows:Uint32Array,budget:number,limit:number):number;
export declare function glyphRun(text:string,metrics:Float64Array,layout:Float64Array):number;
export interface RigSurface {channels:Record<string,HostAttribute>;index?:HostRow;slot?:number}
export type RigParts = Map<string,RigSurface>;
export declare function cutBuffers(parts:RigParts):ArrayBuffer[];
export declare class RigCuts<G> {
    constructor(restore:(row:RigSurface)=>G);
    readonly recording:boolean;
    record(build:()=>void):RigParts;
    assemble<T,Y>(parts:RigParts,steps:Generator<Y,T,undefined>):Generator<Y,T,undefined>;
    read(key:string):G|undefined;
    keep(key:string,g:G,slot?:number):G;
    cut(key:string,build:()=>G):G;
    mount<M>(key:string,slots:readonly M[],attach:(geometry:G,material:M)=>void):boolean;
}
export declare const NODE_NUMBERS:11;
interface HostJoint {position:HostVector;quaternion:HostVector & {w:number};scale:HostVector;visible:boolean}
interface HostStream {array:HostRow;version:number;set needsUpdate(value:boolean)}
export interface PoseParts<N extends HostJoint=HostJoint,A extends HostStream=HostStream>{nodes:N[];attributes:A[];versions:number[]}
export interface PackedPose {nodes:Float64Array;written:{at:number;array:HostRow}[]}
export declare function packPose(parts:PoseParts):PackedPose;
export declare function layPose(parts:PoseParts,pose:PackedPose):void;
export declare function poseFits(parts:PoseParts,pose:PackedPose):boolean;
export declare function poseBuffers(pose:PackedPose):ArrayBuffer[];
export declare class RigBuild<D,B,S,F> {
    constructor(start:()=>Worker,description:D,timeout?:number);
    readonly ready:Promise<B|undefined>;readonly failure:string;
    readonly startupMs:number;readonly buildMs:number;
    settle(setup:S,frames:F[]):Promise<PackedPose|undefined>;
    dispose():void;
}
type HostResponse<B>={op:'building';ms:number}|{op:'built';value:B;ms:number}|{op:'settled';value:PackedPose}|{op:'failed';reason:string};
export declare function rigBuilder<D,B,S,F>(program:{prepare?():Promise<void>;build(description:D):Promise<{built:B;transfer?:ArrayBuffer[];bind(setup:S):PoseParts;advance(frame:F):void}>},
    send:(reply:HostResponse<B>,buffers:ArrayBuffer[])=>void):(msg:{op:'build';description:D}|{op:'settle';setup:S;frames:F[]})=>Promise<void>;
export declare function waitForRig<T>(promise:Promise<T>):Generator<Promise<void>,T,undefined>;

export declare function mapPose(code:Float64Array,programNodes:readonly object[],nodes:readonly object[]):Float64Array;
type HostEdges = number | [number,number] | [number,number,number,number];
interface HostBox {
    width?:number;height?:number;minWidth?:number;maxWidth?:number;minHeight?:number;
    direction?:'row'|'column';wrap?:boolean;alignSelf?:'center'|'stretch';alignItems?:'center'|'stretch';justify?:'center';
    padding?:HostEdges;margin?:HostEdges;gap?:number;grow?:number;shrink?:number;basis?:number;border?:number;
}
interface HostText {
    size?:number;face?:'display'|'body';weight?:number;line?:number;spacing?:number;italic?:boolean;upper?:boolean;align?:'center';color?:string;
}
interface HostPaint {fill?:string|[string,string];radius?:number;border?:string}
interface HostStyle {box?:HostBox;text?:HostText;look?:HostPaint}
export interface PanelRule extends HostStyle {at:string;flex?:boolean;short?:HostStyle;fit?:[number,number];touchHeight?:number}
export declare function panelCss(rules:readonly PanelRule[],query:string,scale:string):string;
export declare function panelRules(rules:readonly PanelRule[],screen:{short():boolean;touch():boolean;width():number;pixels(px:number):number;color(name:string):string}):
    {at:string;flex?:boolean;box?:HostBox|(()=>HostBox);text?:HostText|(()=>HostText);look?:HostPaint|(()=>HostPaint)}[];
interface HostRect{x:number;y:number;w:number;h:number}
export declare class PanelRects {
    readonly dirty:boolean;
    parent(id:number):number|null|undefined;
    make(id:number,parent:number|null,absolute:boolean,scrolls:boolean):void;
    remove(id:number):void;
    restyle(id:number,absolute:boolean,scrolls:boolean):void;
    change(id?:number):void;
    needsLayout(id:number):boolean;
    commit():void;
    get(id:number):HostRect|null|undefined;
    set(id:number,value:HostRect|null):void;
    clear():void;
}
export declare class UseWatch<O extends object,P extends object> {
    constructor(rules:{polled:(o:O)=>boolean;transientPolled?:(o:O)=>boolean;partsOf:(o:O)=>P[]});
    readonly size:number;
    add(owner:O):void;
    drop(owner:O):void;
    lookAtAll():void;
    isPolled(owner:O):boolean;
    toVisit(changed:ReadonlySet<object>,force?:boolean):ReadonlySet<O>;
}
export declare class ScenePreparation<T extends object> {
    readonly pending:Set<T>;
    begin(root:T,skip:ReadonlySet<T>|null,live:boolean):T[]|undefined;
    finish():void;
    reset():void;
}
export declare class FrameSchedule {
    begin(start:number,now:number,limits:{target:number;reserve:number;preferred:number;wait:number}):number;
    left(now:number):number;
    remaining(now:number,opening:boolean,interval?:number,margin?:number):number;
    free():void;
}
export declare const work:{deadline:number;pending:boolean;deliveryMs:number;start(at:number,target:number):void;takeStart():number|undefined;reset():void};
export interface Delivered {
    serial:number;ms:number;worker:number;uploads:number;operation:string;longest:number;input?:number;
    bytes:number;temporal:boolean;stats:Float32Array;clock:Float64Array;
}
export declare const delivery: {
    trace:string;webgl:boolean;active:boolean;sent:number;shown:number;replaced:number;failed:string;
    rigJobs:number;poses:number;hierarchies:number;observe:null|((read:Delivered)=>void);
    input:null|(()=>void);drain:null|((pictureOnly?:boolean)=>Promise<void>);
    /** Set before a draw, takes that draw's picture for itself. It is never replaced and never shown. The taker closes it. */
    apart:null|((picture:ImageBitmap)=>void);
};
export interface AsideCount {leftOut():void;done(why?:string):void}
export declare class WebglAside {
    constructor(gl:WebGL2RenderingContext,report:(kept:boolean)=>AsideCount);
    keeps:boolean;readonly left:number;
}
export declare function webglBindings(gl:WebGL2RenderingContext,on:boolean):void;
export declare function linksAsideOn(canvas:HTMLCanvasElement,report:(kept:boolean)=>AsideCount):()=>WebglAside|null;
/** The calls that draw pictures of shapes, on the engine a worker draws with. Its readings are the last picture's. */
export interface WorkerShapes {
    shapes_put(id:number,words:Uint32Array):boolean;
    shapes_texture(shapes:number,x:number,y:number,width:number,height:number,across:number,down:number,flip:boolean):number;
    shapes_ready():void;shapes_keep(on:boolean):void;shapes_free(free:Uint32Array):void;shapes_paced(share:number):void;
    shapes_bytes():number;shapes_kept():Float64Array;
}
export declare function threaded(canvas:HTMLCanvasElement,front:Front,memory:WebAssembly.Memory,clock?:()=>number,gpu?:boolean):Promise<Engine&WorkerShapes>;
export declare function workerFactory(factory:(webgl:boolean,kind:'mesh'|'render')=>Worker):void;
export declare function serveBrowser(backend:{default:()=>Promise<unknown>;Engine:unknown;SkinBatch:unknown;pack_mesh:unknown},webgl:boolean,kind:string):void;
// Generated binding SHA256 c53d407fefb8cd73500ac6ca29a53da317459d5bfbe90975bc38f2944993c94b
