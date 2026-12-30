/* @ts-self-types="./bulwark.d.ts" */

/**
 * What one arm remembers from solve to solve.
 */
export class ArmMemory {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ArmMemoryFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_armmemory_free(ptr, 0);
    }
    constructor() {
        const ret = wasm.armmemory_new();
        this.__wbg_ptr = ret;
        ArmMemoryFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * What it remembers (`remembered`): its elbow, girdle, slant and turn about a handle, each after a flag.
     * @param {Float64Array} out
     */
    read(out) {
        var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        wasm.armmemory_read(this.__wbg_ptr, ptr0, len0, out);
    }
    /**
     * Remembering `numbers` again (`recall`), as `read` gives them; its elbow's last swing kept.
     * @param {Float64Array | number[]} numbers
     */
    write(numbers) {
        const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.armmemory_write(this.__wbg_ptr, ptr0, len0);
    }
}
if (Symbol.dispose) ArmMemory.prototype[Symbol.dispose] = ArmMemory.prototype.free;

export class Engine {
    static __wrap(ptr) {
        const obj = Object.create(Engine.prototype);
        obj.__wbg_ptr = ptr;
        EngineFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        EngineFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_engine_free(ptr, 0);
    }
    /**
     * Mesh `mesh` given clusters: `indices` every level's (the mesh's own vertices), `runs` two numbers a cluster
     * (its first index, how many: at most 384, whole triangles), `bones` a cluster's bone (of the mesh's skin; 0
     * where it has none), `balls` four floats a cluster (its middle and radius, in the mesh's own space as it
     * was bound), `levels` two numbers a level, the finest first (how many clusters, its error in the mesh's
     * units). Whether the engine took it: not on WebGL2, nor for a mesh it hasn't.
     * @param {number} mesh
     * @param {Uint32Array | number[]} indices
     * @param {Uint32Array | number[]} runs
     * @param {Uint32Array | number[]} bones
     * @param {Float32Array | number[]} balls
     * @param {Float32Array | number[]} levels
     * @returns {boolean}
     */
    add_clusters(mesh, indices, runs, bones, balls, levels) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val6 = +mesh;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
            try {
                ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(runs, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(bones, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF32ToWasm0(balls, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArrayF32ToWasm0(levels, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_add_clusters(retptr, this.__wbg_ptr, val6, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 !== 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A material drawn by a shader of the page's, with up to 192 floats of that shader's own, its two maps and
     * (the third of `extra`) its volume.
     * @param {number} shader
     * @param {Float32Array | number[]} params
     * @param {Uint32Array | number[]} maps
     * @param {number} key
     * @param {Float32Array | number[]} custom
     * @param {Uint32Array | number[]} extra
     * @returns {number}
     */
    add_custom_material(shader, params, maps, key, custom, extra) {
        const val5 = +shader;
        const val6 = +key;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArrayF32ToWasm0(params, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(maps, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(custom, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArray32ToWasm0(extra, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_add_custom_material(this.__wbg_ptr, val5, ptr0, len0, ptr1, len1, val6, ptr2, len2, ptr3, len3);
        return ret >>> 0;
    }
    /**
     * @param {Float32Array | number[]} params
     * @param {Uint32Array | number[]} maps
     * @param {number} key
     * @returns {number}
     */
    add_material(params, maps, key) {
        const val3 = +key;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(params, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(maps, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_add_material(this.__wbg_ptr, ptr0, len0, ptr1, len1, val3);
        return ret >>> 0;
    }
    /**
     * @param {Float32Array | number[]} positions
     * @param {Float32Array | number[]} normals
     * @param {Float32Array | number[]} uvs
     * @param {Float32Array | number[]} colors
     * @param {number} color_size
     * @param {Uint32Array | number[]} indices
     * @param {Uint16Array | number[]} joints
     * @param {Float32Array | number[]} weights
     * @returns {number}
     */
    add_mesh(positions, normals, uvs, colors, color_size, indices, joints, weights) {
        const val8 = +color_size;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(uvs, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(colors, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray16ToWasm0(joints, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 2, 2); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_add_mesh(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val8, ptr4, len4, ptr5, len5, ptr6, len6);
        return ret >>> 0;
    }
    /**
     * A mesh drawn from mesh `base`'s vertices under indices of its own (`Gpu::add_mesh_sharing`): its id, 0 for
     * none.
     * @param {number} base
     * @param {Uint32Array | number[]} indices
     * @returns {number}
     */
    add_mesh_sharing(base, indices) {
        const val2 = +base;
        const ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_add_mesh_sharing(this.__wbg_ptr, val2, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * A node under `parent` (`u32::MAX`: under nothing), for what moves (nodes.rs): its place, turn and size
     * written by the page into `node_locals`, ten floats a node by its id, and whether it's shown into `node_shown`.
     * @param {number} parent
     * @returns {number}
     */
    add_node(parent) {
        const ret = wasm.engine_add_node(this.__wbg_ptr, parent);
        return ret >>> 0;
    }
    /**
     * Parent-first node indices relative to the batch. The external parent takes each root (u32::MAX).
     * @param {number} parent
     * @param {Uint32Array | number[]} parents
     * @returns {Uint32Array}
     */
    add_node_branch(parent, parents) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +parent;
            const ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_add_node_branch(retptr, this.__wbg_ptr, val2, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v3 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v3;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Like `add_clusters` with worker-prepared meshlets. Each run names the first word
     * and corner count. The next words are its local corners, then the mesh vertex table
     * up to the start of the next run. Invalid input or an unavailable pool returns false.
     * @param {number} mesh
     * @param {Uint32Array | number[]} indices
     * @param {Uint32Array | number[]} runs
     * @param {Uint32Array | number[]} bones
     * @param {Float32Array | number[]} balls
     * @param {Float32Array | number[]} levels
     * @returns {boolean}
     */
    add_packed_clusters(mesh, indices, runs, bones, balls, levels) {
        const val6 = +mesh;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
        try {
            ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(runs, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray32ToWasm0(bones, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(balls, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF32ToWasm0(levels, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_add_packed_clusters(this.__wbg_ptr, val6, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4);
        return ret !== 0;
    }
    /**
     * A complete mesh from `pack_mesh`, with no vertex conversion or bounds scan on the renderer.
     * @param {Uint8Array | number[]} bytes
     * @returns {number}
     */
    add_packed_mesh(bytes) {
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_add_packed_mesh(this.__wbg_ptr, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * A clustered mesh handed over: its vertices (`positions` and `normals` three floats each, `uvs` two), its
     * indices (every level's clusters, a run each) and each cluster's run (two numbers each: its first index and
     * how many, at most 384). Its id, for `add_pulled_tests`; 0 where the engine has none (WebGL2).
     * @param {Float32Array | number[]} positions
     * @param {Float32Array | number[]} normals
     * @param {Float32Array | number[]} uvs
     * @param {Uint32Array | number[]} indices
     * @param {Uint32Array | number[]} runs
     * @returns {number}
     */
    add_pulled(positions, normals, uvs, indices, runs) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
            try {
                ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArrayF32ToWasm0(uvs, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
                ptr4 = passArray32ToWasm0(runs, wasm.__wbindgen_export);
                len4 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_add_pulled(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Its clusters as the GPU's cut tests them (`TEST_FLOATS`, 16 each: the ball its error is measured over, its
     * parents', the ball round its triangles, then its error, its parents' and its number), those whose parents'
     * errors are largest first (`Clustered::tests`).
     * @param {number} id
     * @param {Float32Array | number[]} tests
     */
    add_pulled_tests(id, tests) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +id;
            const ptr0 = passArrayF32ToWasm0(tests, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_add_pulled_tests(retptr, this.__wbg_ptr, val2, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A shader of the page's: WGSL for the lit shader's two hooks (lit/*.wgsl). Its id.
     * @param {string} hooks
     * @returns {number}
     */
    add_shader(hooks) {
        const ptr0 = passStringToWasm0(hooks, wasm.__wbindgen_export, wasm.__wbindgen_export2);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_add_shader(this.__wbg_ptr, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * A skin whose bones follow the nodes `joints`, each bound with its inverse in `inverses`, 16 floats a bone.
     * @param {Uint32Array | number[]} joints
     * @param {Float32Array | number[]} inverses
     * @returns {number}
     */
    add_skin(joints, inverses) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(joints, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(inverses, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_add_skin(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * A map from its RGBA bytes; 0 if they don't fit its size.
     * @param {number} width
     * @param {number} height
     * @param {Uint8Array | number[]} pixels
     * @param {boolean} srgb
     * @returns {number}
     */
    add_texture(width, height, pixels, srgb) {
        const val2 = +width;
        const val3 = +height;
        const val4 = +srgb;
        const ptr0 = passArray8ToWasm0(pixels, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_add_texture(this.__wbg_ptr, val2, val3, ptr0, len0, val4);
        return ret >>> 0;
    }
    /**
     * A map copied on the GPU from a picture of the page's (a canvas, an image, a bitmap), its foot at v 0 if
     * `flip`; 0 for a kind it can't take.
     * @param {any} source
     * @param {boolean} srgb
     * @param {boolean} flip
     * @returns {number}
     */
    add_texture_from(source, srgb, flip) {
        const ret = wasm.engine_add_texture_from(this.__wbg_ptr, source, srgb, flip);
        return ret >>> 0;
    }
    /**
     * A volume (a 3D map), a byte a cell; 0 if they don't fit its size.
     * @param {number} width
     * @param {number} height
     * @param {number} depth
     * @param {Uint8Array | number[]} cells
     * @returns {number}
     */
    add_volume(width, height, depth, cells) {
        const val2 = +width;
        const val3 = +height;
        const val4 = +depth;
        const ptr0 = passArray8ToWasm0(cells, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_add_volume(this.__wbg_ptr, val2, val3, val4, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * Apply all queued changes, even if only the newest frame will be drawn.
     * @param {Uint8Array | number[]} data
     */
    apply_changes(data) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_apply_changes(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The batches whose pipeline was first met in a frame's draw (`Gpu::asked_in_draw`): place, material and
     * mesh each, flat.
     * @returns {Uint32Array}
     */
    asked_in_draw() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_asked_in_draw(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Which graphics backend the engine booted on: `"webgl2"` or `"webgpu"`.
     * @returns {string}
     */
    backend() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_backend(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * The light of a world lit by its sky, baked into the light cache (`Gpu::bake_diffuse`: two bounces of diffuse
     * light): `grid` the volume's low corner, its high and a cell's side (m), each of `boxes` ten floats (its
     * middle, its half sizes, its turn round y and its colour: what stands, and how much of each colour it sends
     * on), `lamps` eight floats each (place and reach, colour and the cosine of its cone: -1 a point's), and
     * `light` the way toward the sun, its light and the sky's (three floats each). Within the volume what it
     * keeps stands for the sky's fill. Whether it was baked: not, for a volume over 256 cells a side or over a
     * million of them, or a number that isn't one.
     * @param {Float32Array | number[]} grid
     * @param {Float32Array | number[]} boxes
     * @param {Float32Array | number[]} lamps
     * @param {Float32Array | number[]} light
     * @returns {boolean}
     */
    bake_diffuse(grid, boxes, lamps, light) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArrayF32ToWasm0(grid, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(boxes, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(lamps, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(light, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_bake_diffuse(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3);
        return ret !== 0;
    }
    /**
     * A face of a lamp's shadow drawn (`Engine::bake_lamp_face`).
     * @param {number} layer
     * @param {number} records
     * @param {number} bone_floats
     */
    bake_lamp_face(layer, records, bone_floats) {
        wasm.engine_bake_lamp_face(this.__wbg_ptr, layer, records, bone_floats);
    }
    /**
     * The still lights baked into the light cache (`Engine::bake_lights`): `bounds` the volume's low corner and
     * its high, `lights` eight floats each, the first `casters` records what stands still, `shelter` its box and
     * its walls' tops. How many cells it's made of.
     * @param {Float32Array | number[]} bounds
     * @param {number} cell
     * @param {Float32Array | number[]} lights
     * @param {number} casters
     * @param {number} near
     * @param {Float32Array | number[]} shelter
     * @returns {number}
     */
    bake_lights(bounds, cell, lights, casters, near, shelter) {
        const val4 = +cell;
        const val5 = +casters;
        const val6 = +near;
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArrayF32ToWasm0(bounds, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(lights, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(shelter, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_bake_lights(this.__wbg_ptr, ptr0, len0, val4, ptr1, len1, val5, val6, ptr2, len2);
        return ret;
    }
    /**
     * The still lights' bake's next step (`Engine::bake_step`), at the head of a frame, before its records:
     * whether more is left. The game takes them, so it knows the frame its lights move into the volume.
     * @returns {boolean}
     */
    bake_step() {
        const ret = wasm.engine_bake_step(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Whether the still lights' bake is still under way (`bake_step`).
     * @returns {boolean}
     */
    baking() {
        const ret = wasm.engine_baking(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Where the page writes the skinned meshes' bones, 16 floats each, with room for `floats`.
     * @param {number} floats
     * @returns {number}
     */
    bones(floats) {
        const ret = wasm.engine_bones(this.__wbg_ptr, floats);
        return ret >>> 0;
    }
    /**
     * Each part's time in the last frame broken down whose stamps have come back (ms), then how many passes
     * it was stamped in, how many frames have been, and whether one's are on their way (1). Read with no frame drawn: it asks for what's come.
     * @returns {Float32Array}
     */
    breakdown() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_breakdown(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The last frame broken down's parts' times by each shader of the page's that drew in them, three numbers
     * each: the part's place among `breakdown_names`, the shader's id (`add_shader`'s), its time (ms).
     * @returns {Float32Array}
     */
    breakdown_by_shader() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_breakdown_by_shader(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The parts' names, one a line, in the order `breakdown` has their times.
     * @returns {string}
     */
    breakdown_names() {
        let deferred1_0;
        let deferred1_1;
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_breakdown_names(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            deferred1_0 = r0;
            deferred1_1 = r1;
            return getStringFromWasm0(r0, r1);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
            wasm.__wbindgen_export3(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Solid draws, reused draws, discarded draws, object bytes, bone bytes, then instance_counts.
     * @returns {Uint32Array}
     */
    command_counts() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_command_counts(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The engine drawing to `canvas`, at the canvas's own size; with `hdr`, the canvas made in extended range where
     * the browser can make one (`hdr()` says whether it did).
     * @param {HTMLCanvasElement} canvas
     * @param {boolean} hdr
     * @returns {Promise<Engine>}
     */
    static create(canvas, hdr) {
        const ret = wasm.engine_create(canvas, hdr);
        return ret;
    }
    /**
     * A dedicated worker owns the surface and GPU. Input remains with the original page element.
     * @param {OffscreenCanvas} canvas
     * @param {boolean} hdr
     * @returns {Promise<Engine>}
     */
    static create_offscreen(canvas, hdr) {
        const ret = wasm.engine_create_offscreen(canvas, hdr);
        return ret;
    }
    /**
     * A body running `program` on `nodes` (its rig's joints, the root first), each as `joints` has it (14 numbers:
     * place, angles, their order, quaternion, size), its parents in the rig (-1 the root's), its named joints in the
     * rig's `Named` order, its legs' lengths and whether it walks: its id, or why it can't run.
     * @param {number} program
     * @param {Uint32Array | number[]} nodes
     * @param {Int32Array | number[]} parents
     * @param {Uint32Array | number[]} named
     * @param {number} thigh
     * @param {number} shin
     * @param {boolean} walks
     * @param {Float64Array | number[]} joints
     * @returns {number}
     */
    crowd_add(program, nodes, parents, named, thigh, shin, walks, joints) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val5 = +program;
            const val6 = +thigh;
            const val7 = +shin;
            const val8 = +walks;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(named, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF64ToWasm0(joints, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 8, 8); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_crowd_add(retptr, this.__wbg_ptr, val5, ptr0, len0, ptr1, len1, ptr2, len2, val6, val7, val8, ptr3, len3);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A body the crowd draws itself as `form`, on no nodes: a rig of `parents.len()` joints, the rest as
     * `crowd_add`'s. Its id, or why it can't run.
     * @param {number} program
     * @param {number} form
     * @param {Int32Array | number[]} parents
     * @param {Uint32Array | number[]} named
     * @param {number} thigh
     * @param {number} shin
     * @param {boolean} walks
     * @param {Float64Array | number[]} joints
     * @returns {number}
     */
    crowd_add_drawn(program, form, parents, named, thigh, shin, walks, joints) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val4 = +program;
            const val5 = +form;
            const val6 = +thigh;
            const val7 = +shin;
            const val8 = +walks;
            let ptr0, len0, ptr1, len1, ptr2, len2;
            try {
                ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(named, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArrayF64ToWasm0(joints, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 8, 8); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_crowd_add_drawn(retptr, this.__wbg_ptr, val4, val5, ptr0, len0, ptr1, len1, val6, val7, val8, ptr2, len2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A crowd begun again, empty, each body reading `inputs` inputs and writing `outputs` outputs.
     * @param {number} inputs
     * @param {number} outputs
     */
    crowd_begin(inputs, outputs) {
        wasm.engine_crowd_begin(this.__wbg_ptr, inputs, outputs);
    }
    /**
     * How fast a body's legs step against its cycle (1 with no legs).
     * @param {number} body
     * @returns {number}
     */
    crowd_cadence(body) {
        const ret = wasm.engine_crowd_cadence(this.__wbg_ptr, body);
        return ret;
    }
    /**
     * What the last frame drew of the crowd's own bodies: their records, their bones' floats, and how many bodies
     * were out of view.
     * @returns {Float32Array}
     */
    crowd_drawn() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_crowd_drawn(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A body let go.
     * @param {number} body
     */
    crowd_drop(body) {
        wasm.engine_crowd_drop(this.__wbg_ptr, body);
    }
    /**
     * Where the page writes each body's flags, a byte a body (1 posed this frame, 2 its legs on). Adding a body may
     * move it.
     * @returns {number}
     */
    crowd_flags() {
        const ret = wasm.engine_crowd_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A form of drawn bodies reaching `reach` from their roots, its skinned pieces on `joints`' bones (each a joint
     * of the rig), bound with `inverses` (16 floats a bone): its id.
     * @param {number} reach
     * @param {Uint32Array | number[]} joints
     * @param {Float32Array | number[]} inverses
     * @returns {number}
     */
    crowd_form(reach, joints, inverses) {
        const val3 = +reach;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(joints, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(inverses, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_crowd_form(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * A form cut to its first `pieces` pieces.
     * @param {number} form
     * @param {number} pieces
     */
    crowd_form_cut(form, pieces) {
        wasm.engine_crowd_form_cut(this.__wbg_ptr, form, pieces);
    }
    /**
     * Piece `at` of a form set (one past its last: added): its record as the page writes one, its record from afar
     * (empty: none), the joint it's placed by (below 0: on the form's bones), its matrix after it (16 floats), and
     * the output its glow follows (below 0: none) with the value its light was made with. False where it can't be.
     * @param {number} form
     * @param {number} at
     * @param {Float32Array | number[]} record
     * @param {Float32Array | number[]} far
     * @param {number} joint
     * @param {Float32Array | number[]} offset
     * @param {number} glow
     * @param {number} made
     * @returns {boolean}
     */
    crowd_form_piece(form, at, record, far, joint, offset, glow, made) {
        const val4 = +form;
        const val5 = +at;
        const val6 = +joint;
        const val7 = +glow;
        const val8 = +made;
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArrayF32ToWasm0(record, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(far, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(offset, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_crowd_form_piece(this.__wbg_ptr, val4, val5, ptr0, len0, ptr1, len1, val6, ptr2, len2, val7, val8);
        return ret !== 0;
    }
    /**
     * Where the page writes each body's inputs, the crowd's count a body by its id. Adding a body may move it.
     * @returns {number}
     */
    crowd_inputs() {
        const ret = wasm.engine_crowd_inputs(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A drawn body's joint in the world as it's posed now, 16 numbers column by column (empty: no such joint).
     * @param {number} body
     * @param {number} joint
     * @returns {Float64Array}
     */
    crowd_joint_world(body, joint) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_crowd_joint_world(retptr, this.__wbg_ptr, body, joint);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A drawn body's joints as it's posed now, ten floats a joint in its rig's order (the root's its row): where
     * they are, until the next ask. How many joints (0: no such body) is `crowd_joints_read`.
     * @param {number} body
     * @returns {number}
     */
    crowd_joints_of(body) {
        const ret = wasm.engine_crowd_joints_of(this.__wbg_ptr, body);
        return ret >>> 0;
    }
    /**
     * How many floats the last `crowd_joints_of` gave.
     * @returns {number}
     */
    crowd_joints_read() {
        const ret = wasm.engine_crowd_joints_read(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether a body's walk cycle may set off now: none while its legs walk, or with no legs (`crowd_set_off` would
     * give its phase back as it is).
     * @param {number} body
     * @returns {boolean}
     */
    crowd_may_set_off(body) {
        const ret = wasm.engine_crowd_may_set_off(this.__wbg_ptr, body);
        return ret !== 0;
    }
    /**
     * A body on nodes taken off them and drawn by the crowd as `form` again. False where it can't be.
     * @param {number} body
     * @param {number} form
     * @returns {boolean}
     */
    crowd_off_nodes(body, form) {
        const ret = wasm.engine_crowd_off_nodes(this.__wbg_ptr, body, form);
        return ret !== 0;
    }
    /**
     * A drawn body put onto `nodes` (one a joint, in its rig's order), its pose's state kept: posed onto them and
     * drawn by them from now on. False where it can't be.
     * @param {number} body
     * @param {Uint32Array | number[]} nodes
     * @returns {boolean}
     */
    crowd_onto_nodes(body, nodes) {
        const val2 = +body;
        const ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_crowd_onto_nodes(this.__wbg_ptr, val2, ptr0, len0);
        return ret !== 0;
    }
    /**
     * Where each body's outputs are, as its last pose wrote them. Adding a body may move it.
     * @returns {number}
     */
    crowd_outputs() {
        const ret = wasm.engine_crowd_outputs(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes each drawn body's own numbers (`plan::OWN_FLOATS` a body by its id), handed to its
     * every record. Adding a body may move it.
     * @returns {number}
     */
    crowd_own() {
        const ret = wasm.engine_crowd_own(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A pose program from its numbers (three an instruction), checked: its id, or why it's refused.
     * @param {Float64Array | number[]} numbers
     * @returns {number}
     */
    crowd_program(numbers) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_crowd_program(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Where the page writes each drawn body's root in the world, ten floats a body by its id (its place, its turn
     * as a quaternion, its size). Adding a body may move it.
     * @returns {number}
     */
    crowd_roots() {
        const ret = wasm.engine_crowd_roots(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A body's walk cycle setting off from standing, its root at `root_world` (16 numbers): the phase it starts at.
     * @param {number} body
     * @param {number} phase
     * @param {Float64Array | number[]} root_world
     * @returns {number}
     */
    crowd_set_off(body, phase, root_world) {
        const val2 = +body;
        const val3 = +phase;
        const ptr0 = passArrayF64ToWasm0(root_world, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_crowd_set_off(this.__wbg_ptr, val2, val3, ptr0, len0);
        return ret;
    }
    /**
     * A drawn body's walk cycle setting off from standing, its root where its row has it: the phase it starts at.
     * @param {number} body
     * @param {number} phase
     * @returns {number}
     */
    crowd_set_off_drawn(body, phase) {
        const ret = wasm.engine_crowd_set_off_drawn(this.__wbg_ptr, body, phase);
        return ret;
    }
    /**
     * A body's feet's shapes (sole, toe, heel, the left then the right).
     * @param {number} body
     * @param {Float64Array | number[]} numbers
     */
    crowd_shape(body, numbers) {
        const val2 = +body;
        const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_crowd_shape(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Where the page writes each drawn body's shown byte (1 drawn, 2 its casters too, 4 from afar). Adding a body
     * may move it.
     * @returns {number}
     */
    crowd_shown() {
        const ret = wasm.engine_crowd_shown(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A clustered mesh drawn from the next frame on as its kept rows, with `material`, its cut made on the GPU
     * for `view` (21 floats: the view and projection, the eye, how many pixels a metre takes a metre off, the
     * largest error drawn in pixels). Called each frame the view moves; no rows draws nothing.
     * @param {number} id
     * @param {number} material
     * @param {Float32Array | number[]} view
     */
    cut_pulled(id, material, view) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +id;
            const val3 = +material;
            const ptr0 = passArrayF32ToWasm0(view, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_cut_pulled(retptr, this.__wbg_ptr, val2, val3, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * What keeps the scene from being drawn straight onto the screen now, a bit each: 1 the screen has no sRGB
     * view, 2 more than one sample a pixel, 4 the scene isn't the screen's size, 8 a photo's look, 16 the grade
     * draws HDR, 32 the game didn't ask for it (none: it is, or will be once its making's pipelines are made).
     * @returns {number}
     */
    direct_blocks() {
        const ret = wasm.engine_direct_blocks(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} red
     * @param {number} green
     * @param {number} blue
     */
    draw_changes(red, green, blue) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_draw_changes(retptr, this.__wbg_ptr, red, green, blue);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A record drawn on a node every frame it's seen: `record` as the page writes one, its matrix the node's after
     * `offset` (16 floats) where `placed`, else `offset` alone; on `skin`'s bones (`u32::MAX`: none); culled by a
     * sphere `reach` round the node (0: not here).
     * @param {number} node
     * @param {Float32Array | number[]} record
     * @param {Float32Array | number[]} offset
     * @param {boolean} placed
     * @param {number} skin
     * @param {number} reach
     * @returns {number}
     */
    draw_on_node(node, record, offset, placed, skin, reach) {
        const val3 = +node;
        const val4 = +placed;
        const val5 = +skin;
        const val6 = +reach;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(record, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(offset, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_draw_on_node(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1, val4, val5, val6);
        return ret >>> 0;
    }
    /**
     * The last frame's bodies, four floats each (`plan::BODY`).
     * @returns {Float32Array}
     */
    drawn_bodies() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_drawn_bodies(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The last frame's bones, as its records read them.
     * @returns {Float32Array}
     */
    drawn_bones() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_drawn_bones(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * What the last frame's planned draws drew, mesh by mesh (`Engine::drawn_by_mesh`), for a harness to say what
     * its triangles went on: three numbers a mesh, its id, the triangles the scene drew of it and those the sun's
     * shadow drew of it.
     * @returns {Float64Array}
     */
    drawn_by_mesh() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_drawn_by_mesh(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The last frame as the engine drew it (`drawn_frame`): its records, the page's, the nodes', the crowd's and
     * the kept ones drawn. A tape writes these down, so its replay draws what the frame drew.
     * @returns {Float32Array}
     */
    drawn_records() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_drawn_records(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Whether the scene is drawn straight onto the screen now (`Gpu::draws_direct`).
     * @returns {boolean}
     */
    draws_direct() {
        const ret = wasm.engine_draws_direct(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Mesh `mesh`'s clusters let go: drawn as any mesh again.
     * @param {number} mesh
     */
    drop_clusters(mesh) {
        wasm.engine_drop_clusters(this.__wbg_ptr, mesh);
    }
    /**
     * @param {number} id
     */
    drop_instances(id) {
        wasm.engine_drop_instances(this.__wbg_ptr, id);
    }
    /**
     * A run of kept records let go.
     * @param {number} first
     * @param {number} count
     */
    drop_kept(first, count) {
        wasm.engine_drop_kept(this.__wbg_ptr, first, count);
    }
    /**
     * The light cache let go (`Gpu::drop_lights`).
     */
    drop_lights() {
        wasm.engine_drop_lights(this.__wbg_ptr);
    }
    /**
     * @param {number} id
     */
    drop_material(id) {
        wasm.engine_drop_material(this.__wbg_ptr, id);
    }
    /**
     * @param {number} id
     */
    drop_mesh(id) {
        wasm.engine_drop_mesh(this.__wbg_ptr, id);
    }
    /**
     * A node let go.
     * @param {number} id
     */
    drop_node(id) {
        wasm.engine_drop_node(this.__wbg_ptr, id);
    }
    /**
     * A record drawn on a node let go.
     * @param {number} id
     */
    drop_node_drawn(id) {
        wasm.engine_drop_node_drawn(this.__wbg_ptr, id);
    }
    /**
     * A skin let go.
     * @param {number} id
     */
    drop_skin(id) {
        wasm.engine_drop_skin(this.__wbg_ptr, id);
    }
    /**
     * @param {number} id
     */
    drop_texture(id) {
        wasm.engine_drop_texture(this.__wbg_ptr, id);
    }
    /**
     * The light cache kept for `place` let go (`Gpu::forget_light_place`).
     * @param {number} place
     */
    forget_light_place(place) {
        wasm.engine_forget_light_place(this.__wbg_ptr, place);
    }
    /**
     * Where the page writes the frame's globals (`Globals` in common.wgsl).
     * @returns {number}
     */
    globals() {
        const ret = wasm.engine_globals(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether the canvas can be drawn in extended range: a float16 canvas whose values past 1 show brighter than the
     * screen's white on a display in HDR mode. The grade's HDR numbers (`Pass.hdr`) say what it draws there. It's
     * configured SDR while the scene is drawn straight onto it (`screen_hdr` says how it is now).
     * @returns {boolean}
     */
    hdr() {
        const ret = wasm.engine_hdr(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Whether the next frame leaves the sun's shadow as it was last drawn: the page draws it in turns.
     * The frames drawn with none of the nodes' draws, or with them again: for a profile of what a frame costs
     * with nothing in it (its passes, its particles).
     * @param {boolean} hidden
     */
    hide_nodes(hidden) {
        wasm.engine_hide_nodes(this.__wbg_ptr, hidden);
    }
    /**
     * A clustered mesh drawn no more (its buffers kept, for drawing again).
     * @param {number} id
     * @param {number} material
     */
    hide_pulled(id, material) {
        wasm.engine_hide_pulled(this.__wbg_ptr, id, material);
    }
    /**
     * @param {boolean} held
     */
    hold_shadow(held) {
        wasm.engine_hold_shadow(this.__wbg_ptr, held);
    }
    /**
     * Shaders of the page's drawn by one module from now on (joined.rs): their materials made after this draw
     * with its pipelines, one compile for them all. Those that place their instances are left as they are. The
     * joined shader's id; 0 if fewer than two could be joined.
     * @param {Uint32Array | number[]} ids
     * @returns {number}
     */
    join_shaders(ids) {
        const ptr0 = passArray32ToWasm0(ids, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_join_shaders(this.__wbg_ptr, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * `count` of the records the page wrote, from the one at `first` on, kept by the engine (kept.rs): what
     * stands still, handed over once and drawn every frame after with no record of the page's. The id of the
     * first, the rest following. Growing what's kept moves this module's memory, as `records` does.
     * @param {number} first
     * @param {number} count
     * @returns {number}
     */
    keep(first, count) {
        const ret = wasm.engine_keep(this.__wbg_ptr, first, count);
        return ret >>> 0;
    }
    /**
     * Whether a frame drawn over a still scene (`render_over`) lays a kept picture of it where the scene is drawn
     * straight onto the screen, on by default; off, each draws the scene again.
     * @param {boolean} on
     */
    keep_over(on) {
        wasm.engine_keep_over(this.__wbg_ptr, on);
    }
    /**
     * How many records the engine keeps.
     * @returns {number}
     */
    kept() {
        const ret = wasm.engine_kept(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * How many of the screen's cells the particles drawn marked a frame or two ago, then how many there are
     * (`Gpu::low_cells_marked`).
     * @returns {Uint32Array}
     */
    low_cells_marked() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_low_cells_marked(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Outline style `style` drawn no more, from the next frame on.
     * @param {number} style
     */
    no_outline_style(style) {
        wasm.engine_no_outline_style(this.__wbg_ptr, style);
    }
    /**
     * Where the page writes each record drawn on a node's glow (`plan::GLOW`: its light times one and this), a float
     * a record by its id. Drawing a record may move it.
     * @returns {number}
     */
    node_drawn_glows() {
        const ret = wasm.engine_node_drawn_glows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes the nodes' numbers, ten floats a node by its id. Adding a node may move it.
     * @returns {number}
     */
    node_locals() {
        const ret = wasm.engine_node_locals(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where every node's matrix under its parent is, 16 floats a node by its id, as last placed.
     * @returns {number}
     */
    node_matrices() {
        const ret = wasm.engine_node_matrices(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes each node's own numbers, 8 floats a node by its id, handed to every record drawn on it
     * (`plan::OWN`). Adding a node may move it.
     * @returns {number}
     */
    node_own() {
        const ret = wasm.engine_node_own(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes whether each node is shown, a byte a node by its id. Adding a node may move it.
     * @returns {number}
     */
    node_shown() {
        const ret = wasm.engine_node_shown(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where every node's matrix is, 16 floats a node by its id, as last placed. Adding a node may move it.
     * @returns {number}
     */
    node_worlds() {
        const ret = wasm.engine_node_worlds(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * What the last frame drew of the nodes: their records, their bones' floats, how many were out of view, and
     * how many nodes are held.
     * @returns {Float32Array}
     */
    nodes_drawn() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_nodes_drawn(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Instances of mesh `mesh`'s draws that count their own (a crowd's) outlined from the next frame on, six
     * numbers each: the instance's number, its style, and where its sphere stands (x, y, z) and its radius, which
     * the engine culls it by and frames the outline round. None: none of that mesh's.
     * @param {number} mesh
     * @param {Float32Array | number[]} outlined
     */
    outline_instances(mesh, outlined) {
        const val2 = +mesh;
        const ptr0 = passArrayF32ToWasm0(outlined, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_outline_instances(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Node `node` and everything under it outlined in `style` (0 to 3) from the next frame on, wherever the
     * camera sees it; a style past 3 (`u32::MAX`), not outlined.
     * @param {number} node
     * @param {number} style
     */
    outline_node(node, style) {
        wasm.engine_outline_node(this.__wbg_ptr, node, style);
    }
    /**
     * Outline style `style` (0 to 3) from the next frame on: `red`, `green`, `blue` as the screen shows them, at
     * `opacity` (0 to 1), its line `line` screen pixels wide and its soft glow reaching `glow` past it. What's
     * outlined in a style is named by `outline_node`, `outline_instances`, or its records' flags (`OUTLINED`,
     * `ALSO_OUTLINED` with the style's bits, plan.rs). The engine finds where on the screen it is.
     * @param {number} style
     * @param {number} red
     * @param {number} green
     * @param {number} blue
     * @param {number} opacity
     * @param {number} line
     * @param {number} glow
     */
    outline_style(style, red, green, blue, opacity, line, glow) {
        wasm.engine_outline_style(this.__wbg_ptr, style, red, green, blue, opacity, line, glow);
    }
    /**
     * The overlay's atlas made `side` pixels square, cleared, if it isn't so already.
     * @param {number} side
     */
    overlay_atlas(side) {
        wasm.engine_overlay_atlas(this.__wbg_ptr, side);
    }
    /**
     * The `width` by `height` pixels of a canvas of the page's from `from_x`, `from_y` copied into the atlas at `x`,
     * `y`, its colours premultiplied by its alpha (as the overlay draws them); false for a source it can't take.
     * (Read where the page painted them: copied to a canvas's top left first, each run was drawn twice on the CPU.)
     * @param {any} source
     * @param {number} from_x
     * @param {number} from_y
     * @param {number} width
     * @param {number} height
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    overlay_paint(source, from_x, from_y, width, height, x, y) {
        const ret = wasm.engine_overlay_paint(this.__wbg_ptr, source, from_x, from_y, width, height, x, y);
        return ret !== 0;
    }
    /**
     * The atlas packed again on the GPU: made anew `side` pixels square, each of `moves` (six numbers a picture: from
     * x, y, to x, y, width, height) copied over from the old one.
     * @param {number} side
     * @param {Uint32Array | number[]} moves
     */
    overlay_repack(side, moves) {
        const val2 = +side;
        const ptr0 = passArray32ToWasm0(moves, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_overlay_repack(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * The overlay's rows from the next frame on (`ROW_FLOATS` each: a box of the screen in its pixels, its slot's
     * corners' uv, its share), over a screen of `width` by `height` pixels; none, nothing laid over it.
     * @param {Float32Array | number[]} rows
     * @param {number} width
     * @param {number} height
     */
    overlay_rows(rows, width, height) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArrayF32ToWasm0(rows, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_overlay_rows(this.__wbg_ptr, ptr0, len0, val2, val3);
    }
    /**
     * @param {Uint8Array | number[]} bytes
     * @param {number} w
     * @param {number} h
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    paint_pixels(bytes, w, h, x, y) {
        const val2 = +w;
        const val3 = +h;
        const val4 = +x;
        const val5 = +y;
        const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_paint_pixels(this.__wbg_ptr, ptr0, len0, val2, val3, val4, val5);
        return ret !== 0;
    }
    /**
     * How many of pool `which`'s particles were alive a frame or two ago (the GPU's count).
     * @param {number} which
     * @returns {number}
     */
    particles_alive(which) {
        const ret = wasm.engine_particles_alive(this.__wbg_ptr, which);
        return ret >>> 0;
    }
    /**
     * The most pixels a frame's particles may cover, a share of the scene's (0: no budget): past it a share of
     * them is drawn, each brighter by the light of those let go.
     * @param {number} share
     */
    particles_budget(share) {
        wasm.engine_particles_budget(this.__wbg_ptr, share);
    }
    /**
     * Pool `which`'s particles let go (below 0: every pool's).
     * @param {number} which
     */
    particles_clear(which) {
        wasm.engine_particles_clear(this.__wbg_ptr, which);
    }
    /**
     * The pixels the particles covered as of a frame or two ago, every layer: what a phone's GPU pays for them.
     * @returns {number}
     */
    particles_fill() {
        const ret = wasm.engine_particles_fill(this.__wbg_ptr);
        return ret;
    }
    /**
     * The share of the particles drawn to fit the budget (1: all).
     * @returns {number}
     */
    particles_kept() {
        const ret = wasm.engine_particles_kept(this.__wbg_ptr);
        return ret;
    }
    /**
     * Pool `which` (0 blended by its alpha, 1 added) made with room for `capacity` particles in each band of life,
     * none alive (each band's ring starts small and grows as it needs to, up to that).
     * @param {number} which
     * @param {number} capacity
     */
    particles_make(which, capacity) {
        wasm.engine_particles_make(this.__wbg_ptr, which, capacity);
    }
    /**
     * How many slots pool `which`'s rings move and draw a frame: those alive and the dead among them.
     * @param {number} which
     * @returns {number}
     */
    particles_moved(which) {
        const ret = wasm.engine_particles_moved(this.__wbg_ptr, which);
        return ret >>> 0;
    }
    /**
     * Whether pool `which` is drawn.
     * @param {number} which
     * @param {boolean} shown
     */
    particles_show(which, shown) {
        wasm.engine_particles_show(this.__wbg_ptr, which, shown);
    }
    /**
     * `particles` spawned into pool `which`, 20 floats each (`PARTICLE_FLOATS`: where it is and its life; its
     * velocity and its whole life; its sizes at birth and death, its alpha, its gravity; its first colour and its
     * drag; its last colour and how high the ground it falls to is, m).
     * @param {number} which
     * @param {Float32Array | number[]} particles
     */
    particles_spawn(which, particles) {
        const val2 = +which;
        const ptr0 = passArrayF32ToWasm0(particles, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_particles_spawn(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Every particle moved on by `dt` s at the next frame.
     * @param {number} dt
     */
    particles_step(dt) {
        wasm.engine_particles_step(this.__wbg_ptr, dt);
    }
    /**
     * Each particle spawned from here on spawned `times` times, a little apart: a harness's, to find how many
     * the engine holds.
     * @param {number} times
     */
    particles_times(times) {
        wasm.engine_particles_times(this.__wbg_ptr, times);
    }
    /**
     * The fill the particles would have had every one been drawn, as of a frame or two ago (pixels).
     * @returns {number}
     */
    particles_whole_fill() {
        const ret = wasm.engine_particles_whole_fill(this.__wbg_ptr);
        return ret;
    }
    /**
     * The page's pipeline `number` is made (`Gpu::pipeline_made`).
     * @param {number} number
     */
    pipeline_made(number) {
        wasm.engine_pipeline_made(this.__wbg_ptr, number);
    }
    /**
     * Every node's matrix made now, ahead of the frame, for the page to read back (`node_worlds`).
     */
    place_nodes() {
        wasm.engine_place_nodes(this.__wbg_ptr);
    }
    /**
     * The frame's time read if it has come back, with no frame drawn (`stats` says when it has).
     */
    poll_clock() {
        wasm.engine_poll_clock(this.__wbg_ptr);
    }
    /**
     * What the pool drew last frame: its things, its draws (a material each), and the triangles of the levels it
     * chose, before the cut left out what's out of view.
     * @returns {Uint32Array}
     */
    pool_drawn() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_pool_drawn(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The pool's vertex buffer in bytes: as made, as taken, and as taken by meshes let go (packed away once they
     * take half); and the meshes it refused for want of room, past the device's largest buffer (each drawn as any
     * mesh).
     * @returns {Float64Array}
     */
    pool_held() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_pool_held(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Every flagged body posed onto its nodes, from its root as the page wrote it: how many were posed.
     * @returns {number}
     */
    pose_crowd() {
        const ret = wasm.engine_pose_crowd(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Compile the backend's temporal resolves before play, even on a level with no history.
     */
    prepare_temporal_aa() {
        wasm.engine_prepare_temporal_aa(this.__wbg_ptr);
    }
    /**
     * The wind's pipelines made now, if they aren't yet: early in a boot, so they've compiled by the time a logo
     * blows (made as it blew, its first frame would wait for them).
     */
    prepare_wind() {
        wasm.engine_prepare_wind(this.__wbg_ptr);
    }
    /**
     * @param {Float32Array | number[]} packet
     * @param {number} red
     * @param {number} green
     * @param {number} blue
     */
    present(packet, red, green, blue) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +red;
            const val3 = +green;
            const val4 = +blue;
            const ptr0 = passArrayF32ToWasm0(packet, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_present(retptr, this.__wbg_ptr, ptr0, len0, val2, val3, val4);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A shadow face has its own globals and records, which the next face overwrites.
     * @param {number} layer
     * @param {Float32Array | number[]} packet
     */
    present_face(layer, packet) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +layer;
            const ptr0 = passArrayF32ToWasm0(packet, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_present_face(retptr, this.__wbg_ptr, val2, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The paced light cache has to use the caster records captured on the producer at issue time.
     * @param {Float32Array | number[]} packet
     * @param {Float32Array | number[]} bounds
     * @param {number} cell
     * @param {Float32Array | number[]} lights
     * @param {number} near
     * @param {Float32Array | number[]} shelter
     */
    present_lights(packet, bounds, cell, lights, near, shelter) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val5 = +cell;
            const val6 = +near;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passArrayF32ToWasm0(packet, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArrayF32ToWasm0(bounds, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArrayF32ToWasm0(lights, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF32ToWasm0(shelter, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_present_lights(retptr, this.__wbg_ptr, ptr0, len0, ptr1, len1, val5, ptr2, len2, val6, ptr3, len3);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Panel rows were laid out on the page, where hits and scrolls are resolved.
     * @param {Uint8Array | number[]} packet
     */
    present_panels(packet) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArray8ToWasm0(packet, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_present_panels(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A material's pipeline for a kind of mesh made ahead of its first draw.
     * @param {number} material
     * @param {boolean} skinned
     * @param {boolean} raw
     */
    ready_material(material, skinned, raw) {
        wasm.engine_ready_material(this.__wbg_ptr, material, skinned, raw);
    }
    /**
     * A material's pipelines by its look's own code made ahead, used from `use_apart` on
     * (`Gpu::ready_material_apart`).
     * @param {number} material
     * @param {boolean} skinned
     * @param {boolean} raw
     * @param {boolean} quarter
     */
    ready_material_apart(material, skinned, raw, quarter) {
        wasm.engine_ready_material_apart(this.__wbg_ptr, material, skinned, raw, quarter);
    }
    /**
     * A material's pipelines as a layer of which the nearest alone is drawn, made ahead of its first draw.
     * @param {number} material
     * @param {boolean} skinned
     * @param {boolean} raw
     * @param {boolean} apart
     */
    ready_material_layers(material, skinned, raw, apart) {
        wasm.engine_ready_material_layers(this.__wbg_ptr, material, skinned, raw, apart);
    }
    /**
     * A material's pipeline that draws it into the outline's mask by its own vertices (a look's hook, a draw that
     * counts its instances: a crowd's), made ahead of its first outline, for a mesh that's `skinned` or not and
     * draws its instances itself (`raw`) or not.
     * @param {number} material
     * @param {boolean} skinned
     * @param {boolean} raw
     */
    ready_material_outline(material, skinned, raw) {
        wasm.engine_ready_material_outline(this.__wbg_ptr, material, skinned, raw);
    }
    /**
     * A material's pool pipelines made ahead of its first draw in the pool (`Gpu::ready_material_pooled`): for
     * a mesh given clusters.
     * @param {number} material
     */
    ready_material_pooled(material) {
        wasm.engine_ready_material_pooled(this.__wbg_ptr, material);
    }
    /**
     * A material's pipeline at a quarter of the scene's pixels where it's drawn straight onto the screen, made
     * ahead of its first draw (`Gpu::ready_material_quarter`).
     * @param {number} material
     * @param {boolean} skinned
     * @param {boolean} raw
     */
    ready_material_quarter(material, skinned, raw) {
        wasm.engine_ready_material_quarter(this.__wbg_ptr, material, skinned, raw);
    }
    /**
     * A material's pipeline that draws it again at the screen's pixels (`set_sharp_drawn`) made ahead of its
     * first draw there, for a mesh that's `skinned` or not: a game asks as it readies what bears lettering.
     * @param {number} material
     * @param {boolean} skinned
     */
    ready_material_sharp(material, skinned) {
        wasm.engine_ready_material_sharp(this.__wbg_ptr, material, skinned);
    }
    /**
     * Where the page writes the frame's records, with room for `count` of them. Growing it moves this module's
     * memory: the page takes its views of it again after each call.
     * @param {number} count
     * @returns {number}
     */
    records(count) {
        const ret = wasm.engine_records(this.__wbg_ptr, count);
        return ret >>> 0;
    }
    /**
     * Release the lamp array. The host must refresh its shadow slots before sampling them again.
     */
    release_lamp_shadows() {
        wasm.engine_release_lamp_shadows(this.__wbg_ptr);
    }
    /**
     * The frame drawn from the first `records` records and `bone_floats` floats of bones the page wrote, over
     * a screen cleared to a colour.
     * @param {number} records
     * @param {number} bone_floats
     * @param {number} red
     * @param {number} green
     * @param {number} blue
     */
    render(records, bone_floats, red, green, blue) {
        wasm.engine_render(this.__wbg_ptr, records, bone_floats, red, green, blue);
    }
    /**
     * The last frame's scene kept and only what's laid over it drawn again (the grade, the outline, the labels,
     * the panels): for a frame whose world, camera and grade are the last frame's and whose UI changed.
     */
    render_over() {
        wasm.engine_render_over(this.__wbg_ptr);
    }
    /**
     * The replayed tape's frame drawn (`replay_tape`).
     */
    render_replayed() {
        wasm.engine_render_replayed(this.__wbg_ptr);
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} params
     * @param {Uint32Array | number[]} maps
     * @param {number} key
     */
    replace_material(id, params, maps, key) {
        const val3 = +id;
        const val4 = +key;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(params, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(maps, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.engine_replace_material(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1, val4);
    }
    /**
     * A tape's things handed to this engine and its frame's records written: its records, its floats of bones,
     * and how many of its records name something the tape never handed over (a harness's: `render_replayed`).
     * @param {Uint8Array | number[]} tape
     * @returns {Uint32Array}
     */
    replay_tape(tape) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArray8ToWasm0(tape, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_replay_tape(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            var r3 = getDataViewMemory0().getInt32(retptr + 4 * 3, true);
            if (r3) {
                throw takeFromExternrefTable0(r2);
            }
            var v2 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v2;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Apply a live producer's id to the immediately following device allocation.
     * @param {number} id
     */
    reserve_upload(id) {
        wasm.engine_reserve_upload(this.__wbg_ptr, id);
    }
    /**
     * The canvas drawn onto at `width` by `height`, its own pixels: the grade scales the scene up to it, and the
     * outline, the labels and the panels are drawn at it (`resize_scene` is the scene's size).
     * @param {number} width
     * @param {number} height
     */
    resize(width, height) {
        wasm.engine_resize(this.__wbg_ptr, width, height);
    }
    /**
     * The canvas at `width` by `height` and the scene at `scene_width` by `scene_height`, sized together: the
     * way of drawing the frame fits is chosen once, after both (`resize` then `resize_scene` chose it between
     * them too, with one of the two still at its old size).
     * @param {number} width
     * @param {number} height
     * @param {number} scene_width
     * @param {number} scene_height
     */
    resize_both(width, height, scene_width, scene_height) {
        wasm.engine_resize_both(this.__wbg_ptr, width, height, scene_width, scene_height);
    }
    /**
     * The scene drawn at `width` by `height`: a quality level's share of the canvas's pixels, or all of them.
     * @param {number} width
     * @param {number} height
     */
    resize_scene(width, height) {
        wasm.engine_resize_scene(this.__wbg_ptr, width, height);
    }
    /**
     * Actual samples per pixel, including WebGL2's limit of one.
     * @returns {number}
     */
    scene_samples() {
        const ret = wasm.engine_scene_samples(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether the canvas is configured in extended range now (a harness's, and a profile's note).
     * @returns {boolean}
     */
    screen_hdr() {
        const ret = wasm.engine_screen_hdr(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The last frame's rows (`Engine::seen_rows`), six numbers each: the row as a pixel names it, its mesh's id, its
     * material's and where it stands. Read right after the frame that asked, before another is drawn.
     * @returns {Float64Array}
     */
    seen_rows() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_seen_rows(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The light in the air, as a game states it (`Gpu::set_air`: `AIR_FLOATS` numbers).
     * @param {Float32Array | number[]} numbers
     */
    set_air(numbers) {
        const ptr0 = passArrayF32ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_air(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * The bloom's passes drawn or left out, for a profile of the frame.
     * @param {boolean} on
     */
    set_bloom(on) {
        wasm.engine_set_bloom(this.__wbg_ptr, on);
    }
    /**
     * The bloom at the quality level's share of the scene's pixels each way: 1, 0.5, or 0 for none.
     * @param {number} share
     */
    set_bloom_share(share) {
        wasm.engine_set_bloom_share(this.__wbg_ptr, share);
    }
    /**
     * The frames broken down from now on, each pass stamped and the scene a pass for each kind of its draws, or
     * drawn as they are. A frame broken down isn't timed whole (`stats`' time stays the last whole frame's).
     * @param {boolean} on
     */
    set_breakdown(on) {
        wasm.engine_set_breakdown(this.__wbg_ptr, on);
    }
    /**
     * How far the eye opens in the dark: a large area of the frame darker than `goal` brought up toward it,
     * `most` times at most (1: not at all, as by default: the eye only closes to a bright area). For a place
     * whose rooms are lit by daylight through their openings alone; not where the frame is drawn straight onto
     * the screen.
     * @param {number} most
     * @param {number} goal
     */
    set_dark_adaptation(most, goal) {
        wasm.engine_set_dark_adaptation(this.__wbg_ptr, most, goal);
    }
    /**
     * The scene's depth drawn ahead of its shading, or not (`Gpu::set_depth_first`).
     * @param {boolean} on
     */
    set_depth_first(on) {
        wasm.engine_set_depth_first(this.__wbg_ptr, on);
    }
    /**
     * The scene's depth stored as its last pass ends, or let go where nothing reads it after
     * (`Gpu::set_depth_kept`).
     * @param {boolean} on
     */
    set_depth_kept(on) {
        wasm.engine_set_depth_kept(this.__wbg_ptr, on);
    }
    /**
     * The map of what shows round the screen's edges (`Gpu::set_edges_map`).
     * @param {number} texture
     */
    set_edges_map(texture) {
        wasm.engine_set_edges_map(this.__wbg_ptr, texture);
    }
    /**
     * What a game marks `LOW_RES` drawn at a quarter of the scene's pixels where it's drawn straight onto the
     * screen (`Gpu::set_effects_quarter`).
     * @param {boolean} on
     */
    set_effects_quarter(on) {
        wasm.engine_set_effects_quarter(this.__wbg_ptr, on);
    }
    /**
     * A counted draw in the depth drawn first too, or not (`Gpu::set_fields_first`).
     * @param {boolean} on
     */
    set_fields_first(on) {
        wasm.engine_set_fields_first(this.__wbg_ptr, on);
    }
    /**
     * A field's instance its hook asks to be lit lit once as it's placed, or each of its pixels
     * (`Gpu::set_fields_lit`).
     * @param {boolean} on
     */
    set_fields_lit(on) {
        wasm.engine_set_fields_lit(this.__wbg_ptr, on);
    }
    /**
     * A field's instances placed by a pass ahead of its draws, or at every vertex (`Gpu::set_fields_placed`).
     * @param {boolean} on
     */
    set_fields_placed(on) {
        wasm.engine_set_fields_placed(this.__wbg_ptr, on);
    }
    /**
     * Enable or disable film grain at either grade resolution.
     * @param {boolean} enabled
     */
    set_film_grain(enabled) {
        wasm.engine_set_film_grain(this.__wbg_ptr, enabled);
    }
    /**
     * The depth drawn first at the start of the scene's own pass, or in a pass of its own (`Gpu::set_first_in_scene`).
     * @param {boolean} on
     */
    set_first_in_scene(on) {
        wasm.engine_set_first_in_scene(this.__wbg_ptr, on);
    }
    /**
     * Lab comparison of resident instances, direct commands and expanded rows.
     * @param {number} mode
     */
    set_instance_mode(mode) {
        wasm.engine_set_instance_mode(this.__wbg_ptr, mode);
    }
    /**
     * A set of instances: each one's matrix (16 floats) and, if `tints` has them, its colour (4 floats). `id` 0
     * makes a set, another replaces that one's instances. Its id.
     * @param {number} id
     * @param {Float32Array | number[]} matrices
     * @param {Float32Array | number[]} tints
     * @returns {number}
     */
    set_instances(id, matrices, tints) {
        const val3 = +id;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(matrices, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(tints, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_set_instances(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * A kept record's flags set again: a record's own, and 128 where the game hides it.
     * @param {number} id
     * @param {number} flags
     */
    set_kept_flags(id, flags) {
        wasm.engine_set_kept_flags(this.__wbg_ptr, id, flags);
    }
    /**
     * The place's baked lights light a surface at the lower levels as their loop does (`Gpu::set_light_as_loop`).
     * @param {boolean} on
     */
    set_light_as_loop(on) {
        wasm.engine_set_light_as_loop(this.__wbg_ptr, on);
    }
    /**
     * One baked light that's no lamp's read by a strength of its own within its reach
     * (`Gpu::set_light_of_its_own`).
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} reach
     * @param {number} strength
     */
    set_light_of_its_own(x, y, z, reach, strength) {
        wasm.engine_set_light_of_its_own(this.__wbg_ptr, x, y, z, reach, strength);
    }
    /**
     * The light cache read and baked from here on is `place`'s own (`Gpu::set_light_place`).
     * @param {number} place
     */
    set_light_place(place) {
        wasm.engine_set_light_place(this.__wbg_ptr, place);
    }
    /**
     * How bright the baked lights are read, out in the open and under the shelter (`Gpu::set_light_strength`).
     * @param {number} open
     * @param {number} sheltered
     * @param {number} apart
     */
    set_light_strength(open, sheltered, apart) {
        wasm.engine_set_light_strength(this.__wbg_ptr, open, sheltered, apart);
    }
    /**
     * Where the baked lights that are no lamp's reach (`Gpu::set_lights_apart`).
     * @param {Float32Array | number[]} places
     */
    set_lights_apart(places) {
        const ptr0 = passArrayF32ToWasm0(places, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_lights_apart(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * The making of the scene's pipelines a game asks for (`Gpu::set_lit_mode`): by the lit shaders made for
     * the plain levels alone, and straight onto the screen.
     * @param {boolean} plain
     * @param {boolean} direct
     * @param {boolean} bare
     */
    set_lit_mode(plain, direct, bare) {
        wasm.engine_set_lit_mode(this.__wbg_ptr, plain, direct, bare);
    }
    /**
     * The grade's look, a game's own over the frame (`Gpu::set_look`).
     * @param {Float32Array | number[]} numbers
     */
    set_look(numbers) {
        const ptr0 = passArrayF32ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_look(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Each look of a joined shader drawn by pipelines of its own, or all by the joined ones
     * (`Gpu::set_looks_apart`).
     * @param {boolean} on
     */
    set_looks_apart(on) {
        wasm.engine_set_looks_apart(this.__wbg_ptr, on);
    }
    /**
     * Whether the shaders joined from now on pick their material's look by a `switch`, or by an `if` each as they do
     * till told (`Gpu::set_looks_picked`): Apple's GPUs want the `if`s, and the page knows whose it draws on. Told
     * before `join_shaders`.
     * @param {boolean} on
     */
    set_looks_by_switch(on) {
        wasm.engine_set_looks_by_switch(this.__wbg_ptr, on);
    }
    /**
     * What's drawn at a quarter of the screen's pixels laid over the cells it's drawn in alone, or over all of the
     * screen (`Gpu::set_low_cells`).
     * @param {boolean} on
     */
    set_low_cells(on) {
        wasm.engine_set_low_cells(this.__wbg_ptr, on);
    }
    /**
     * The marks laid on the world's surfaces (`Engine::set_marks`: `count` of `marks::FLOATS` numbers each).
     * @param {Float32Array | number[]} numbers
     * @param {number} count
     */
    set_marks(numbers, count) {
        const val2 = +count;
        const ptr0 = passArrayF32ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_marks(this.__wbg_ptr, ptr0, len0, val2);
    }
    /**
     * Material antialiasing strength from 0 (disabled) to 1.
     * @param {number} strength
     */
    set_material_aa(strength) {
        wasm.engine_set_material_aa(this.__wbg_ptr, strength);
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} custom
     */
    set_material_custom(id, custom) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(custom, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_material_custom(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} params
     */
    set_material_params(id, params) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(params, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_material_params(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * A mesh's indices replaced, its vertices kept (`Gpu::set_mesh_indices`): false for no such mesh.
     * @param {number} id
     * @param {Uint32Array | number[]} indices
     * @returns {boolean}
     */
    set_mesh_indices(id, indices) {
        const val2 = +id;
        const ptr0 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_set_mesh_indices(this.__wbg_ptr, val2, ptr0, len0);
        return ret !== 0;
    }
    /**
     * A mesh's vertices written again in place; false if their count changed.
     * @param {number} id
     * @param {Float32Array | number[]} positions
     * @param {Float32Array | number[]} normals
     * @param {Float32Array | number[]} uvs
     * @param {Float32Array | number[]} colors
     * @param {number} color_size
     * @returns {boolean}
     */
    set_mesh_vertices(id, positions, normals, uvs, colors, color_size) {
        const val5 = +id;
        const val6 = +color_size;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(uvs, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(colors, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.engine_set_mesh_vertices(this.__wbg_ptr, val5, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val6);
        return ret !== 0;
    }
    /**
     * The lamps' faces of what moves the next frame draws from its own records marked `MOVER`
     * (`Engine::set_mover_faces`: 21 floats a face, its layer, whether anything is drawn into it, the lamp's place
     * and the face's view).
     * @param {Float32Array | number[]} faces
     */
    set_mover_faces(faces) {
        const ptr0 = passArrayF32ToWasm0(faces, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_mover_faces(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * Compare persistent opaque ranges with the fixed-offset cache in the lab.
     * @param {boolean} enabled
     */
    set_moving_reuse(enabled) {
        wasm.engine_set_moving_reuse(this.__wbg_ptr, enabled);
    }
    /**
     * A record drawn on a node given other flags.
     * @param {number} id
     * @param {number} flags
     */
    set_node_drawn_flags(id, flags) {
        wasm.engine_set_node_drawn_flags(this.__wbg_ptr, id, flags);
    }
    /**
     * Replace a retained draw's mesh, keeping its skin, node, flags and other bindings.
     * @param {number} id
     * @param {number} mesh
     */
    set_node_drawn_mesh(id, mesh) {
        wasm.engine_set_node_drawn_mesh(this.__wbg_ptr, id, mesh);
    }
    /**
     * A node moved under another.
     * @param {number} id
     * @param {number} parent
     */
    set_node_parent(id, parent) {
        wasm.engine_set_node_parent(this.__wbg_ptr, id, parent);
    }
    /**
     * What's over the scene drawn (the edges, the outline, the labels, the panels), or left out
     * (`Gpu::set_over_drawn`).
     * @param {boolean} on
     */
    set_over_drawn(on) {
        wasm.engine_set_over_drawn(this.__wbg_ptr, on);
    }
    /**
     * The particles drawn at a quarter of the scene's pixels where it's drawn straight onto the screen
     * (`Gpu::set_particles_quarter`).
     * @param {boolean} on
     */
    set_particles_quarter(on) {
        wasm.engine_set_particles_quarter(this.__wbg_ptr, on);
    }
    /**
     * For a page that compiles its pipelines aside and leaves out the draws set with one not made yet: `ask`
     * answers the number of the pipeline it was handed last while it's a stand-in, 0 where it's made. No depth is
     * laid for a thing whose shading waits, so what's behind it shows (`Gpu::set_pipelines_aside`).
     * @param {Function} ask
     */
    set_pipelines_aside(ask) {
        wasm.engine_set_pipelines_aside(this.__wbg_ptr, ask);
    }
    /**
     * The scene's maps read plainly, or as they are (`Gpu::set_plain_maps`).
     * @param {boolean} on
     */
    set_plain_maps(on) {
        wasm.engine_set_plain_maps(this.__wbg_ptr, on);
    }
    /**
     * The scene drawn by the lit shaders made for the plain levels alone, or not (`Gpu::set_plain_only`).
     * @param {boolean} on
     */
    set_plain_only(on) {
        wasm.engine_set_plain_only(this.__wbg_ptr, on);
    }
    /**
     * Each of the pool's buffers held to at most `bytes` from now on, as a device of that limit holds them, for a
     * lab: past it the pool packs, then refuses a mesh (drawn as any mesh).
     * @param {number} bytes
     */
    set_pool_most(bytes) {
        wasm.engine_set_pool_most(this.__wbg_ptr, bytes);
    }
    /**
     * The largest error the pool draws, in pixels on the screen (1 by default).
     * @param {number} most
     */
    set_pool_pixels(most) {
        wasm.engine_set_pool_pixels(this.__wbg_ptr, most);
    }
    /**
     * The things drawn of a clustered mesh, kept until changed: `rows` as many rows as things (`ObjectRow`, 32
     * floats each).
     * @param {number} id
     * @param {Float32Array | number[]} rows
     */
    set_pulled_rows(id, rows) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +id;
            const ptr0 = passArrayF32ToWasm0(rows, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.engine_set_pulled_rows(retptr, this.__wbg_ptr, val2, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            if (r1) {
                throw takeFromExternrefTable0(r0);
            }
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The scene's samples a pixel and the sun's shadow map's side, as the page's quality level has them.
     * @param {number} samples
     * @param {number} shadow_size
     */
    set_quality(samples, shadow_size) {
        wasm.engine_set_quality(this.__wbg_ptr, samples, shadow_size);
    }
    /**
     * Commit both `(samples, shadow_size)` and `(plain, direct, bare)` in one step with no intermediate mode rebuild.
     * @param {number} samples
     * @param {number} shadow_size
     * @param {boolean} plain
     * @param {boolean} direct
     * @param {boolean} bare
     */
    set_quality_and_mode(samples, shadow_size, plain, direct, bare) {
        wasm.engine_set_quality_and_mode(this.__wbg_ptr, samples, shadow_size, plain, direct, bare);
    }
    /**
     * What a game marks as bearing lettering (its records' `SHARP` flag, 8192: a sign's painted face, a label)
     * drawn again at the screen's pixels where the scene is drawn at a share of them and laid onto the screen
     * (`Gpu::set_sharp_drawn`): a far sign's letters, a few of the scene's pixels tall, are no laying's to bring
     * back. Its pipelines are asked for ahead (`ready_material_sharp`).
     * @param {boolean} on
     */
    set_sharp_drawn(on) {
        wasm.engine_set_sharp_drawn(this.__wbg_ptr, on);
    }
    /**
     * The frame's sight, for the fog over what a watcher doesn't see (`Gpu::set_sight`).
     * @param {Float32Array | number[]} numbers
     * @param {Uint16Array | number[]} rays
     */
    set_sight(numbers, rays) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(numbers, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray16ToWasm0(rays, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 2, 2); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.engine_set_sight(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * The roofs over the ground, for what stays seen over what isn't (`Gpu::set_sight_roofs`).
     * @param {Uint8Array | number[]} texels
     * @param {number} side
     */
    set_sight_roofs(texels, side) {
        const val2 = +side;
        const ptr0 = passArray8ToWasm0(texels, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_sight_roofs(this.__wbg_ptr, ptr0, len0, val2);
    }
    /**
     * A skinned mesh in the depth drawn first too, or not (`Gpu::set_skinned_first`).
     * @param {boolean} on
     */
    set_skinned_first(on) {
        wasm.engine_set_skinned_first(this.__wbg_ptr, on);
    }
    /**
     * What never cuts drawn by pipelines that never cut, or by those that may (`Gpu::set_solids_uncut`).
     * @param {boolean} on
     */
    set_solids_uncut(on) {
        wasm.engine_set_solids_uncut(this.__wbg_ptr, on);
    }
    /**
     * The frame's particles, 8 floats each (where it is, how wide, its colour): those blended by their alpha,
     * and those added. Kept until set again.
     * @param {Float32Array | number[]} blended
     * @param {Float32Array | number[]} added
     */
    set_sprites(blended, added) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(blended, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(added, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.engine_set_sprites(this.__wbg_ptr, ptr0, len0, ptr1, len1);
    }
    /**
     * Accumulate subpixel samples of the world. Reset on a cut even when the camera stays put.
     * @param {boolean} enabled
     * @param {boolean} reset
     */
    set_temporal_aa(enabled, reset) {
        wasm.engine_set_temporal_aa(this.__wbg_ptr, enabled, reset);
    }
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
     * @param {number} cubic
     * @param {number} pull
     * @param {boolean} held
     * @param {boolean} grain_after
     * @param {number} finer
     * @param {number} sharp
     */
    set_upscale(cubic, pull, held, grain_after, finer, sharp) {
        wasm.engine_set_upscale(this.__wbg_ptr, cubic, pull, held, grain_after, finer, sharp);
    }
    /**
     * @param {number} id
     * @param {Uint8Array | number[]} cells
     */
    set_volume(id, cells) {
        const val2 = +id;
        const ptr0 = passArray8ToWasm0(cells, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_set_volume(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * A run of kept records shown or not, each as its own flags leave it.
     * @param {number} first
     * @param {number} count
     * @param {boolean} on
     */
    show_kept(first, count, on) {
        wasm.engine_show_kept(this.__wbg_ptr, first, count, on);
    }
    /**
     * What the last frame drew: draw calls, the shadow's draw calls, objects, things out of view, triangles, and
     * the GPU's time for its passes (ms; 0 where the browser doesn't time them), how many frames' times have
     * come back so far, and whether one is on its way (1: a frame drawn now isn't timed); the shadow's
     * triangles, the frames its map was kept, the draws at a share of the pixels, and how many times a point
     * light was left out of a ground cell it reaches; the instances its placed fields kept, and how many they
     * counted (a few frames late); the frame's number on the clock (0: not stamped, `take_clock_times`).
     * @returns {Float32Array}
     */
    stats() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_stats(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The frames' times read back since last asked, as threes of the frame's number on the clock (`stats`' last),
     * its time (ms) and when it began on the GPU's own clock (ms), oldest first: a profile times each frame it
     * draws by its number, and reads what the GPU spent between two drawn one after the other from where each
     * began.
     * @returns {Float64Array}
     */
    take_clock_times() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_take_clock_times(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * What the last frame drawn in look 13, 14 or 15 shows, pixel by pixel (`Gpu::take_seen`); none until it's back.
     * @returns {Float32Array | undefined}
     */
    take_seen() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_take_seen(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Did the last world frame pass through temporal resolve?
     * @returns {boolean}
     */
    temporal_resolved() {
        const ret = wasm.engine_temporal_resolved(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * A panel's picture `width` by `height` of the UI's pixels (a negative width: none).
     * @param {number} id
     * @param {number} width
     * @param {number} height
     */
    ui_content(id, width, height) {
        wasm.engine_ui_content(this.__wbg_ptr, id, width, height);
    }
    /**
     * The cursor the panels ask for at `x`, `y` (the UI's pixels): a split's handle's (1 up and down, 2 left and
     * right), or none (0).
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    ui_cursor(x, y) {
        const ret = wasm.engine_ui_cursor(this.__wbg_ptr, x, y);
        return ret >>> 0;
    }
    /**
     * Faults planted for a harness's canary (`ui/scroll.rs`'s `Faults`; 0: none).
     * @param {number} faults
     */
    ui_faults(faults) {
        wasm.engine_ui_faults(this.__wbg_ptr, faults);
    }
    /**
     * Whether the last finger's press dragged a scroller: its lift presses nothing.
     * @returns {boolean}
     */
    ui_finger_dragged() {
        const ret = wasm.engine_ui_finger_dragged(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The handle of the split being dragged, or -1.
     * @returns {number}
     */
    ui_held_handle() {
        const ret = wasm.engine_ui_held_handle(this.__wbg_ptr);
        return ret;
    }
    /**
     * The topmost panel that takes the pointer at `x`, `y` (the UI's pixels), or -1.
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    ui_hit(x, y) {
        const ret = wasm.engine_ui_hit(this.__wbg_ptr, x, y);
        return ret;
    }
    /**
     * What a press holds: a thumb or a handle (1), a finger scrolling (2), or nothing (0).
     * @returns {number}
     */
    ui_holding() {
        const ret = wasm.engine_ui_holding(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A page's event told to the panels: the browser's own pointer events (down, move, up, cancel), the wheel, the
     * mouse leaving the page and the window's blur, each as the page captures it, before its own handlers. A bar's
     * press, a handle's drag and the wheel over a scroller are the engine's (taken: no handler of the page's hears
     * them, `taken::TAKEN`); a finger's drag on a scroller says so (`taken::FINGER_DRAGGED`).
     * @param {Event} event
     * @returns {number}
     */
    ui_input(event) {
        const ret = wasm.engine_ui_input(this.__wbg_ptr, event);
        return ret >>> 0;
    }
    /**
     * A panel made with the page's id `id` inside `parent` (-1: the screen), before its child `before` (-1: at
     * its end), laid out by `style` (`ui/style.rs`'s numbers) and painted by `look` (`ui/look.rs`'s).
     * @param {number} id
     * @param {number} parent
     * @param {number} before
     * @param {Float32Array | number[]} style
     * @param {Float32Array | number[]} look
     */
    ui_make(id, parent, before, style, look) {
        const val3 = +id;
        const val4 = +parent;
        const val5 = +before;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(look, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.engine_ui_make(this.__wbg_ptr, val3, val4, val5, ptr0, len0, ptr1, len1);
    }
    /**
     * A panel moved before its sibling `before` (under 0: to its parent's end).
     * @param {number} id
     * @param {number} before
     */
    ui_move(id, before) {
        wasm.engine_ui_move(this.__wbg_ptr, id, before);
    }
    /**
     * A panel's box as last laid out (x, y, width, height in the UI's pixels); empty if it isn't shown.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_rect(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_ui_rect(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} look
     */
    ui_relook(id, look) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(look, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_ui_relook(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * A panel taken away, with all inside it.
     * @param {number} id
     */
    ui_remove(id) {
        wasm.engine_ui_remove(this.__wbg_ptr, id);
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} style
     */
    ui_restyle(id, style) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_ui_restyle(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * How many rows the panels' pass draws.
     * @returns {number}
     */
    ui_rows() {
        const ret = wasm.engine_ui_rows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The panels' screen: `width` by `height` of the UI's pixels, `scale` of the screen's pixels each.
     * @param {number} width
     * @param {number} height
     * @param {number} scale
     */
    ui_screen(width, height, scale) {
        wasm.engine_ui_screen(this.__wbg_ptr, width, height, scale);
    }
    /**
     * A scroller's bar as last painted, for a harness: its track's left, top, width and height, its thumb's top and
     * length (the UI's pixels), whether it shows and is lit; empty where it has none.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_scroll_bar(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_ui_scroll_bar(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A scroller scrolled to `to` (the UI's pixels), held within its room as last laid out, gliding there where
     * `glides`, its look does and the player didn't ask for reduced motion.
     * @param {number} id
     * @param {number} to
     * @param {boolean} glides
     */
    ui_scroll_to(id, to, glides) {
        wasm.engine_ui_scroll_to(this.__wbg_ptr, id, to, glides);
    }
    /**
     * How far a scroller stands scrolled, where its glide is going and how far it can scroll (the UI's pixels);
     * empty where it's none.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_scrolled(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_ui_scrolled(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The panes `first` and `second` sharing their room by the handle `handle`, one over the other (`across`: side
     * by side), each keeping `least_first` and `least_second` of it (the UI's pixels), the first `share` of both as
     * it's first made.
     * @param {number} handle
     * @param {number} first
     * @param {number} second
     * @param {boolean} across
     * @param {number} least_first
     * @param {number} least_second
     * @param {number} share
     */
    ui_split(handle, first, second, across, least_first, least_second, share) {
        wasm.engine_ui_split(this.__wbg_ptr, handle, first, second, across, least_first, least_second, share);
    }
    /**
     * A split's share moved by `by` (a key's step), each pane keeping its least.
     * @param {number} handle
     * @param {number} by
     */
    ui_split_by(handle, by) {
        wasm.engine_ui_split_by(this.__wbg_ptr, handle, by);
    }
    /**
     * A split's share (-1: none is made).
     * @param {number} handle
     * @returns {number}
     */
    ui_split_share(handle) {
        const ret = wasm.engine_ui_split_share(this.__wbg_ptr, handle);
        return ret;
    }
    /**
     * Whether a scroller moved or a bar showed, hid or lit since last asked: the page's frame is drawn again.
     * @returns {boolean}
     */
    ui_take_changed() {
        const ret = wasm.engine_ui_take_changed(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Changed (id, flags) pairs: width 1, height 2, local position 4, horizontal insets 8.
     * @returns {Uint32Array | undefined}
     */
    ui_take_layout() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_ui_take_layout(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayU32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Consume scroll damage once. None while idle, empty for bar paint alone, otherwise
     * (panel id, offset) pairs. Scrolling changes positions, never the widths used to wrap text.
     * @returns {Float32Array | undefined}
     */
    ui_take_scroll() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.engine_ui_take_scroll(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Turn the picture without relayout or an atlas upload.
     * @param {number} id
     * @param {number} radians
     */
    ui_turn_picture(id, radians) {
        wasm.engine_ui_turn_picture(this.__wbg_ptr, id, radians);
    }
    /**
     * The split by `handle` taken away, its panes' own styles given back.
     * @param {number} handle
     */
    ui_unsplit(handle) {
        wasm.engine_ui_unsplit(this.__wbg_ptr, handle);
    }
    /**
     * The panels' glides stepped and the panels laid out now, if anything changed (the frame does it too): so a box
     * is read as it will be drawn.
     */
    ui_update() {
        wasm.engine_ui_update(this.__wbg_ptr);
    }
    /**
     * The materials asked for apart drawn by their looks' own pipelines from now on (`Gpu::use_apart`).
     */
    use_apart() {
        wasm.engine_use_apart(this.__wbg_ptr);
    }
    /**
     * Pre-warm every already-met scene, layer, quarter, sharp and pool pipeline for `(samples, plain, direct, bare)`
     * without resizing or tearing down render targets or wiping `spare_pipelines`.
     * @param {number} samples
     * @param {boolean} plain
     * @param {boolean} direct
     * @param {boolean} bare
     */
    warm_quality_pipelines(samples, plain, direct, bare) {
        wasm.engine_warm_quality_pipelines(this.__wbg_ptr, samples, plain, direct, bare);
    }
    /**
     * A field drawn onto `canvas` (laid over the page by the page), its points `places` (two floats each, a place
     * in the letters' box, 0 to 1 across it), `colors` and `randoms` (four bytes each). The canvas keeps its size.
     * @param {HTMLCanvasElement} canvas
     * @param {Float32Array | number[]} places
     * @param {Uint8Array | number[]} colors
     * @param {Uint8Array | number[]} randoms
     * @returns {WindField}
     */
    wind_field(canvas, places, colors, randoms) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            let ptr0, len0, ptr1, len1, ptr2, len2;
            try {
                ptr0 = passArrayF32ToWasm0(places, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray8ToWasm0(colors, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray8ToWasm0(randoms, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 1, 1); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.engine_wind_field(retptr, this.__wbg_ptr, canvas, ptr0, len0, ptr1, len1, ptr2, len2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return WindField.__wrap(r0);
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) Engine.prototype[Symbol.dispose] = Engine.prototype.free;

/**
 * A deadline shared by all producers of background work. Change the reserve only between
 * frames. The admission test includes the last indivisible operation, even when several
 * clients consume the same allowance. Never promise preemption of synchronous work.
 */
export class FrameBudget {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FrameBudgetFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_framebudget_free(ptr, 0);
    }
    /**
     * Times in ms. After several busy draws lend one small turn on a cheaper frame.
     * If even the cheapest draw is too long, bounded progress is explicit and measurable.
     * @param {number} start
     * @param {number} now
     * @param {number} target
     * @param {number} reserve
     * @param {number} preferred
     * @param {number} wait
     * @returns {number}
     */
    begin(start, now, target, reserve, preferred, wait) {
        const ret = wasm.framebudget_begin(this.__wbg_ptr, start, now, target, reserve, preferred, wait);
        return ret;
    }
    constructor() {
        const ret = wasm.framebudget_create();
        this.__wbg_ptr = ret;
        FrameBudgetFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {boolean}
     */
    forced() {
        const ret = wasm.framebudget_forced(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {number} now
     * @returns {number}
     */
    left(now) {
        const ret = wasm.framebudget_left(this.__wbg_ptr, now);
        return ret;
    }
}
if (Symbol.dispose) FrameBudget.prototype[Symbol.dispose] = FrameBudget.prototype.free;

export class Front {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        FrontFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_front_free(ptr, 0);
    }
    /**
     * A node under `parent` (`u32::MAX`: under nothing), for what moves (nodes.rs): its place, turn and size
     * written by the page into `node_locals`, ten floats a node by its id, and whether it's shown into `node_shown`.
     * @param {number} parent
     * @returns {number}
     */
    add_node(parent) {
        const ret = wasm.front_add_node(this.__wbg_ptr, parent);
        return ret >>> 0;
    }
    /**
     * Parent-first node indices relative to the batch. The external parent takes each root (u32::MAX).
     * @param {number} parent
     * @param {Uint32Array | number[]} parents
     * @returns {Uint32Array}
     */
    add_node_branch(parent, parents) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val2 = +parent;
            const ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.front_add_node_branch(retptr, this.__wbg_ptr, val2, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v3 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v3;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A skin whose bones follow the nodes `joints`, each bound with its inverse in `inverses`, 16 floats a bone.
     * @param {Uint32Array | number[]} joints
     * @param {Float32Array | number[]} inverses
     * @returns {number}
     */
    add_skin(joints, inverses) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(joints, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(inverses, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.front_add_skin(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * @param {number} floats
     * @returns {number}
     */
    bones(floats) {
        const ret = wasm.front_bones(this.__wbg_ptr, floats);
        return ret >>> 0;
    }
    /**
     * A body running `program` on `nodes` (its rig's joints, the root first), each as `joints` has it (14 numbers:
     * place, angles, their order, quaternion, size), its parents in the rig (-1 the root's), its named joints in the
     * rig's `Named` order, its legs' lengths and whether it walks: its id, or why it can't run.
     * @param {number} program
     * @param {Uint32Array | number[]} nodes
     * @param {Int32Array | number[]} parents
     * @param {Uint32Array | number[]} named
     * @param {number} thigh
     * @param {number} shin
     * @param {boolean} walks
     * @param {Float64Array | number[]} joints
     * @returns {number}
     */
    crowd_add(program, nodes, parents, named, thigh, shin, walks, joints) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val5 = +program;
            const val6 = +thigh;
            const val7 = +shin;
            const val8 = +walks;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(named, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArrayF64ToWasm0(joints, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 8, 8); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.front_crowd_add(retptr, this.__wbg_ptr, val5, ptr0, len0, ptr1, len1, ptr2, len2, val6, val7, val8, ptr3, len3);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A body the crowd draws itself as `form`, on no nodes: a rig of `parents.len()` joints, the rest as
     * `crowd_add`'s. Its id, or why it can't run.
     * @param {number} program
     * @param {number} form
     * @param {Int32Array | number[]} parents
     * @param {Uint32Array | number[]} named
     * @param {number} thigh
     * @param {number} shin
     * @param {boolean} walks
     * @param {Float64Array | number[]} joints
     * @returns {number}
     */
    crowd_add_drawn(program, form, parents, named, thigh, shin, walks, joints) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val4 = +program;
            const val5 = +form;
            const val6 = +thigh;
            const val7 = +shin;
            const val8 = +walks;
            let ptr0, len0, ptr1, len1, ptr2, len2;
            try {
                ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passArray32ToWasm0(named, wasm.__wbindgen_export);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArrayF64ToWasm0(joints, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 8, 8); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
                throw e;
            }
            wasm.front_crowd_add_drawn(retptr, this.__wbg_ptr, val4, val5, ptr0, len0, ptr1, len1, val6, val7, val8, ptr2, len2);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A crowd begun again, empty, each body reading `inputs` inputs and writing `outputs` outputs.
     * @param {number} inputs
     * @param {number} outputs
     */
    crowd_begin(inputs, outputs) {
        wasm.front_crowd_begin(this.__wbg_ptr, inputs, outputs);
    }
    /**
     * How fast a body's legs step against its cycle (1 with no legs).
     * @param {number} body
     * @returns {number}
     */
    crowd_cadence(body) {
        const ret = wasm.front_crowd_cadence(this.__wbg_ptr, body);
        return ret;
    }
    /**
     * What the last frame drew of the crowd's own bodies: their records, their bones' floats, and how many bodies
     * were out of view.
     * @returns {Float32Array}
     */
    crowd_drawn() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_crowd_drawn(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A body let go.
     * @param {number} body
     */
    crowd_drop(body) {
        wasm.front_crowd_drop(this.__wbg_ptr, body);
    }
    /**
     * Where the page writes each body's flags, a byte a body (1 posed this frame, 2 its legs on). Adding a body may
     * move it.
     * @returns {number}
     */
    crowd_flags() {
        const ret = wasm.front_crowd_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A form of drawn bodies reaching `reach` from their roots, its skinned pieces on `joints`' bones (each a joint
     * of the rig), bound with `inverses` (16 floats a bone): its id.
     * @param {number} reach
     * @param {Uint32Array | number[]} joints
     * @param {Float32Array | number[]} inverses
     * @returns {number}
     */
    crowd_form(reach, joints, inverses) {
        const val3 = +reach;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(joints, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(inverses, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.front_crowd_form(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * A form cut to its first `pieces` pieces.
     * @param {number} form
     * @param {number} pieces
     */
    crowd_form_cut(form, pieces) {
        wasm.front_crowd_form_cut(this.__wbg_ptr, form, pieces);
    }
    /**
     * Piece `at` of a form set (one past its last: added): its record as the page writes one, its record from afar
     * (empty: none), the joint it's placed by (below 0: on the form's bones), its matrix after it (16 floats), and
     * the output its glow follows (below 0: none) with the value its light was made with. False where it can't be.
     * @param {number} form
     * @param {number} at
     * @param {Float32Array | number[]} record
     * @param {Float32Array | number[]} far
     * @param {number} joint
     * @param {Float32Array | number[]} offset
     * @param {number} glow
     * @param {number} made
     * @returns {boolean}
     */
    crowd_form_piece(form, at, record, far, joint, offset, glow, made) {
        const val4 = +form;
        const val5 = +at;
        const val6 = +joint;
        const val7 = +glow;
        const val8 = +made;
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArrayF32ToWasm0(record, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(far, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(offset, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.front_crowd_form_piece(this.__wbg_ptr, val4, val5, ptr0, len0, ptr1, len1, val6, ptr2, len2, val7, val8);
        return ret !== 0;
    }
    /**
     * Where the page writes each body's inputs, the crowd's count a body by its id. Adding a body may move it.
     * @returns {number}
     */
    crowd_inputs() {
        const ret = wasm.front_crowd_inputs(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A drawn body's joint in the world as it's posed now, 16 numbers column by column (empty: no such joint).
     * @param {number} body
     * @param {number} joint
     * @returns {Float64Array}
     */
    crowd_joint_world(body, joint) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_crowd_joint_world(retptr, this.__wbg_ptr, body, joint);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A drawn body's joints as it's posed now, ten floats a joint in its rig's order (the root's its row): where
     * they are, until the next ask. How many joints (0: no such body) is `crowd_joints_read`.
     * @param {number} body
     * @returns {number}
     */
    crowd_joints_of(body) {
        const ret = wasm.front_crowd_joints_of(this.__wbg_ptr, body);
        return ret >>> 0;
    }
    /**
     * How many floats the last `crowd_joints_of` gave.
     * @returns {number}
     */
    crowd_joints_read() {
        const ret = wasm.front_crowd_joints_read(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Whether a body's walk cycle may set off now: none while its legs walk, or with no legs (`crowd_set_off` would
     * give its phase back as it is).
     * @param {number} body
     * @returns {boolean}
     */
    crowd_may_set_off(body) {
        const ret = wasm.front_crowd_may_set_off(this.__wbg_ptr, body);
        return ret !== 0;
    }
    /**
     * A body on nodes taken off them and drawn by the crowd as `form` again. False where it can't be.
     * @param {number} body
     * @param {number} form
     * @returns {boolean}
     */
    crowd_off_nodes(body, form) {
        const ret = wasm.front_crowd_off_nodes(this.__wbg_ptr, body, form);
        return ret !== 0;
    }
    /**
     * A drawn body put onto `nodes` (one a joint, in its rig's order), its pose's state kept: posed onto them and
     * drawn by them from now on. False where it can't be.
     * @param {number} body
     * @param {Uint32Array | number[]} nodes
     * @returns {boolean}
     */
    crowd_onto_nodes(body, nodes) {
        const val2 = +body;
        const ptr0 = passArray32ToWasm0(nodes, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.front_crowd_onto_nodes(this.__wbg_ptr, val2, ptr0, len0);
        return ret !== 0;
    }
    /**
     * Where each body's outputs are, as its last pose wrote them. Adding a body may move it.
     * @returns {number}
     */
    crowd_outputs() {
        const ret = wasm.front_crowd_outputs(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes each drawn body's own numbers (`plan::OWN_FLOATS` a body by its id), handed to its
     * every record. Adding a body may move it.
     * @returns {number}
     */
    crowd_own() {
        const ret = wasm.front_crowd_own(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A pose program from its numbers (three an instruction), checked: its id, or why it's refused.
     * @param {Float64Array | number[]} numbers
     * @returns {number}
     */
    crowd_program(numbers) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
            const len0 = WASM_VECTOR_LEN;
            wasm.front_crowd_program(retptr, this.__wbg_ptr, ptr0, len0);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            return r0 >>> 0;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Where the page writes each drawn body's root in the world, ten floats a body by its id (its place, its turn
     * as a quaternion, its size). Adding a body may move it.
     * @returns {number}
     */
    crowd_roots() {
        const ret = wasm.front_crowd_roots(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A body's walk cycle setting off from standing, its root at `root_world` (16 numbers): the phase it starts at.
     * @param {number} body
     * @param {number} phase
     * @param {Float64Array | number[]} root_world
     * @returns {number}
     */
    crowd_set_off(body, phase, root_world) {
        const val2 = +body;
        const val3 = +phase;
        const ptr0 = passArrayF64ToWasm0(root_world, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.front_crowd_set_off(this.__wbg_ptr, val2, val3, ptr0, len0);
        return ret;
    }
    /**
     * A drawn body's walk cycle setting off from standing, its root where its row has it: the phase it starts at.
     * @param {number} body
     * @param {number} phase
     * @returns {number}
     */
    crowd_set_off_drawn(body, phase) {
        const ret = wasm.front_crowd_set_off_drawn(this.__wbg_ptr, body, phase);
        return ret;
    }
    /**
     * A body's feet's shapes (sole, toe, heel, the left then the right).
     * @param {number} body
     * @param {Float64Array | number[]} numbers
     */
    crowd_shape(body, numbers) {
        const val2 = +body;
        const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.front_crowd_shape(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Where the page writes each drawn body's shown byte (1 drawn, 2 its casters too, 4 from afar). Adding a body
     * may move it.
     * @returns {number}
     */
    crowd_shown() {
        const ret = wasm.front_crowd_shown(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Byte stream borrowed until the next frame. Copy directly into transferable storage.
     * @param {number} count
     * @param {number} floats
     * @param {boolean} hidden
     * @returns {number}
     */
    device_changes(count, floats, hidden) {
        const ret = wasm.front_device_changes(this.__wbg_ptr, count, floats, hidden);
        return ret >>> 0;
    }
    /**
     * A record drawn on a node every frame it's seen: `record` as the page writes one, its matrix the node's after
     * `offset` (16 floats) where `placed`, else `offset` alone; on `skin`'s bones (`u32::MAX`: none); culled by a
     * sphere `reach` round the node (0: not here).
     * @param {number} node
     * @param {Float32Array | number[]} record
     * @param {Float32Array | number[]} offset
     * @param {boolean} placed
     * @param {number} skin
     * @param {number} reach
     * @returns {number}
     */
    draw_on_node(node, record, offset, placed, skin, reach) {
        const val3 = +node;
        const val4 = +placed;
        const val5 = +skin;
        const val6 = +reach;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(record, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(offset, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.front_draw_on_node(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1, val4, val5, val6);
        return ret >>> 0;
    }
    /**
     * A node let go.
     * @param {number} id
     */
    drop_node(id) {
        wasm.front_drop_node(this.__wbg_ptr, id);
    }
    /**
     * A record drawn on a node let go.
     * @param {number} id
     */
    drop_node_drawn(id) {
        wasm.front_drop_node_drawn(this.__wbg_ptr, id);
    }
    /**
     * A skin let go.
     * @param {number} id
     */
    drop_skin(id) {
        wasm.front_drop_skin(this.__wbg_ptr, id);
    }
    /**
     * @returns {number}
     */
    global_width() {
        const ret = wasm.front_global_width(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    globals() {
        const ret = wasm.front_globals(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
        const ret = wasm.front_new(canvas);
        this.__wbg_ptr = ret;
        FrontFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Where the page writes each record drawn on a node's glow (`plan::GLOW`: its light times one and this), a float
     * a record by its id. Drawing a record may move it.
     * @returns {number}
     */
    node_drawn_glows() {
        const ret = wasm.front_node_drawn_glows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes the nodes' numbers, ten floats a node by its id. Adding a node may move it.
     * @returns {number}
     */
    node_locals() {
        const ret = wasm.front_node_locals(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where every node's matrix under its parent is, 16 floats a node by its id, as last placed.
     * @returns {number}
     */
    node_matrices() {
        const ret = wasm.front_node_matrices(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes each node's own numbers, 8 floats a node by its id, handed to every record drawn on it
     * (`plan::OWN`). Adding a node may move it.
     * @returns {number}
     */
    node_own() {
        const ret = wasm.front_node_own(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where the page writes whether each node is shown, a byte a node by its id. Adding a node may move it.
     * @returns {number}
     */
    node_shown() {
        const ret = wasm.front_node_shown(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Where every node's matrix is, 16 floats a node by its id, as last placed. Adding a node may move it.
     * @returns {number}
     */
    node_worlds() {
        const ret = wasm.front_node_worlds(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * What the last frame drew of the nodes: their records, their bones' floats, how many were out of view, and
     * how many nodes are held.
     * @returns {Float32Array}
     */
    nodes_drawn() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_nodes_drawn(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} node
     * @param {number} style
     */
    outline_node(node, style) {
        wasm.front_outline_node(this.__wbg_ptr, node, style);
    }
    /**
     * Every node's matrix made now, ahead of the frame, for the page to read back (`node_worlds`).
     */
    place_nodes() {
        wasm.front_place_nodes(this.__wbg_ptr);
    }
    /**
     * Every flagged body posed onto its nodes, from its root as the page wrote it: how many were posed.
     * @returns {number}
     */
    pose_crowd() {
        const ret = wasm.front_pose_crowd(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} records
     * @param {number} floats
     * @param {boolean} hidden
     * @returns {number}
     */
    prepare(records, floats, hidden) {
        const ret = wasm.front_prepare(this.__wbg_ptr, records, floats, hidden);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    prepared_len() {
        const ret = wasm.front_prepared_len(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    record_width() {
        const ret = wasm.front_record_width(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} count
     * @returns {number}
     */
    records(count) {
        const ret = wasm.front_records(this.__wbg_ptr, count);
        return ret >>> 0;
    }
    /**
     * A record drawn on a node given other flags.
     * @param {number} id
     * @param {number} flags
     */
    set_node_drawn_flags(id, flags) {
        wasm.front_set_node_drawn_flags(this.__wbg_ptr, id, flags);
    }
    /**
     * Replace a retained draw's mesh, keeping its skin, node, flags and other bindings.
     * @param {number} id
     * @param {number} mesh
     */
    set_node_drawn_mesh(id, mesh) {
        wasm.front_set_node_drawn_mesh(this.__wbg_ptr, id, mesh);
    }
    /**
     * A node moved under another.
     * @param {number} id
     * @param {number} parent
     */
    set_node_parent(id, parent) {
        wasm.front_set_node_parent(this.__wbg_ptr, id, parent);
    }
    /**
     * @returns {Uint8Array | undefined}
     */
    take_panels() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_take_panels(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayU8FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 1, 1);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A panel's picture `width` by `height` of the UI's pixels (a negative width: none).
     * @param {number} id
     * @param {number} width
     * @param {number} height
     */
    ui_content(id, width, height) {
        wasm.front_ui_content(this.__wbg_ptr, id, width, height);
    }
    /**
     * The cursor the panels ask for at `x`, `y` (the UI's pixels): a split's handle's (1 up and down, 2 left and
     * right), or none (0).
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    ui_cursor(x, y) {
        const ret = wasm.front_ui_cursor(this.__wbg_ptr, x, y);
        return ret >>> 0;
    }
    /**
     * Faults planted for a harness's canary (`ui/scroll.rs`'s `Faults`; 0: none).
     * @param {number} faults
     */
    ui_faults(faults) {
        wasm.front_ui_faults(this.__wbg_ptr, faults);
    }
    /**
     * Whether the last finger's press dragged a scroller: its lift presses nothing.
     * @returns {boolean}
     */
    ui_finger_dragged() {
        const ret = wasm.front_ui_finger_dragged(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * The handle of the split being dragged, or -1.
     * @returns {number}
     */
    ui_held_handle() {
        const ret = wasm.front_ui_held_handle(this.__wbg_ptr);
        return ret;
    }
    /**
     * The topmost panel that takes the pointer at `x`, `y` (the UI's pixels), or -1.
     * @param {number} x
     * @param {number} y
     * @returns {number}
     */
    ui_hit(x, y) {
        const ret = wasm.front_ui_hit(this.__wbg_ptr, x, y);
        return ret;
    }
    /**
     * What a press holds: a thumb or a handle (1), a finger scrolling (2), or nothing (0).
     * @returns {number}
     */
    ui_holding() {
        const ret = wasm.front_ui_holding(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A page's event told to the panels: the browser's own pointer events (down, move, up, cancel), the wheel, the
     * mouse leaving the page and the window's blur, each as the page captures it, before its own handlers. A bar's
     * press, a handle's drag and the wheel over a scroller are the engine's (taken: no handler of the page's hears
     * them, `taken::TAKEN`); a finger's drag on a scroller says so (`taken::FINGER_DRAGGED`).
     * @param {Event} event
     * @returns {number}
     */
    ui_input(event) {
        const ret = wasm.front_ui_input(this.__wbg_ptr, event);
        return ret >>> 0;
    }
    /**
     * A panel made with the page's id `id` inside `parent` (-1: the screen), before its child `before` (-1: at
     * its end), laid out by `style` (`ui/style.rs`'s numbers) and painted by `look` (`ui/look.rs`'s).
     * @param {number} id
     * @param {number} parent
     * @param {number} before
     * @param {Float32Array | number[]} style
     * @param {Float32Array | number[]} look
     */
    ui_make(id, parent, before, style, look) {
        const val3 = +id;
        const val4 = +parent;
        const val5 = +before;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(look, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.front_ui_make(this.__wbg_ptr, val3, val4, val5, ptr0, len0, ptr1, len1);
    }
    /**
     * A panel moved before its sibling `before` (under 0: to its parent's end).
     * @param {number} id
     * @param {number} before
     */
    ui_move(id, before) {
        wasm.front_ui_move(this.__wbg_ptr, id, before);
    }
    /**
     * A panel's box as last laid out (x, y, width, height in the UI's pixels); empty if it isn't shown.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_rect(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_ui_rect(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} look
     */
    ui_relook(id, look) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(look, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.front_ui_relook(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * A panel taken away, with all inside it.
     * @param {number} id
     */
    ui_remove(id) {
        wasm.front_ui_remove(this.__wbg_ptr, id);
    }
    /**
     * @param {number} id
     * @param {Float32Array | number[]} style
     */
    ui_restyle(id, style) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.front_ui_restyle(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * How many rows the panels' pass draws.
     * @returns {number}
     */
    ui_rows() {
        const ret = wasm.front_ui_rows(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The panels' screen: `width` by `height` of the UI's pixels, `scale` of the screen's pixels each.
     * @param {number} width
     * @param {number} height
     * @param {number} scale
     */
    ui_screen(width, height, scale) {
        wasm.front_ui_screen(this.__wbg_ptr, width, height, scale);
    }
    /**
     * A scroller's bar as last painted, for a harness: its track's left, top, width and height, its thumb's top and
     * length (the UI's pixels), whether it shows and is lit; empty where it has none.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_scroll_bar(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_ui_scroll_bar(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * A scroller scrolled to `to` (the UI's pixels), held within its room as last laid out, gliding there where
     * `glides`, its look does and the player didn't ask for reduced motion.
     * @param {number} id
     * @param {number} to
     * @param {boolean} glides
     */
    ui_scroll_to(id, to, glides) {
        wasm.front_ui_scroll_to(this.__wbg_ptr, id, to, glides);
    }
    /**
     * How far a scroller stands scrolled, where its glide is going and how far it can scroll (the UI's pixels);
     * empty where it's none.
     * @param {number} id
     * @returns {Float32Array}
     */
    ui_scrolled(id) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_ui_scrolled(retptr, this.__wbg_ptr, id);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * The panes `first` and `second` sharing their room by the handle `handle`, one over the other (`across`: side
     * by side), each keeping `least_first` and `least_second` of it (the UI's pixels), the first `share` of both as
     * it's first made.
     * @param {number} handle
     * @param {number} first
     * @param {number} second
     * @param {boolean} across
     * @param {number} least_first
     * @param {number} least_second
     * @param {number} share
     */
    ui_split(handle, first, second, across, least_first, least_second, share) {
        wasm.front_ui_split(this.__wbg_ptr, handle, first, second, across, least_first, least_second, share);
    }
    /**
     * A split's share moved by `by` (a key's step), each pane keeping its least.
     * @param {number} handle
     * @param {number} by
     */
    ui_split_by(handle, by) {
        wasm.front_ui_split_by(this.__wbg_ptr, handle, by);
    }
    /**
     * A split's share (-1: none is made).
     * @param {number} handle
     * @returns {number}
     */
    ui_split_share(handle) {
        const ret = wasm.front_ui_split_share(this.__wbg_ptr, handle);
        return ret;
    }
    /**
     * Whether a scroller moved or a bar showed, hid or lit since last asked: the page's frame is drawn again.
     * @returns {boolean}
     */
    ui_take_changed() {
        const ret = wasm.front_ui_take_changed(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Changed (id, flags) pairs: width 1, height 2, local position 4, horizontal insets 8.
     * @returns {Uint32Array | undefined}
     */
    ui_take_layout() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_ui_take_layout(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayU32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Consume scroll damage once. None while idle, empty for bar paint alone, otherwise
     * (panel id, offset) pairs. Scrolling changes positions, never the widths used to wrap text.
     * @returns {Float32Array | undefined}
     */
    ui_take_scroll() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.front_ui_take_scroll(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            let v1;
            if (r0 !== 0) {
                v1 = getArrayF32FromWasm0(r0, r1).slice();
                wasm.__wbindgen_export3(r0, r1 * 4, 4);
            }
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Turn the picture without relayout or an atlas upload.
     * @param {number} id
     * @param {number} radians
     */
    ui_turn_picture(id, radians) {
        wasm.front_ui_turn_picture(this.__wbg_ptr, id, radians);
    }
    /**
     * The split by `handle` taken away, its panes' own styles given back.
     * @param {number} handle
     */
    ui_unsplit(handle) {
        wasm.front_ui_unsplit(this.__wbg_ptr, handle);
    }
    /**
     * The panels' glides stepped and the panels laid out now, if anything changed (the frame does it too): so a box
     * is read as it will be drawn.
     */
    ui_update() {
        wasm.front_ui_update(this.__wbg_ptr);
    }
}
if (Symbol.dispose) Front.prototype[Symbol.dispose] = Front.prototype.free;

/**
 * One body's leg IK and its rig.
 */
export class Legs {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        LegsFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_legs_free(ptr, 0);
    }
    /**
     * `bodyPhase` (`side` under 0: between the two).
     * @param {number} phase
     * @param {number} side
     * @returns {number}
     */
    body_phase(phase, side) {
        const ret = wasm.legs_body_phase(this.__wbg_ptr, phase, side);
        return ret;
    }
    /**
     * @returns {number}
     */
    cadence() {
        const ret = wasm.legs_cadence(this.__wbg_ptr);
        return ret;
    }
    capture_arms() {
        wasm.legs_capture_arms(this.__wbg_ptr);
    }
    /**
     * Each foot as the page reads it, `FOOT` numbers: its state (0 planted, 1 swinging, 2 a timed step), where it
     * stands (x, y, z), its yaw, whether it has a stance's spot and the spot (x, z) and its turn out, where its stride
     * lands (x, y, z) and how far through it it is; and the lab's reads: dragged, out of reach, where it is in its window,
     * its pitch and why its last stride left (`LeftFor`'s code).
     * @param {Float64Array} out
     */
    feet(out) {
        var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        wasm.legs_feet(this.__wbg_ptr, ptr0, len0, out);
    }
    /**
     * @returns {number}
     */
    hips_turn() {
        const ret = wasm.legs_hips_turn(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} weight
     */
    hold_arms(weight) {
        wasm.legs_hold_arms(this.__wbg_ptr, weight);
    }
    /**
     * Where the body is steered, and how hard its feet push and brake it (`Footing`): left out, as a body moves
     * whose game tells neither (`Footing::untold`).
     * @param {number} x
     * @param {number} z
     * @param {boolean} faces_way
     * @param {number | null} [push]
     * @param {number | null} [brake]
     */
    intend(x, z, faces_way, push, brake) {
        wasm.legs_intend(this.__wbg_ptr, x, z, faces_way, !isLikeNone(push), isLikeNone(push) ? 0 : push, !isLikeNone(brake), isLikeNone(brake) ? 0 : brake);
    }
    /**
     * @returns {number}
     */
    lean() {
        const ret = wasm.legs_lean(this.__wbg_ptr);
        return ret;
    }
    /**
     * A body of `parents.len()` joints depth first (-1 the root's), its named joints in `Named`'s order.
     * @param {Int32Array | number[]} parents
     * @param {Uint32Array | number[]} named
     * @param {number} thigh
     * @param {number} shin
     */
    constructor(parents, named, thigh, shin) {
        const val3 = +thigh;
        const val4 = +shin;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(named, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.legs_new(ptr0, len0, ptr1, len1, val3, val4);
        this.__wbg_ptr = ret;
        LegsFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {number}
     */
    pelvis_yaw() {
        const ret = wasm.legs_pelvis_yaw(this.__wbg_ptr);
        return ret;
    }
    /**
     * The rig put as the page has it: the root's matrix in the world, then each joint's `PUT` numbers.
     * @param {Float64Array | number[]} state
     */
    put(state) {
        const ptr0 = passArrayF64ToWasm0(state, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.legs_put(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * The walk cycle as the gait reads it (phase, rate, backing), the pelvis's drop (dropped, wanted) and the frame's
     * plan (duty, cycle, curve, speed).
     * @param {Float64Array} out
     */
    reads(out) {
        var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        wasm.legs_reads(this.__wbg_ptr, ptr0, len0, out);
    }
    reset() {
        wasm.legs_reset(this.__wbg_ptr);
    }
    /**
     * @param {number} phase
     * @returns {number}
     */
    set_off(phase) {
        const ret = wasm.legs_set_off(this.__wbg_ptr, phase);
        return ret;
    }
    /**
     * Its feet's shapes (sole, toe, heel, the left then the right), as the page reads them at its first update.
     * @param {Float64Array | number[]} numbers
     */
    shape(numbers) {
        const ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.legs_shape(this.__wbg_ptr, ptr0, len0);
    }
    /**
     * A standing foot's spot (`none`: under its hip).
     * @param {number} i
     * @param {boolean} none
     * @param {number} x
     * @param {number} z
     * @param {number} yaw
     */
    stance(i, none, x, z, yaw) {
        wasm.legs_stance(this.__wbg_ptr, i, none, x, z, yaw);
    }
    /**
     * Each joint as the IK left it, `TAKEN` numbers each: which turn it wrote read before both are made fresh.
     * @param {Float64Array} out
     */
    take(out) {
        var ptr0 = passArrayF64ToWasm0(out, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        wasm.legs_take(this.__wbg_ptr, ptr0, len0, out);
    }
    /**
     * @param {number} side
     * @returns {number}
     */
    thigh_forward(side) {
        const ret = wasm.legs_thigh_forward(this.__wbg_ptr, side);
        return ret;
    }
    /**
     * `update`, with what the page sets on it directly this frame (`active`, `rooted`); `leg_w` read where `own_legs`.
     * @param {number} dt
     * @param {number} phase
     * @param {number} dead
     * @param {number} weight
     * @param {number} lean
     * @param {boolean} own_legs
     * @param {number} left
     * @param {number} right
     * @param {boolean} active
     * @param {boolean} rooted
     */
    update(dt, phase, dead, weight, lean, own_legs, left, right, active, rooted) {
        wasm.legs_update(this.__wbg_ptr, dt, phase, dead, weight, lean, own_legs, left, right, active, rooted);
    }
    /**
     * @returns {boolean}
     */
    walking() {
        const ret = wasm.legs_walking(this.__wbg_ptr);
        return ret !== 0;
    }
}
if (Symbol.dispose) Legs.prototype[Symbol.dispose] = Legs.prototype.free;

/**
 * A watcher can move freely without sending the walls again. Coordinates stay doubles even on the web:
 * rounding a shared endpoint on a long sight line can let one ray through a corner.
 */
export class SightLines {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SightLinesFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_sightlines_free(ptr, 0);
    }
    /**
     * Fill one row of SIGHT_RAYS distances, in the sight map's angular order from -pi to pi.
     * @param {number} x
     * @param {number} z
     * @param {number} far
     * @param {Float32Array} out
     */
    cast(x, z, far, out) {
        const val2 = +x;
        const val3 = +z;
        const val4 = +far;
        var ptr0 = passArrayF32ToWasm0(out, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        wasm.sightlines_cast(this.__wbg_ptr, val2, val3, val4, ptr0, len0, out);
    }
    /**
     * Each four numbers are one segment's two ends, x0, z0, x1, z1.
     * @param {Float64Array | number[]} segments
     */
    constructor(segments) {
        const ptr0 = passArrayF64ToWasm0(segments, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sightlines_new(ptr0, len0);
        this.__wbg_ptr = ret;
        SightLinesFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * One exact sight line from (x, z) along the unit direction (dx, dz), capped at far.
     * @param {number} x
     * @param {number} z
     * @param {number} dx
     * @param {number} dz
     * @param {number} far
     * @returns {number}
     */
    reach(x, z, dx, dz, far) {
        const ret = wasm.sightlines_reach(this.__wbg_ptr, x, z, dx, dz, far);
        return ret;
    }
}
if (Symbol.dispose) SightLines.prototype[Symbol.dispose] = SightLines.prototype.free;

export class SkinBatch {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SkinBatchFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_skinbatch_free(ptr, 0);
    }
    /**
     * Transform is a 4x4 placement, 3x3 inverse transpose, uv scale/offset, optional rgb multiplier.
     * A nonnegative joint binds a rigid part. Otherwise remap the four influences per vertex.
     * @param {Float64Array | number[]} transform
     * @param {number} joint
     * @param {Int32Array | number[]} map
     * @param {Float32Array | number[]} p
     * @param {Float32Array | number[]} n
     * @param {Float32Array | number[]} uv
     * @param {Float32Array | number[]} color
     * @param {Uint16Array | number[]} joints
     * @param {Float32Array | number[]} weights
     * @returns {boolean}
     */
    append(transform, joint, map, p, n, uv, color, joints, weights) {
        const val9 = +joint;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7;
        try {
            ptr0 = passArrayF64ToWasm0(transform, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(map, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(p, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(n, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArrayF32ToWasm0(uv, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArrayF32ToWasm0(color, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArray16ToWasm0(joints, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
            ptr7 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
            len7 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr7) { wasm.__wbindgen_export3(ptr7, len7 * 4, 4); }
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 2, 2); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 4, 4); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 8, 8); }
            throw e;
        }
        const ret = wasm.skinbatch_append(this.__wbg_ptr, ptr0, len0, val9, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6, ptr7, len7);
        return ret !== 0;
    }
    /**
     * Same centre as the axis-aligned box of the stored f32 vertices. Measure the
     * farthest vertex in f64 before returning the streams to their owner.
     * @returns {Float64Array}
     */
    bounds() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_bounds(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF64FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 8, 8);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {Float32Array}
     */
    colors() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_colors(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @param {number} count
     * @param {number} channels
     */
    constructor(count, channels) {
        const ret = wasm.skinbatch_create(count, channels);
        this.__wbg_ptr = ret;
        SkinBatchFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {Uint16Array}
     */
    indices() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_indices(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayU16FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 2, 2);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {Float32Array}
     */
    normals() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_normals(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {Float32Array}
     */
    positions() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_positions(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {Float32Array}
     */
    uvs() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_uvs(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * @returns {Float32Array}
     */
    weights() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.skinbatch_weights(retptr, this.__wbg_ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var v1 = getArrayF32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) SkinBatch.prototype[Symbol.dispose] = SkinBatch.prototype.free;

/**
 * An entire pose in one pass. Reuse the inverse bind transforms for every frame of a clip.
 */
export class SkinPose {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SkinPoseFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_skinpose_free(ptr, 0);
    }
    /**
     * @param {Float64Array | number[]} inverses
     */
    constructor(inverses) {
        const ptr0 = passArrayF64ToWasm0(inverses, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.skinpose_create(ptr0, len0);
        this.__wbg_ptr = ret;
        SkinPoseFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * Return the palette in place, eight f32 per joint (real quaternion, dual quaternion).
     * @returns {number}
     */
    evaluate() {
        const ret = wasm.skinpose_evaluate(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Evaluate each ancestor once, including non-joint nodes, in the source's f64 order.
     * @returns {number}
     */
    evaluate_locals() {
        const ret = wasm.skinpose_evaluate_locals(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Node zero is the supplied root. Intermediates need no palette entry. Validate the
     * entire topology before changing a running rig. Parents precede their children.
     * @param {Uint32Array | number[]} parents
     * @param {Uint32Array | number[]} joints
     * @returns {boolean}
     */
    hierarchy(parents, joints) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArray32ToWasm0(parents, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray32ToWasm0(joints, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        const ret = wasm.skinpose_hierarchy(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return ret !== 0;
    }
    /**
     * Root inverse, followed by the current world transforms, column major.
     * @returns {number}
     */
    input() {
        const ret = wasm.skinpose_input(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * One root world matrix, then local position, quaternion and scale per node.
     * @returns {number}
     */
    locals() {
        const ret = wasm.skinpose_locals(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) SkinPose.prototype[Symbol.dispose] = SkinPose.prototype.free;

export class SwarmKept {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SwarmKeptFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_swarmkept_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    alloc_slot() {
        const ret = wasm.swarmkept_alloc_slot(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    capacity() {
        const ret = wasm.swarmkept_capacity(this.__wbg_ptr);
        return ret >>> 0;
    }
    clear() {
        wasm.swarmkept_clear(this.__wbg_ptr);
    }
    /**
     * The ground's grid (`n` a side over `half` either way, its cells `cell`), and a square plinth at its middle if
     * `plinth`: its top within `top_half` at `top_height`, a step round it within `step_half` at `step_height`.
     * @param {number} n
     * @param {number} half
     * @param {number} cell
     * @param {boolean} plinth
     * @param {number} top_half
     * @param {number} top_height
     * @param {number} step_half
     * @param {number} step_height
     */
    configure_relief(n, half, cell, plinth, top_half, top_height, step_half, step_height) {
        wasm.swarmkept_configure_relief(this.__wbg_ptr, n, half, cell, plinth, top_half, top_height, step_half, step_height);
    }
    /**
     * @param {number} need
     * @returns {number}
     */
    ensure_cap(need) {
        const ret = wasm.swarmkept_ensure_cap(this.__wbg_ptr, need);
        return ret >>> 0;
    }
    /**
     * @param {number} key
     * @param {number} n
     * @param {number} cell
     * @param {number} half
     */
    ensure_field(key, n, cell, half) {
        wasm.swarmkept_ensure_field(this.__wbg_ptr, key, n, cell, half);
    }
    /**
     * @param {number} n
     * @param {number} cell
     * @param {number} half
     */
    ensure_flow(n, cell, half) {
        wasm.swarmkept_ensure_flow(this.__wbg_ptr, n, cell, half);
    }
    /**
     * @param {number} n
     */
    ensure_obstacles(n) {
        wasm.swarmkept_ensure_obstacles(this.__wbg_ptr, n);
    }
    /**
     * A wall of any shape: its reach at `n` even angles written at `ptr_wall_reach`, then `wall_written` (0: the
     * step's own wall).
     * @param {number} n
     */
    ensure_wall(n) {
        wasm.swarmkept_ensure_wall(this.__wbg_ptr, n);
    }
    /**
     * @returns {number}
     */
    featured_count() {
        const ret = wasm.swarmkept_featured_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {number} key
     * @returns {number}
     */
    field_dx(key) {
        const ret = wasm.swarmkept_field_dx(this.__wbg_ptr, key);
        return ret >>> 0;
    }
    /**
     * @param {number} key
     * @returns {number}
     */
    field_dz(key) {
        const ret = wasm.swarmkept_field_dz(this.__wbg_ptr, key);
        return ret >>> 0;
    }
    /**
     * @param {number} key
     * @param {number} x
     * @param {number} z
     */
    field_target(key, x, z) {
        wasm.swarmkept_field_target(this.__wbg_ptr, key, x, z);
    }
    /**
     * The slot freed by moving the last into it: the moved slot's id, 0 if it was the last.
     * @param {number} slot
     * @returns {number}
     */
    free_slot(slot) {
        const ret = wasm.swarmkept_free_slot(this.__wbg_ptr, slot);
        return ret >>> 0;
    }
    /**
     * @returns {boolean}
     */
    is_empty() {
        const ret = wasm.swarmkept_is_empty(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @param {number} kind
     * @returns {number}
     */
    kind_far_count(kind) {
        const ret = wasm.swarmkept_kind_far_count(this.__wbg_ptr, kind);
        return ret >>> 0;
    }
    /**
     * @param {number} kind
     * @returns {number}
     */
    kind_far_ptr(kind) {
        const ret = wasm.swarmkept_kind_far_ptr(this.__wbg_ptr, kind);
        return ret >>> 0;
    }
    /**
     * @param {number} kind
     * @returns {number}
     */
    kind_mid_count(kind) {
        const ret = wasm.swarmkept_kind_mid_count(this.__wbg_ptr, kind);
        return ret >>> 0;
    }
    /**
     * @param {number} kind
     * @returns {number}
     */
    kind_mid_ptr(kind) {
        const ret = wasm.swarmkept_kind_mid_ptr(this.__wbg_ptr, kind);
        return ret >>> 0;
    }
    /**
     * @param {number} kind
     * @param {boolean} far
     * @returns {number}
     */
    kind_outlined_len(kind, far) {
        const ret = wasm.swarmkept_kind_outlined_len(this.__wbg_ptr, kind, far);
        return ret >>> 0;
    }
    /**
     * Where a kind's outlined instances of its near or far buffer are (`Engine::outline_instances`'s six numbers
     * each: a foe's flags name its style, `swarm::kept::OUTLINE_SHIFT`), and how many numbers.
     * @param {number} kind
     * @param {boolean} far
     * @returns {number}
     */
    kind_outlined_ptr(kind, far) {
        const ret = wasm.swarmkept_kind_outlined_ptr(this.__wbg_ptr, kind, far);
        return ret >>> 0;
    }
    kind_reset_counts() {
        wasm.swarmkept_kind_reset_counts(this.__wbg_ptr);
    }
    /**
     * @param {number} kind
     * @param {boolean} enabled
     */
    kind_set_far_enabled(kind, enabled) {
        wasm.swarmkept_kind_set_far_enabled(this.__wbg_ptr, kind, enabled);
    }
    /**
     * @returns {number}
     */
    len() {
        const ret = wasm.swarmkept_len(this.__wbg_ptr);
        return ret >>> 0;
    }
    constructor() {
        const ret = wasm.swarmkept_new();
        this.__wbg_ptr = ret;
        SwarmKeptFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {number}
     */
    ptr_clip() {
        const ret = wasm.swarmkept_ptr_clip(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_clip_t() {
        const ret = wasm.swarmkept_ptr_clip_t(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_cull_r() {
        const ret = wasm.swarmkept_ptr_cull_r(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_des_x() {
        const ret = wasm.swarmkept_ptr_des_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_des_z() {
        const ret = wasm.swarmkept_ptr_des_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_featured_ids() {
        const ret = wasm.swarmkept_ptr_featured_ids(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_field_id() {
        const ret = wasm.swarmkept_ptr_field_id(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flags() {
        const ret = wasm.swarmkept_ptr_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flow_dx() {
        const ret = wasm.swarmkept_ptr_flow_dx(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flow_dz() {
        const ret = wasm.swarmkept_ptr_flow_dz(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * The camera's six planes, written by the page before a step: normal and constant each.
     * @returns {number}
     */
    ptr_frustum() {
        const ret = wasm.swarmkept_ptr_frustum(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_gait() {
        const ret = wasm.swarmkept_ptr_gait(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_height() {
        const ret = wasm.swarmkept_ptr_height(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_held_at() {
        const ret = wasm.swarmkept_ptr_held_at(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_ids() {
        const ret = wasm.swarmkept_ptr_ids(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_kind() {
        const ret = wasm.swarmkept_ptr_kind(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_knock_x() {
        const ret = wasm.swarmkept_ptr_knock_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_knock_z() {
        const ret = wasm.swarmkept_ptr_knock_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Four numbers a slot, the instance's looks.
     * @returns {number}
     */
    ptr_looks() {
        const ret = wasm.swarmkept_ptr_looks(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_mass() {
        const ret = wasm.swarmkept_ptr_mass(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_flags() {
        const ret = wasm.swarmkept_ptr_obs_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_r() {
        const ret = wasm.swarmkept_ptr_obs_r(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_x() {
        const ret = wasm.swarmkept_ptr_obs_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_z() {
        const ret = wasm.swarmkept_ptr_obs_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_out() {
        const ret = wasm.swarmkept_ptr_out(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_phase() {
        const ret = wasm.swarmkept_ptr_phase(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_pos_x() {
        const ret = wasm.swarmkept_ptr_pos_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_pos_y() {
        const ret = wasm.swarmkept_ptr_pos_y(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_pos_z() {
        const ret = wasm.swarmkept_ptr_pos_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_radius() {
        const ret = wasm.swarmkept_ptr_radius(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_relief_heights() {
        const ret = wasm.swarmkept_ptr_relief_heights(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_relief_slope_x() {
        const ret = wasm.swarmkept_ptr_relief_slope_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_relief_slope_z() {
        const ret = wasm.swarmkept_ptr_relief_slope_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_scale() {
        const ret = wasm.swarmkept_ptr_scale(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_speed() {
        const ret = wasm.swarmkept_ptr_speed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_target_yaw() {
        const ret = wasm.swarmkept_ptr_target_yaw(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_turn_rate() {
        const ret = wasm.swarmkept_ptr_turn_rate(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_vel_x() {
        const ret = wasm.swarmkept_ptr_vel_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_vel_z() {
        const ret = wasm.swarmkept_ptr_vel_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_wall_reach() {
        const ret = wasm.swarmkept_ptr_wall_reach(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_yaw() {
        const ret = wasm.swarmkept_ptr_yaw(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * An instance the page places itself in `kind`'s buffer: place, yaw, scale, its pose rows and their blend, its
     * four looks, the ground's slope.
     * @param {number} kind
     * @param {boolean} far
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} yaw
     * @param {number} scale
     * @param {number} row_a
     * @param {number} row_b
     * @param {number} blend
     * @param {number} look0
     * @param {number} look1
     * @param {number} look2
     * @param {number} look3
     * @param {number} slope_x
     * @param {number} slope_z
     */
    push_kind_instance(kind, far, x, y, z, yaw, scale, row_a, row_b, blend, look0, look1, look2, look3, slope_x, slope_z) {
        wasm.swarmkept_push_kind_instance(this.__wbg_ptr, kind, far, x, y, z, yaw, scale, row_a, row_b, blend, look0, look1, look2, look3, slope_x, slope_z);
    }
    rebuild_obstacle_grid() {
        wasm.swarmkept_rebuild_obstacle_grid(this.__wbg_ptr);
    }
    /**
     * A kind whose pose bank takes `bank_floats` at the head of each of its two buffers: its id.
     * @param {number} bank_floats
     * @returns {number}
     */
    register_kind(bank_floats) {
        const ret = wasm.swarmkept_register_kind(this.__wbg_ptr, bank_floats);
        return ret >>> 0;
    }
    /**
     * Clip `index`'s rows in every kind's bank: 0 idle, 1 walk, n + 1 the clip a slot's `clip` n plays.
     * @param {number} index
     * @param {number} start
     * @param {number} frames
     */
    set_clip(index, start, frames) {
        wasm.swarmkept_set_clip(this.__wbg_ptr, index, start, frames);
    }
    /**
     * One frame: moved, spaced, featured and packed (`swarm::kept::StepArgs`). The most any foe moved on an axis.
     * @param {number} dt
     * @param {number} time
     * @param {number} wall_radius
     * @param {number} wall_sides
     * @param {number} sep_passes
     * @param {number} max_neighbors
     * @param {number} accel
     * @param {number} knock_decay
     * @param {number} focus_x
     * @param {number} focus_z
     * @param {number} target_live
     * @param {number} far_start
     * @param {number} far_end
     * @param {number} target_x
     * @param {number} target_z
     * @param {boolean} has_target
     * @returns {number}
     */
    step_and_pack(dt, time, wall_radius, wall_sides, sep_passes, max_neighbors, accel, knock_decay, focus_x, focus_z, target_live, far_start, far_end, target_x, target_z, has_target) {
        const ret = wasm.swarmkept_step_and_pack(this.__wbg_ptr, dt, time, wall_radius, wall_sides, sep_passes, max_neighbors, accel, knock_decay, focus_x, focus_z, target_live, far_start, far_end, target_x, target_z, has_target);
        return ret;
    }
    /**
     * The game's numbers for the step (`swarm::kept::Tuning`): set before the first step.
     * @param {number} slow
     * @param {number} ground_rate
     * @param {number} keep_bias
     * @param {number} walk_from
     * @param {number} idle_period
     * @param {number} grid_half
     * @param {number} grid_pad
     * @param {number} space_share
     * @param {number} space_most
     * @param {number} space_damp
     * @param {number} idle_under
     */
    tune(slow, ground_rate, keep_bias, walk_from, idle_period, grid_half, grid_pad, space_share, space_most, space_damp, idle_under) {
        wasm.swarmkept_tune(this.__wbg_ptr, slow, ground_rate, keep_bias, walk_from, idle_period, grid_half, grid_pad, space_share, space_most, space_damp, idle_under);
    }
    wall_written() {
        wasm.swarmkept_wall_written(this.__wbg_ptr);
    }
}
if (Symbol.dispose) SwarmKept.prototype[Symbol.dispose] = SwarmKept.prototype.free;

export class SwarmSimulation {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        SwarmSimulationFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_swarmsimulation_free(ptr, 0);
    }
    /**
     * @param {number} count
     * @returns {number}
     */
    ensure(count) {
        const ret = wasm.swarmsimulation_ensure(this.__wbg_ptr, count);
        return ret >>> 0;
    }
    /**
     * @param {number} width
     * @param {number} cell
     * @param {number} half
     */
    ensure_flow(width, cell, half) {
        wasm.swarmsimulation_ensure_flow(this.__wbg_ptr, width, cell, half);
    }
    /**
     * @param {number} count
     */
    ensure_obstacles(count) {
        wasm.swarmsimulation_ensure_obstacles(this.__wbg_ptr, count);
    }
    constructor() {
        const ret = wasm.swarmsimulation_new();
        this.__wbg_ptr = ret;
        SwarmSimulationFinalization.register(this, this.__wbg_ptr, this);
        return this;
    }
    /**
     * @returns {number}
     */
    ptr_des_x() {
        const ret = wasm.swarmsimulation_ptr_des_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_des_z() {
        const ret = wasm.swarmsimulation_ptr_des_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flags() {
        const ret = wasm.swarmsimulation_ptr_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flow_dx() {
        const ret = wasm.swarmsimulation_ptr_flow_dx(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_flow_dz() {
        const ret = wasm.swarmsimulation_ptr_flow_dz(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_gait() {
        const ret = wasm.swarmsimulation_ptr_gait(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_knock_x() {
        const ret = wasm.swarmsimulation_ptr_knock_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_knock_z() {
        const ret = wasm.swarmsimulation_ptr_knock_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_mass() {
        const ret = wasm.swarmsimulation_ptr_mass(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_flags() {
        const ret = wasm.swarmsimulation_ptr_obs_flags(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_r() {
        const ret = wasm.swarmsimulation_ptr_obs_r(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_x() {
        const ret = wasm.swarmsimulation_ptr_obs_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_obs_z() {
        const ret = wasm.swarmsimulation_ptr_obs_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_phase() {
        const ret = wasm.swarmsimulation_ptr_phase(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_pos_x() {
        const ret = wasm.swarmsimulation_ptr_pos_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_pos_z() {
        const ret = wasm.swarmsimulation_ptr_pos_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_radius() {
        const ret = wasm.swarmsimulation_ptr_radius(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_speed() {
        const ret = wasm.swarmsimulation_ptr_speed(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_target_yaw() {
        const ret = wasm.swarmsimulation_ptr_target_yaw(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_turn_rate() {
        const ret = wasm.swarmsimulation_ptr_turn_rate(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_vel_x() {
        const ret = wasm.swarmsimulation_ptr_vel_x(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_vel_z() {
        const ret = wasm.swarmsimulation_ptr_vel_z(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    ptr_yaw() {
        const ret = wasm.swarmsimulation_ptr_yaw(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Retake typed views after growing a column or WebAssembly memory.
     * @param {number} count
     * @param {number} dt
     * @param {number} wall_radius
     * @param {number} wall_sides
     * @param {number} passes
     * @param {number} neighbors
     * @param {number} acceleration
     * @param {number} knock_decay_rate
     */
    step(count, dt, wall_radius, wall_sides, passes, neighbors, acceleration, knock_decay_rate) {
        wasm.swarmsimulation_step(this.__wbg_ptr, count, dt, wall_radius, wall_sides, passes, neighbors, acceleration, knock_decay_rate);
    }
}
if (Symbol.dispose) SwarmSimulation.prototype[Symbol.dispose] = SwarmSimulation.prototype.free;

/**
 * A field on its canvas: drawn by `draw`, a frame at a time.
 */
export class WindField {
    static __wrap(ptr) {
        const obj = Object.create(WindField.prototype);
        obj.__wbg_ptr = ptr;
        WindFieldFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        WindFieldFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_windfield_free(ptr, 0);
    }
    /**
     * How many points it draws.
     * @returns {number}
     */
    count() {
        const ret = wasm.windfield_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * A frame drawn onto the canvas at its size now: `numbers` the time and where things are (`WIND_FLOATS`), and
     * `home` whether the target's picture shows under the points.
     * @param {Float32Array | number[]} numbers
     * @param {boolean} home
     */
    draw(numbers, home) {
        const val2 = +home;
        const ptr0 = passArrayF32ToWasm0(numbers, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.windfield_draw(this.__wbg_ptr, ptr0, len0, val2);
    }
    /**
     * The target logo's picture (RGBA, `width` by `height`, not premultiplied), landed in from now on.
     * @param {Uint8Array | number[]} data
     * @param {number} width
     * @param {number} height
     */
    home(data, width, height) {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(data, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.windfield_home(this.__wbg_ptr, ptr0, len0, val2, val3);
    }
}
if (Symbol.dispose) WindField.prototype[Symbol.dispose] = WindField.prototype.free;

/**
 * An arm solved (`solveArm`): `numbers` its arm, goal and body as the page packs them, `out` its joints and answer.
 * @param {ArmMemory} memory
 * @param {Float64Array | number[]} numbers
 * @param {Float64Array} out
 */
export function arm_solve(memory, numbers, out) {
    _assertClass(memory, ArmMemory);
    let ptr0, len0, ptr1, len1;
    try {
        ptr0 = passArrayF64ToWasm0(numbers, wasm.__wbindgen_export);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF64ToWasm0(out, wasm.__wbindgen_export);
        len1 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 8, 8); }
        throw e;
    }
    wasm.arm_solve(memory.__wbg_ptr, ptr0, len0, ptr1, len1, out);
}

/**
 * Cloth hung from a waist draped over a body's limbs, in place (cloth.rs): `points` three floats each, `cols` a row
 * and its first row the waist; `down` and `round` each point's length to the one above and the next round, as cut;
 * `limbs` eight floats each (an axis's two ends, its radius at each), the hands' `hands` first, then the legs'.
 * @param {Float32Array} points
 * @param {Float32Array | number[]} down
 * @param {Float32Array | number[]} round
 * @param {Float64Array | number[]} limbs
 * @param {number} hands
 * @param {number} cols
 * @param {number} layer
 * @param {boolean} slit
 * @param {boolean} tucked
 * @param {Float32Array | number[]} angles
 * @param {number} passes
 */
export function drape_cloth(points, down, round, limbs, hands, cols, layer, slit, tucked, angles, passes) {
    const val6 = +hands;
    const val7 = +cols;
    const val8 = +layer;
    const val9 = +slit;
    const val10 = +tucked;
    const val11 = +passes;
    let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4;
    try {
        ptr0 = passArrayF32ToWasm0(points, wasm.__wbindgen_export);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF32ToWasm0(down, wasm.__wbindgen_export);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF32ToWasm0(round, wasm.__wbindgen_export);
        len2 = WASM_VECTOR_LEN;
        ptr3 = passArrayF64ToWasm0(limbs, wasm.__wbindgen_export);
        len3 = WASM_VECTOR_LEN;
        ptr4 = passArrayF32ToWasm0(angles, wasm.__wbindgen_export);
        len4 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
        if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 8, 8); }
        if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
        if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
        if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
        throw e;
    }
    wasm.drape_cloth(ptr0, len0, points, ptr1, len1, ptr2, len2, ptr3, len3, val6, val7, val8, val9, val10, ptr4, len4, val11);
}

/**
 * The floor's levels and edges (`GROUND_LEVELS`, `GROUND_EDGES`), and the place's relief (`heights` empty: none).
 * @param {Float64Array | number[]} levels
 * @param {Float64Array | number[]} edges
 * @param {Float32Array | number[]} heights
 * @param {number} half
 * @param {number} cell
 * @param {number} n
 * @param {boolean} dais
 */
export function legs_ground(levels, edges, heights, half, cell, n, dais) {
    const val4 = +half;
    const val5 = +cell;
    const val6 = +n;
    const val7 = +dais;
    let ptr0, len0, ptr1, len1, ptr2, len2;
    try {
        ptr0 = passArrayF64ToWasm0(levels, wasm.__wbindgen_export);
        len0 = WASM_VECTOR_LEN;
        ptr1 = passArrayF64ToWasm0(edges, wasm.__wbindgen_export);
        len1 = WASM_VECTOR_LEN;
        ptr2 = passArrayF32ToWasm0(heights, wasm.__wbindgen_export);
        len2 = WASM_VECTOR_LEN;
    } catch (e) {
        if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
        if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 8, 8); }
        if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 8, 8); }
        throw e;
    }
    wasm.legs_ground(ptr0, len0, ptr1, len1, ptr2, len2, val4, val5, val6, val7);
}

/**
 * Prepare an upload without a canvas or GPU, on a worker running the same module.
 * @param {Float32Array | number[]} positions
 * @param {Float32Array | number[]} normals
 * @param {Float32Array | number[]} uvs
 * @param {Float32Array | number[]} colors
 * @param {number} color_size
 * @param {Uint32Array | number[]} indices
 * @param {Uint16Array | number[]} joints
 * @param {Float32Array | number[]} weights
 * @returns {Uint8Array}
 */
export function pack_mesh(positions, normals, uvs, colors, color_size, indices, joints, weights) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        const val8 = +color_size;
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, ptr4, len4, ptr5, len5, ptr6, len6;
        try {
            ptr0 = passArrayF32ToWasm0(positions, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(normals, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArrayF32ToWasm0(uvs, wasm.__wbindgen_export);
            len2 = WASM_VECTOR_LEN;
            ptr3 = passArrayF32ToWasm0(colors, wasm.__wbindgen_export);
            len3 = WASM_VECTOR_LEN;
            ptr4 = passArray32ToWasm0(indices, wasm.__wbindgen_export);
            len4 = WASM_VECTOR_LEN;
            ptr5 = passArray16ToWasm0(joints, wasm.__wbindgen_export);
            len5 = WASM_VECTOR_LEN;
            ptr6 = passArrayF32ToWasm0(weights, wasm.__wbindgen_export);
            len6 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr6) { wasm.__wbindgen_export3(ptr6, len6 * 4, 4); }
            if (ptr5) { wasm.__wbindgen_export3(ptr5, len5 * 2, 2); }
            if (ptr4) { wasm.__wbindgen_export3(ptr4, len4 * 4, 4); }
            if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 4, 4); }
            if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.pack_mesh(retptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val8, ptr4, len4, ptr5, len5, ptr6, len6);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v9 = getArrayU8FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export3(r0, r1 * 1, 1);
        return v9;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

export function start() {
    wasm.start();
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg_Error_208446807d0d1e30: function(arg0, arg1) {
            const ret = Error(getStringFromWasm0(arg0, arg1));
            return ret;
        },
        __wbg_Window_41838cbcc08822b5: function(arg0) {
            const ret = arg0.Window;
            return ret;
        },
        __wbg_WorkerGlobalScope_448e3830f27a30fd: function(arg0) {
            const ret = arg0.WorkerGlobalScope;
            return ret;
        },
        __wbg___wbindgen_boolean_get_4f1baf9a00be3c74: function(arg0) {
            const v = arg0;
            const ret = typeof(v) === 'boolean' ? v : undefined;
            return isLikeNone(ret) ? 0xFFFFFF : ret ? 1 : 0;
        },
        __wbg___wbindgen_copy_to_typed_array_680b191e71920dc1: function(arg0, arg1, arg2) {
            new Uint8Array(arg2.buffer, arg2.byteOffset, arg2.byteLength).set(getArrayU8FromWasm0(arg0, arg1));
        },
        __wbg___wbindgen_debug_string_f249a2a76caa9a55: function(arg0, arg1) {
            const ret = debugString(arg1);
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg___wbindgen_is_function_741ff2bb612836f5: function(arg0) {
            const ret = typeof(arg0) === 'function';
            return ret;
        },
        __wbg___wbindgen_is_null_c22311b1cc228e3a: function(arg0) {
            const ret = arg0 === null;
            return ret;
        },
        __wbg___wbindgen_is_string_fc456fee5d3317de: function(arg0) {
            const ret = typeof(arg0) === 'string';
            return ret;
        },
        __wbg___wbindgen_is_undefined_be5b34249ff1fc15: function(arg0) {
            const ret = arg0 === undefined;
            return ret;
        },
        __wbg___wbindgen_jsval_eq_38d7bfbe4cc84039: function(arg0, arg1) {
            const ret = arg0 === arg1;
            return ret;
        },
        __wbg___wbindgen_number_get_934b640d0889af78: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'number' ? obj : undefined;
            getDataViewMemory0().setFloat64((arg0 >>> 0) + 8 * 1, isLikeNone(ret) ? 0 : ret, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, !isLikeNone(ret), true);
        },
        __wbg___wbindgen_string_get_7ce8eee7fd327545: function(arg0, arg1) {
            const obj = arg1;
            const ret = typeof(obj) === 'string' ? obj : undefined;
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg__wbg_cb_unref_09736879a3f67559: function(arg0) {
            arg0._wbg_cb_unref();
        },
        __wbg_beginComputePass_b3bb1a69e6a70bde: function(arg0, arg1) {
            const ret = arg0.beginComputePass(arg1);
            return ret;
        },
        __wbg_beginRenderPass_ac30593a03c9a74e: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.beginRenderPass(arg1);
            return ret;
        }, arguments); },
        __wbg_call_40b008ba32f73991: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.call(arg1);
            return ret;
        }, arguments); },
        __wbg_call_a410eb4b59ed5965: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.call(arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_clearBuffer_04c430657af58627: function(arg0, arg1, arg2, arg3) {
            arg0.clearBuffer(arg1, arg2, arg3);
        },
        __wbg_clearBuffer_eb7c07a594b58490: function(arg0, arg1, arg2) {
            arg0.clearBuffer(arg1, arg2);
        },
        __wbg_configure_2f4cbe7746e5aa81: function() { return handleError(function (arg0, arg1) {
            arg0.configure(arg1);
        }, arguments); },
        __wbg_copyBufferToBuffer_2c8a5726f948b97e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.copyBufferToBuffer(arg1, arg2, arg3, arg4, arg5);
        }, arguments); },
        __wbg_copyBufferToBuffer_d8141ff7d5df2685: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4) {
            arg0.copyBufferToBuffer(arg1, arg2, arg3, arg4);
        }, arguments); },
        __wbg_copyExternalImageToTexture_46bd889cd83d3bc2: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            arg0.copyExternalImageToTexture(arg1, arg2, arg3);
        }, arguments); },
        __wbg_copyTextureToBuffer_7594e30771291dba: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            arg0.copyTextureToBuffer(arg1, arg2, arg3);
        }, arguments); },
        __wbg_copyTextureToTexture_aa278b6e539310a3: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            arg0.copyTextureToTexture(arg1, arg2, arg3);
        }, arguments); },
        __wbg_createBindGroupLayout_03a20e72b41b406e: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createBindGroupLayout(arg1);
            return ret;
        }, arguments); },
        __wbg_createBindGroup_ec4dc4d9e46e1104: function(arg0, arg1) {
            const ret = arg0.createBindGroup(arg1);
            return ret;
        },
        __wbg_createBuffer_baa81dab839b6c5c: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createBuffer(arg1);
            return ret;
        }, arguments); },
        __wbg_createCommandEncoder_a5136f45baaba888: function(arg0, arg1) {
            const ret = arg0.createCommandEncoder(arg1);
            return ret;
        },
        __wbg_createComputePipeline_6a05383609fddac6: function(arg0, arg1) {
            const ret = arg0.createComputePipeline(arg1);
            return ret;
        },
        __wbg_createPipelineLayout_a955ff1e35a63634: function(arg0, arg1) {
            const ret = arg0.createPipelineLayout(arg1);
            return ret;
        },
        __wbg_createQuerySet_b68dbafb01930a3a: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createQuerySet(arg1);
            return ret;
        }, arguments); },
        __wbg_createRenderBundleEncoder_faace6b5c6dce63c: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createRenderBundleEncoder(arg1);
            return ret;
        }, arguments); },
        __wbg_createRenderPipeline_f31fc336274aaab2: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createRenderPipeline(arg1);
            return ret;
        }, arguments); },
        __wbg_createSampler_2fe8901be471a83a: function(arg0, arg1) {
            const ret = arg0.createSampler(arg1);
            return ret;
        },
        __wbg_createShaderModule_f540847678b68e08: function(arg0, arg1) {
            const ret = arg0.createShaderModule(arg1);
            return ret;
        },
        __wbg_createTexture_5e2361f396945928: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createTexture(arg1);
            return ret;
        }, arguments); },
        __wbg_createView_e495f88700d28104: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.createView(arg1);
            return ret;
        }, arguments); },
        __wbg_data_bf4b5c8a5fc46441: function(arg0, arg1) {
            const ret = arg1.data;
            const ptr1 = passArray8ToWasm0(ret, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_description_359d32310adf317e: function(arg0, arg1) {
            const ret = arg1.description;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_destroy_6e289142e39fe18b: function(arg0) {
            arg0.destroy();
        },
        __wbg_destroy_ac003021c8b3c54b: function(arg0) {
            arg0.destroy();
        },
        __wbg_dispatchWorkgroupsIndirect_30ab1138724a2c32: function(arg0, arg1, arg2) {
            arg0.dispatchWorkgroupsIndirect(arg1, arg2);
        },
        __wbg_dispatchWorkgroups_74a6ec8812ef9f3b: function(arg0, arg1, arg2, arg3) {
            arg0.dispatchWorkgroups(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0);
        },
        __wbg_document_3b5c3071b43e97ee: function(arg0) {
            const ret = arg0.document;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_drawIndexedIndirect_88b6c5e6b8c566fe: function(arg0, arg1, arg2) {
            arg0.drawIndexedIndirect(arg1, arg2);
        },
        __wbg_drawIndexedIndirect_d37723996c0d9d01: function(arg0, arg1, arg2) {
            arg0.drawIndexedIndirect(arg1, arg2);
        },
        __wbg_drawIndexed_509bab7249346f23: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.drawIndexed(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4, arg5 >>> 0);
        },
        __wbg_drawIndexed_8bcec1419f35c7a6: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.drawIndexed(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4, arg5 >>> 0);
        },
        __wbg_drawIndirect_193e39a1dda3a6c4: function(arg0, arg1, arg2) {
            arg0.drawIndirect(arg1, arg2);
        },
        __wbg_draw_977efcdcd4b12838: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.draw(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_end_23ba48463344fbc0: function(arg0) {
            arg0.end();
        },
        __wbg_end_3bbedaa037606029: function(arg0) {
            arg0.end();
        },
        __wbg_engine_new: function(arg0) {
            const ret = Engine.__wrap(arg0);
            return ret;
        },
        __wbg_error_2fa67a9496f77475: function(arg0) {
            const ret = arg0.error;
            return ret;
        },
        __wbg_error_757e9472f8410341: function(arg0, arg1) {
            let deferred0_0;
            let deferred0_1;
            try {
                deferred0_0 = arg0;
                deferred0_1 = arg1;
                console.error(getStringFromWasm0(arg0, arg1));
            } finally {
                wasm.__wbindgen_export3(deferred0_0, deferred0_1, 1);
            }
        },
        __wbg_error_d1fc0193610e0e39: function(arg0) {
            console.error(arg0);
        },
        __wbg_executeBundles_5eeb2ed60aa79074: function(arg0, arg1, arg2) {
            arg0.executeBundles(getArrayJsValueViewFromWasm0(arg1, arg2));
        },
        __wbg_features_29757024dfb82d0d: function(arg0) {
            const ret = arg0.features;
            return ret;
        },
        __wbg_features_b650c8412d082ef1: function(arg0) {
            const ret = arg0.features;
            return ret;
        },
        __wbg_finish_49529a046631ad9a: function(arg0) {
            const ret = arg0.finish();
            return ret;
        },
        __wbg_finish_678df663961386ff: function(arg0, arg1) {
            const ret = arg0.finish(arg1);
            return ret;
        },
        __wbg_finish_82c0df437816ea59: function(arg0, arg1) {
            const ret = arg0.finish(arg1);
            return ret;
        },
        __wbg_finish_cd2415f84ffcf0b0: function(arg0) {
            const ret = arg0.finish();
            return ret;
        },
        __wbg_getBindGroupLayout_eef82f7f1e8b2d6a: function(arg0, arg1) {
            const ret = arg0.getBindGroupLayout(arg1 >>> 0);
            return ret;
        },
        __wbg_getContext_1938edb9a972f63d: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getContext_d93f904b714852ae: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getCurrentTexture_e9d52aabce56f3fb: function() { return handleError(function (arg0) {
            const ret = arg0.getCurrentTexture();
            return ret;
        }, arguments); },
        __wbg_getImageData_284584d5017b9f60: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4) {
            const ret = arg0.getImageData(arg1, arg2, arg3, arg4);
            return ret;
        }, arguments); },
        __wbg_getImageData_45c2151e5321bb89: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4) {
            const ret = arg0.getImageData(arg1, arg2, arg3, arg4);
            return ret;
        }, arguments); },
        __wbg_getMappedRange_fd3092e276caa831: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getMappedRange(arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_getPreferredCanvasFormat_f775f4ebe1768892: function(arg0) {
            const ret = arg0.getPreferredCanvasFormat();
            return (__wbindgen_enum_GpuTextureFormat.indexOf(ret) + 1 || 102) - 1;
        },
        __wbg_get_0c55869fe53c7d14: function(arg0, arg1) {
            const ret = arg0[arg1 >>> 0];
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_get_2080c49015e35254: function() { return handleError(function (arg0, arg1) {
            const ret = Reflect.get(arg0, arg1);
            return ret;
        }, arguments); },
        __wbg_gpu_aa311a9494720027: function(arg0) {
            const ret = arg0.gpu;
            return ret;
        },
        __wbg_has_47b8eb16db92789a: function(arg0, arg1, arg2) {
            const ret = arg0.has(getStringFromWasm0(arg1, arg2));
            return ret;
        },
        __wbg_height_a587c99454238459: function(arg0) {
            const ret = arg0.height;
            return ret;
        },
        __wbg_height_a6466ebf29036658: function(arg0) {
            const ret = arg0.height;
            return ret;
        },
        __wbg_height_ac6f1c3f49c13fe2: function(arg0) {
            const ret = arg0.height;
            return ret;
        },
        __wbg_info_84c3d8389e807255: function(arg0) {
            const ret = arg0.info;
            return ret;
        },
        __wbg_instanceof_CanvasRenderingContext2d_72a60be8aaadecab: function(arg0) {
            let result;
            try {
                result = arg0 instanceof CanvasRenderingContext2D;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_GpuOutOfMemoryError_72d4f143d9ec20cb: function(arg0) {
            let result;
            try {
                result = arg0 instanceof GPUOutOfMemoryError;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_GpuValidationError_cdb716bc3a7ed585: function(arg0) {
            let result;
            try {
                result = arg0 instanceof GPUValidationError;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_HtmlCanvasElement_89f280683e987b9e: function(arg0) {
            let result;
            try {
                result = arg0 instanceof HTMLCanvasElement;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_HtmlImageElement_f22acd64d72ae23a: function(arg0) {
            let result;
            try {
                result = arg0 instanceof HTMLImageElement;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_ImageBitmap_536fdba57df2c6ac: function(arg0) {
            let result;
            try {
                result = arg0 instanceof ImageBitmap;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_OffscreenCanvasRenderingContext2d_a3c87a6b00a4bf2f: function(arg0) {
            let result;
            try {
                result = arg0 instanceof OffscreenCanvasRenderingContext2D;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_OffscreenCanvas_fcf6ec01367f54ec: function(arg0) {
            let result;
            try {
                result = arg0 instanceof OffscreenCanvas;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_Window_5cf453f5639aa1a2: function(arg0) {
            let result;
            try {
                result = arg0 instanceof Window;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_isFallbackAdapter_b70ad418e985d5d4: function(arg0) {
            const ret = arg0.isFallbackAdapter;
            return ret;
        },
        __wbg_label_b4e9fa173fb30ad5: function(arg0, arg1) {
            const ret = arg1.label;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_length_186163212ffe79c3: function(arg0) {
            const ret = arg0.length;
            return ret;
        },
        __wbg_limits_06ac8ea738a0d93e: function(arg0) {
            const ret = arg0.limits;
            return ret;
        },
        __wbg_limits_7f838192fdb36f0a: function(arg0) {
            const ret = arg0.limits;
            return ret;
        },
        __wbg_mapAsync_84aeaa5780c9b8c7: function(arg0, arg1, arg2, arg3) {
            const ret = arg0.mapAsync(arg1 >>> 0, arg2, arg3);
            return ret;
        },
        __wbg_matchMedia_b53687d22ec43649: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.matchMedia(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_matches_a47c420646498c64: function(arg0) {
            const ret = arg0.matches;
            return ret;
        },
        __wbg_maxBindGroupsPlusVertexBuffers_5a483d2af94e57bc: function(arg0) {
            const ret = arg0.maxBindGroupsPlusVertexBuffers;
            return ret;
        },
        __wbg_maxBindGroups_8280e3693e832071: function(arg0) {
            const ret = arg0.maxBindGroups;
            return ret;
        },
        __wbg_maxBindingsPerBindGroup_872ae44e536b19a5: function(arg0) {
            const ret = arg0.maxBindingsPerBindGroup;
            return ret;
        },
        __wbg_maxBufferSize_9dae4d9428e42f10: function(arg0) {
            const ret = arg0.maxBufferSize;
            return ret;
        },
        __wbg_maxColorAttachmentBytesPerSample_12d8884108587e97: function(arg0) {
            const ret = arg0.maxColorAttachmentBytesPerSample;
            return ret;
        },
        __wbg_maxColorAttachments_deb9217288cb10c6: function(arg0) {
            const ret = arg0.maxColorAttachments;
            return ret;
        },
        __wbg_maxComputeInvocationsPerWorkgroup_c4b13a829ed0b259: function(arg0) {
            const ret = arg0.maxComputeInvocationsPerWorkgroup;
            return ret;
        },
        __wbg_maxComputeWorkgroupSizeX_91c35c8e026d4b2e: function(arg0) {
            const ret = arg0.maxComputeWorkgroupSizeX;
            return ret;
        },
        __wbg_maxComputeWorkgroupSizeY_961e4fb0ccb8e424: function(arg0) {
            const ret = arg0.maxComputeWorkgroupSizeY;
            return ret;
        },
        __wbg_maxComputeWorkgroupSizeZ_62c453c3b2746fe1: function(arg0) {
            const ret = arg0.maxComputeWorkgroupSizeZ;
            return ret;
        },
        __wbg_maxComputeWorkgroupStorageSize_dcf9113c2281aa6c: function(arg0) {
            const ret = arg0.maxComputeWorkgroupStorageSize;
            return ret;
        },
        __wbg_maxComputeWorkgroupsPerDimension_c8e2df553b22565e: function(arg0) {
            const ret = arg0.maxComputeWorkgroupsPerDimension;
            return ret;
        },
        __wbg_maxDynamicStorageBuffersPerPipelineLayout_43810e253385b7f5: function(arg0) {
            const ret = arg0.maxDynamicStorageBuffersPerPipelineLayout;
            return ret;
        },
        __wbg_maxDynamicUniformBuffersPerPipelineLayout_e160bf315957a3a1: function(arg0) {
            const ret = arg0.maxDynamicUniformBuffersPerPipelineLayout;
            return ret;
        },
        __wbg_maxInterStageShaderVariables_62a6f8974aa80170: function(arg0) {
            const ret = arg0.maxInterStageShaderVariables;
            return ret;
        },
        __wbg_maxSampledTexturesPerShaderStage_45931d0d0e425368: function(arg0) {
            const ret = arg0.maxSampledTexturesPerShaderStage;
            return ret;
        },
        __wbg_maxSamplersPerShaderStage_fd87b1b55a1bce03: function(arg0) {
            const ret = arg0.maxSamplersPerShaderStage;
            return ret;
        },
        __wbg_maxStorageBufferBindingSize_bec702c6fccfd8d5: function(arg0) {
            const ret = arg0.maxStorageBufferBindingSize;
            return ret;
        },
        __wbg_maxStorageBuffersPerShaderStage_36af4d1cf6b73e49: function(arg0) {
            const ret = arg0.maxStorageBuffersPerShaderStage;
            return ret;
        },
        __wbg_maxStorageTexturesPerShaderStage_bf0523882733deac: function(arg0) {
            const ret = arg0.maxStorageTexturesPerShaderStage;
            return ret;
        },
        __wbg_maxTextureArrayLayers_7c675fa8f48e7e97: function(arg0) {
            const ret = arg0.maxTextureArrayLayers;
            return ret;
        },
        __wbg_maxTextureDimension1D_bb69683afe97bf80: function(arg0) {
            const ret = arg0.maxTextureDimension1D;
            return ret;
        },
        __wbg_maxTextureDimension2D_cee54c433bf3b9c1: function(arg0) {
            const ret = arg0.maxTextureDimension2D;
            return ret;
        },
        __wbg_maxTextureDimension3D_ae26b58b1450c99a: function(arg0) {
            const ret = arg0.maxTextureDimension3D;
            return ret;
        },
        __wbg_maxUniformBufferBindingSize_00f780f64f0dd7c4: function(arg0) {
            const ret = arg0.maxUniformBufferBindingSize;
            return ret;
        },
        __wbg_maxUniformBuffersPerShaderStage_2c2054e9d96df7ad: function(arg0) {
            const ret = arg0.maxUniformBuffersPerShaderStage;
            return ret;
        },
        __wbg_maxVertexAttributes_425aa710b80da882: function(arg0) {
            const ret = arg0.maxVertexAttributes;
            return ret;
        },
        __wbg_maxVertexBufferArrayStride_8f0c56e46eba7c97: function(arg0) {
            const ret = arg0.maxVertexBufferArrayStride;
            return ret;
        },
        __wbg_maxVertexBuffers_473f2615aa5963dd: function(arg0) {
            const ret = arg0.maxVertexBuffers;
            return ret;
        },
        __wbg_message_bb4d389df9355dd2: function(arg0, arg1) {
            const ret = arg1.message;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_minStorageBufferOffsetAlignment_f9ce2fe03a21a2e4: function(arg0) {
            const ret = arg0.minStorageBufferOffsetAlignment;
            return ret;
        },
        __wbg_minUniformBufferOffsetAlignment_bca4b75f696bbf11: function(arg0) {
            const ret = arg0.minUniformBufferOffsetAlignment;
            return ret;
        },
        __wbg_naturalHeight_fb7d27a9642e796c: function(arg0) {
            const ret = arg0.naturalHeight;
            return ret;
        },
        __wbg_naturalWidth_c3b5a9ac32cd185e: function(arg0) {
            const ret = arg0.naturalWidth;
            return ret;
        },
        __wbg_navigator_9641ab32fa612dd1: function(arg0) {
            const ret = arg0.navigator;
            return ret;
        },
        __wbg_navigator_c17f443a6fe5d38d: function(arg0) {
            const ret = arg0.navigator;
            return ret;
        },
        __wbg_new_2bfd0f45e60518b1: function() { return handleError(function (arg0, arg1) {
            const ret = new OffscreenCanvas(arg0 >>> 0, arg1 >>> 0);
            return ret;
        }, arguments); },
        __wbg_new_bb74001155cb8ca8: function() {
            const ret = new Error();
            return ret;
        },
        __wbg_new_cd4348290afae586: function() {
            const ret = new Object();
            return ret;
        },
        __wbg_new_typed_6b60b99917da27d6: function() {
            const ret = new Object();
            return ret;
        },
        __wbg_new_typed_e09da9dae6ee5935: function(arg0, arg1) {
            try {
                var state0 = {a: arg0, b: arg1};
                var cb0 = (arg0, arg1) => {
                    const a = state0.a;
                    state0.a = 0;
                    try {
                        return __wasm_bindgen_func_elem_3449(a, state0.b, arg0, arg1);
                    } finally {
                        state0.a = a;
                    }
                };
                const ret = new Promise(cb0);
                return ret;
            } finally {
                state0.a = 0;
            }
        },
        __wbg_new_with_byte_offset_and_length_3cd32055a417f095: function(arg0, arg1, arg2) {
            const ret = new Uint8Array(arg0, arg1 >>> 0, arg2 >>> 0);
            return ret;
        },
        __wbg_now_043d245551b22f9c: function(arg0) {
            const ret = arg0.now();
            return ret;
        },
        __wbg_onSubmittedWorkDone_f62945abb48d8a84: function(arg0) {
            const ret = arg0.onSubmittedWorkDone();
            return ret;
        },
        __wbg_performance_50e6a3f8dc80bbca: function(arg0) {
            const ret = arg0.performance;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_pointerLockElement_2a03445f48e55859: function(arg0) {
            const ret = arg0.pointerLockElement;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_preventDefault_cfb06b02e7406899: function(arg0) {
            arg0.preventDefault();
        },
        __wbg_prototypesetcall_13162965d1fe7aa3: function(arg0, arg1, arg2) {
            Uint8Array.prototype.set.call(getArrayU8FromWasm0(arg0, arg1), arg2);
        },
        __wbg_querySelectorAll_6c1bd81d448fb480: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.querySelectorAll(getStringFromWasm0(arg1, arg2));
            return ret;
        }, arguments); },
        __wbg_queueMicrotask_1e8503a8a690f0a3: function(arg0) {
            const ret = arg0.queueMicrotask;
            return ret;
        },
        __wbg_queueMicrotask_4a1a4d8dd332373b: function(arg0) {
            queueMicrotask(arg0);
        },
        __wbg_queue_41b76331de876d9d: function(arg0) {
            const ret = arg0.queue;
            return ret;
        },
        __wbg_requestAdapter_b725cba92e32c4ce: function(arg0, arg1) {
            const ret = arg0.requestAdapter(arg1);
            return ret;
        },
        __wbg_requestDevice_45bc1149c3b98eaf: function(arg0, arg1) {
            const ret = arg0.requestDevice(arg1);
            return ret;
        },
        __wbg_resolveQuerySet_3eb16017fd6ef873: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.resolveQuerySet(arg1, arg2 >>> 0, arg3 >>> 0, arg4, arg5 >>> 0);
        },
        __wbg_resolve_dbf78ab4942478b0: function(arg0) {
            const ret = Promise.resolve(arg0);
            return ret;
        },
        __wbg_setBindGroup_09aa10258bd4dc11: function(arg0, arg1, arg2) {
            arg0.setBindGroup(arg1 >>> 0, arg2);
        },
        __wbg_setBindGroup_0e4a7b8b254673b9: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.setBindGroup(arg1 >>> 0, arg2, getArrayU32FromWasm0(arg3, arg4), arg5, arg6 >>> 0);
        }, arguments); },
        __wbg_setBindGroup_1a145239764ea257: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.setBindGroup(arg1 >>> 0, arg2, getArrayU32FromWasm0(arg3, arg4), arg5, arg6 >>> 0);
        }, arguments); },
        __wbg_setBindGroup_3cddba70b0861db7: function(arg0, arg1, arg2) {
            arg0.setBindGroup(arg1 >>> 0, arg2);
        },
        __wbg_setBindGroup_8b08259fb12cc695: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.setBindGroup(arg1 >>> 0, arg2, getArrayU32FromWasm0(arg3, arg4), arg5, arg6 >>> 0);
        }, arguments); },
        __wbg_setBindGroup_c3a39fd8d0149600: function(arg0, arg1, arg2) {
            arg0.setBindGroup(arg1 >>> 0, arg2);
        },
        __wbg_setBlendConstant_49282f54c2fa2e20: function() { return handleError(function (arg0, arg1) {
            arg0.setBlendConstant(arg1);
        }, arguments); },
        __wbg_setIndexBuffer_1872a074063dc4d2: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.setIndexBuffer(arg1, __wbindgen_enum_GpuIndexFormat[arg2], arg3, arg4);
        },
        __wbg_setIndexBuffer_8ce2348fa1e687b8: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.setIndexBuffer(arg1, __wbindgen_enum_GpuIndexFormat[arg2], arg3, arg4);
        },
        __wbg_setPipeline_1368374122476dc8: function(arg0, arg1) {
            arg0.setPipeline(arg1);
        },
        __wbg_setPipeline_823fe7d48236b840: function(arg0, arg1) {
            arg0.setPipeline(arg1);
        },
        __wbg_setPipeline_90f05f254f9ee3bf: function(arg0, arg1) {
            arg0.setPipeline(arg1);
        },
        __wbg_setScissorRect_5b13089a95f2dadd: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.setScissorRect(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_setVertexBuffer_6cb9f5432f1462e2: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.setVertexBuffer(arg1 >>> 0, arg2, arg3, arg4);
        },
        __wbg_setVertexBuffer_7b1dea5f1f3f6952: function(arg0, arg1, arg2, arg3) {
            arg0.setVertexBuffer(arg1 >>> 0, arg2, arg3);
        },
        __wbg_setVertexBuffer_ae8fd45a2be9818c: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.setVertexBuffer(arg1 >>> 0, arg2, arg3, arg4);
        },
        __wbg_setVertexBuffer_ff00b7e9bfd9257d: function(arg0, arg1, arg2, arg3) {
            arg0.setVertexBuffer(arg1 >>> 0, arg2, arg3);
        },
        __wbg_set_118fefd528ab0a79: function(arg0, arg1, arg2) {
            arg0.set(arg1, arg2 >>> 0);
        },
        __wbg_set_2793479888329cb6: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = Reflect.set(arg0, arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_set_a_b8a7f56fa358e664: function(arg0, arg1) {
            arg0.a = arg1;
        },
        __wbg_set_access_46b3e62b6a30d608: function(arg0, arg1) {
            arg0.access = __wbindgen_enum_GpuStorageTextureAccess[arg1];
        },
        __wbg_set_address_mode_u_f67593eba8917d58: function(arg0, arg1) {
            arg0.addressModeU = __wbindgen_enum_GpuAddressMode[arg1];
        },
        __wbg_set_address_mode_v_8366e992c3ec2680: function(arg0, arg1) {
            arg0.addressModeV = __wbindgen_enum_GpuAddressMode[arg1];
        },
        __wbg_set_address_mode_w_53ae7ff9fc27d31b: function(arg0, arg1) {
            arg0.addressModeW = __wbindgen_enum_GpuAddressMode[arg1];
        },
        __wbg_set_alpha_041ea339c691473c: function(arg0, arg1) {
            arg0.alpha = arg1;
        },
        __wbg_set_alpha_mode_edf7c742eee7ac74: function(arg0, arg1) {
            arg0.alphaMode = __wbindgen_enum_GpuCanvasAlphaMode[arg1];
        },
        __wbg_set_alpha_to_coverage_enabled_66b16e2395f2145a: function(arg0, arg1) {
            arg0.alphaToCoverageEnabled = arg1 !== 0;
        },
        __wbg_set_array_layer_count_f652f75c2d85d00b: function(arg0, arg1) {
            arg0.arrayLayerCount = arg1 >>> 0;
        },
        __wbg_set_array_stride_f64_d4a555ef4287a90a: function(arg0, arg1) {
            arg0.arrayStride = arg1;
        },
        __wbg_set_aspect_0820f36ab69e69c7: function(arg0, arg1) {
            arg0.aspect = __wbindgen_enum_GpuTextureAspect[arg1];
        },
        __wbg_set_aspect_4eaf6e4f871485aa: function(arg0, arg1) {
            arg0.aspect = __wbindgen_enum_GpuTextureAspect[arg1];
        },
        __wbg_set_aspect_6d1e8e6bdf0ac1a6: function(arg0, arg1) {
            arg0.aspect = __wbindgen_enum_GpuTextureAspect[arg1];
        },
        __wbg_set_attributes_6753fa3eefb33349: function(arg0, arg1, arg2) {
            arg0.attributes = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_b_1f0c9c5f62003b93: function(arg0, arg1) {
            arg0.b = arg1;
        },
        __wbg_set_base_array_layer_766baefe617e7450: function(arg0, arg1) {
            arg0.baseArrayLayer = arg1 >>> 0;
        },
        __wbg_set_base_mip_level_6c4e57453fe07edf: function(arg0, arg1) {
            arg0.baseMipLevel = arg1 >>> 0;
        },
        __wbg_set_beginning_of_pass_write_index_bda54c444871cf36: function(arg0, arg1) {
            arg0.beginningOfPassWriteIndex = arg1 >>> 0;
        },
        __wbg_set_beginning_of_pass_write_index_ce26d46a975d94e3: function(arg0, arg1) {
            arg0.beginningOfPassWriteIndex = arg1 >>> 0;
        },
        __wbg_set_bind_group_layouts_78efad321b8db306: function(arg0, arg1, arg2) {
            arg0.bindGroupLayouts = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_binding_49121810d92bb656: function(arg0, arg1) {
            arg0.binding = arg1 >>> 0;
        },
        __wbg_set_binding_921af47b178839b7: function(arg0, arg1) {
            arg0.binding = arg1 >>> 0;
        },
        __wbg_set_blend_9b68fe4192551c11: function(arg0, arg1) {
            arg0.blend = arg1;
        },
        __wbg_set_buffer_3eb765d2630ec17e: function(arg0, arg1) {
            arg0.buffer = arg1;
        },
        __wbg_set_buffer_e254d16772ccdf1f: function(arg0, arg1) {
            arg0.buffer = arg1;
        },
        __wbg_set_buffer_f0412de54dad59a0: function(arg0, arg1) {
            arg0.buffer = arg1;
        },
        __wbg_set_buffers_4bae4e561a9fa5bc: function(arg0, arg1, arg2) {
            arg0.buffers = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_bytes_per_row_2edc74cba6ac1b69: function(arg0, arg1) {
            arg0.bytesPerRow = arg1 >>> 0;
        },
        __wbg_set_bytes_per_row_5b4cd93af94a0d4b: function(arg0, arg1) {
            arg0.bytesPerRow = arg1 >>> 0;
        },
        __wbg_set_clear_value_gpu_color_dict_b12131c44b7f5a0b: function(arg0, arg1) {
            arg0.clearValue = arg1;
        },
        __wbg_set_code_71b4a924b594417d: function(arg0, arg1, arg2) {
            arg0.code = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_color_173beb3f62e0fe38: function(arg0, arg1) {
            arg0.color = arg1;
        },
        __wbg_set_color_attachments_bb683d934e2d6222: function(arg0, arg1, arg2) {
            arg0.colorAttachments = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_color_formats_2263bcb19822aead: function(arg0, arg1, arg2) {
            arg0.colorFormats = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_compare_1f37d6bc9b4479b5: function(arg0, arg1) {
            arg0.compare = __wbindgen_enum_GpuCompareFunction[arg1];
        },
        __wbg_set_compare_9f209c2a21e5f8cc: function(arg0, arg1) {
            arg0.compare = __wbindgen_enum_GpuCompareFunction[arg1];
        },
        __wbg_set_compute_6328b3ac805fa957: function(arg0, arg1) {
            arg0.compute = arg1;
        },
        __wbg_set_count_02820c919f8591db: function(arg0, arg1) {
            arg0.count = arg1 >>> 0;
        },
        __wbg_set_count_c31ce44133f5b28b: function(arg0, arg1) {
            arg0.count = arg1 >>> 0;
        },
        __wbg_set_cull_mode_2571e6256445d311: function(arg0, arg1) {
            arg0.cullMode = __wbindgen_enum_GpuCullMode[arg1];
        },
        __wbg_set_depth_bias_9ff79c074fab3395: function(arg0, arg1) {
            arg0.depthBias = arg1;
        },
        __wbg_set_depth_bias_clamp_b9dfc0449214a137: function(arg0, arg1) {
            arg0.depthBiasClamp = arg1;
        },
        __wbg_set_depth_bias_slope_scale_bacfbadca941fcf5: function(arg0, arg1) {
            arg0.depthBiasSlopeScale = arg1;
        },
        __wbg_set_depth_clear_value_bbfc087b5b4b6d06: function(arg0, arg1) {
            arg0.depthClearValue = arg1;
        },
        __wbg_set_depth_compare_706f99d5a7658960: function(arg0, arg1) {
            arg0.depthCompare = __wbindgen_enum_GpuCompareFunction[arg1];
        },
        __wbg_set_depth_fail_op_8cc03f38206b087f: function(arg0, arg1) {
            arg0.depthFailOp = __wbindgen_enum_GpuStencilOperation[arg1];
        },
        __wbg_set_depth_load_op_96d40a8e26164544: function(arg0, arg1) {
            arg0.depthLoadOp = __wbindgen_enum_GpuLoadOp[arg1];
        },
        __wbg_set_depth_or_array_layers_41d9bf5003084813: function(arg0, arg1) {
            arg0.depthOrArrayLayers = arg1 >>> 0;
        },
        __wbg_set_depth_read_only_8be6458323119975: function(arg0, arg1) {
            arg0.depthReadOnly = arg1 !== 0;
        },
        __wbg_set_depth_read_only_d0109d302015ced8: function(arg0, arg1) {
            arg0.depthReadOnly = arg1 !== 0;
        },
        __wbg_set_depth_stencil_attachment_7a083fe21730d473: function(arg0, arg1) {
            arg0.depthStencilAttachment = arg1;
        },
        __wbg_set_depth_stencil_f138ba545e6cc4d4: function(arg0, arg1) {
            arg0.depthStencil = arg1;
        },
        __wbg_set_depth_stencil_format_074aebd38eb674ca: function(arg0, arg1) {
            arg0.depthStencilFormat = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_depth_store_op_3e7ee4bf89cda835: function(arg0, arg1) {
            arg0.depthStoreOp = __wbindgen_enum_GpuStoreOp[arg1];
        },
        __wbg_set_depth_write_enabled_c1ad58fe7207ef11: function(arg0, arg1) {
            arg0.depthWriteEnabled = arg1 !== 0;
        },
        __wbg_set_device_2b7e0e4f69784351: function(arg0, arg1) {
            arg0.device = arg1;
        },
        __wbg_set_dimension_536f245d466cca10: function(arg0, arg1) {
            arg0.dimension = __wbindgen_enum_GpuTextureDimension[arg1];
        },
        __wbg_set_dimension_91e724d498a35c9a: function(arg0, arg1) {
            arg0.dimension = __wbindgen_enum_GpuTextureViewDimension[arg1];
        },
        __wbg_set_dst_factor_9789f02ad2a0c61e: function(arg0, arg1) {
            arg0.dstFactor = __wbindgen_enum_GpuBlendFactor[arg1];
        },
        __wbg_set_end_of_pass_write_index_4b0931cfb0c1f44c: function(arg0, arg1) {
            arg0.endOfPassWriteIndex = arg1 >>> 0;
        },
        __wbg_set_end_of_pass_write_index_bd996c6cc50b794b: function(arg0, arg1) {
            arg0.endOfPassWriteIndex = arg1 >>> 0;
        },
        __wbg_set_entries_02ae66da25c9ddae: function(arg0, arg1, arg2) {
            arg0.entries = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_entries_8036374af27741dc: function(arg0, arg1, arg2) {
            arg0.entries = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_entry_point_79bb4d8fb01c97ec: function(arg0, arg1, arg2) {
            arg0.entryPoint = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_entry_point_89ecd5ddd9c56d5c: function(arg0, arg1, arg2) {
            arg0.entryPoint = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_entry_point_b4eb7d2dd59b5c76: function(arg0, arg1, arg2) {
            arg0.entryPoint = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_external_texture_34c43368e77cc844: function(arg0, arg1) {
            arg0.externalTexture = arg1;
        },
        __wbg_set_fail_op_e901d7b520ae0e15: function(arg0, arg1) {
            arg0.failOp = __wbindgen_enum_GpuStencilOperation[arg1];
        },
        __wbg_set_flip_y_8ec15ff942bd5faf: function(arg0, arg1) {
            arg0.flipY = arg1 !== 0;
        },
        __wbg_set_format_1d70746424721ed1: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_format_594ffafc6477f59d: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_format_781ab1cf2f8f2465: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuVertexFormat[arg1];
        },
        __wbg_set_format_8003fc2174c14359: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_format_c1603ca98ab9cb13: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_format_cdccd8422de3c885: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_format_df8baca64e04f5ef: function(arg0, arg1) {
            arg0.format = __wbindgen_enum_GpuTextureFormat[arg1];
        },
        __wbg_set_fragment_3635fd557dbd99bc: function(arg0, arg1) {
            arg0.fragment = arg1;
        },
        __wbg_set_front_face_13105806890daab7: function(arg0, arg1) {
            arg0.frontFace = __wbindgen_enum_GpuFrontFace[arg1];
        },
        __wbg_set_g_9d2890d6fb93dba4: function(arg0, arg1) {
            arg0.g = arg1;
        },
        __wbg_set_has_dynamic_offset_0086bc7faede16d1: function(arg0, arg1) {
            arg0.hasDynamicOffset = arg1 !== 0;
        },
        __wbg_set_height_546367a98b9ab695: function(arg0, arg1) {
            arg0.height = arg1 >>> 0;
        },
        __wbg_set_height_ae0610d318c3428c: function(arg0, arg1) {
            arg0.height = arg1 >>> 0;
        },
        __wbg_set_height_ae24c2f7d580ae0a: function(arg0, arg1) {
            arg0.height = arg1 >>> 0;
        },
        __wbg_set_label_0b78f43973577425: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_16858d210dffe9ff: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_1d7c053bc726e08f: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_1e431973068c0ea4: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_2d3e4456ff9a120a: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_3496130b3ab6f8f0: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_39038ba992db5f45: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_5e1a79b630ee9fa3: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_89172d31c03b3375: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_a71d5f5c41bed969: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_d133ac18919ae10f: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_dcaa5d479cbb5311: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_dcb16ec336a5420d: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_e9f1af9890ad68b6: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_ea59541fa72ee985: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_ef8bfd8864e594a4: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_f9171cd5c971dbf2: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_label_fd0b57455fc6190f: function(arg0, arg1, arg2) {
            arg0.label = getStringFromWasm0(arg1, arg2);
        },
        __wbg_set_layout_6b757fab7265d0f7: function(arg0, arg1) {
            arg0.layout = arg1;
        },
        __wbg_set_layout_905339a584186697: function(arg0, arg1) {
            arg0.layout = arg1;
        },
        __wbg_set_layout_bfddc4788acb0736: function(arg0, arg1) {
            arg0.layout = arg1;
        },
        __wbg_set_layout_gpu_auto_layout_mode_0e86cf27fd7c9e0c: function(arg0, arg1) {
            arg0.layout = __wbindgen_enum_GpuAutoLayoutMode[arg1];
        },
        __wbg_set_layout_gpu_auto_layout_mode_89827b74212f80b4: function(arg0, arg1) {
            arg0.layout = __wbindgen_enum_GpuAutoLayoutMode[arg1];
        },
        __wbg_set_load_op_9a24b40a8df7115b: function(arg0, arg1) {
            arg0.loadOp = __wbindgen_enum_GpuLoadOp[arg1];
        },
        __wbg_set_lod_max_clamp_c1935a38a79d7f3b: function(arg0, arg1) {
            arg0.lodMaxClamp = arg1;
        },
        __wbg_set_lod_min_clamp_27d01e7c2938fe09: function(arg0, arg1) {
            arg0.lodMinClamp = arg1;
        },
        __wbg_set_mag_filter_657599d734cdc0d9: function(arg0, arg1) {
            arg0.magFilter = __wbindgen_enum_GpuFilterMode[arg1];
        },
        __wbg_set_mapped_at_creation_a4cd55019116b792: function(arg0, arg1) {
            arg0.mappedAtCreation = arg1 !== 0;
        },
        __wbg_set_mask_7a39674fcbc00286: function(arg0, arg1) {
            arg0.mask = arg1 >>> 0;
        },
        __wbg_set_max_anisotropy_b05f95dcdfdae8bb: function(arg0, arg1) {
            arg0.maxAnisotropy = arg1;
        },
        __wbg_set_min_binding_size_f64_2458ad9bffad7ea7: function(arg0, arg1) {
            arg0.minBindingSize = arg1;
        },
        __wbg_set_min_filter_93e33f778b66ecb0: function(arg0, arg1) {
            arg0.minFilter = __wbindgen_enum_GpuFilterMode[arg1];
        },
        __wbg_set_mip_level_132cb1a8de4434d4: function(arg0, arg1) {
            arg0.mipLevel = arg1 >>> 0;
        },
        __wbg_set_mip_level_count_19560e4f63320832: function(arg0, arg1) {
            arg0.mipLevelCount = arg1 >>> 0;
        },
        __wbg_set_mip_level_count_ef313d3a441aa51e: function(arg0, arg1) {
            arg0.mipLevelCount = arg1 >>> 0;
        },
        __wbg_set_mip_level_dbdf4ee3ba07c689: function(arg0, arg1) {
            arg0.mipLevel = arg1 >>> 0;
        },
        __wbg_set_mipmap_filter_aacb60d49a794ef5: function(arg0, arg1) {
            arg0.mipmapFilter = __wbindgen_enum_GpuMipmapFilterMode[arg1];
        },
        __wbg_set_mode_73d9eb9243253108: function(arg0, arg1) {
            arg0.mode = __wbindgen_enum_GpuCanvasToneMappingMode[arg1];
        },
        __wbg_set_module_85e1d5368a2b9422: function(arg0, arg1) {
            arg0.module = arg1;
        },
        __wbg_set_module_bffb3e27ccc03d8d: function(arg0, arg1) {
            arg0.module = arg1;
        },
        __wbg_set_module_c746beebaa6ede01: function(arg0, arg1) {
            arg0.module = arg1;
        },
        __wbg_set_multisample_7471ab77b8e5a567: function(arg0, arg1) {
            arg0.multisample = arg1;
        },
        __wbg_set_multisampled_d385dcc24cbcdac9: function(arg0, arg1) {
            arg0.multisampled = arg1 !== 0;
        },
        __wbg_set_offset_f64_106ac70d42ed0b22: function(arg0, arg1) {
            arg0.offset = arg1;
        },
        __wbg_set_offset_f64_1596700fad993892: function(arg0, arg1) {
            arg0.offset = arg1;
        },
        __wbg_set_offset_f64_b1157147188cb175: function(arg0, arg1) {
            arg0.offset = arg1;
        },
        __wbg_set_offset_f64_f65aa794a52b87dc: function(arg0, arg1) {
            arg0.offset = arg1;
        },
        __wbg_set_onuncapturederror_1a772a1feba5ec1d: function(arg0, arg1) {
            arg0.onuncapturederror = arg1;
        },
        __wbg_set_operation_b82c9485304b393c: function(arg0, arg1) {
            arg0.operation = __wbindgen_enum_GpuBlendOperation[arg1];
        },
        __wbg_set_origin_gpu_origin_2d_dict_caec97b0c0ec6404: function(arg0, arg1) {
            arg0.origin = arg1;
        },
        __wbg_set_origin_gpu_origin_3d_dict_9daf983462369d1b: function(arg0, arg1) {
            arg0.origin = arg1;
        },
        __wbg_set_origin_gpu_origin_3d_dict_c2b5dc3bd3763139: function(arg0, arg1) {
            arg0.origin = arg1;
        },
        __wbg_set_pass_op_3b1d192c54b1a827: function(arg0, arg1) {
            arg0.passOp = __wbindgen_enum_GpuStencilOperation[arg1];
        },
        __wbg_set_power_preference_06107ba643e66249: function(arg0, arg1) {
            arg0.powerPreference = __wbindgen_enum_GpuPowerPreference[arg1];
        },
        __wbg_set_premultiplied_alpha_3898c3af6b1e9647: function(arg0, arg1) {
            arg0.premultipliedAlpha = arg1 !== 0;
        },
        __wbg_set_primitive_14377cb8cbd23584: function(arg0, arg1) {
            arg0.primitive = arg1;
        },
        __wbg_set_query_set_a1af7e0b244eb437: function(arg0, arg1) {
            arg0.querySet = arg1;
        },
        __wbg_set_query_set_da20f7d5b37c78e1: function(arg0, arg1) {
            arg0.querySet = arg1;
        },
        __wbg_set_r_473d4bd5f6ddbe44: function(arg0, arg1) {
            arg0.r = arg1;
        },
        __wbg_set_required_features_ef8aeb4d5f909e03: function(arg0, arg1, arg2) {
            arg0.requiredFeatures = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_required_limits_a80a53fd4744ccb2: function(arg0, arg1) {
            arg0.requiredLimits = arg1;
        },
        __wbg_set_resolve_target_gpu_texture_view_6c8f66cd96330a45: function(arg0, arg1) {
            arg0.resolveTarget = arg1;
        },
        __wbg_set_resource_d37005b6a3d3375f: function(arg0, arg1) {
            arg0.resource = arg1;
        },
        __wbg_set_resource_gpu_buffer_binding_8e9be21bc9a45330: function(arg0, arg1) {
            arg0.resource = arg1;
        },
        __wbg_set_resource_gpu_texture_view_e3bf3810e7168d2b: function(arg0, arg1) {
            arg0.resource = arg1;
        },
        __wbg_set_rows_per_image_aa7986b60cd7869e: function(arg0, arg1) {
            arg0.rowsPerImage = arg1 >>> 0;
        },
        __wbg_set_rows_per_image_e9f4da51b05f4ee1: function(arg0, arg1) {
            arg0.rowsPerImage = arg1 >>> 0;
        },
        __wbg_set_sample_count_a4d54cf5bcf23914: function(arg0, arg1) {
            arg0.sampleCount = arg1 >>> 0;
        },
        __wbg_set_sample_count_a620bb142ff4c18b: function(arg0, arg1) {
            arg0.sampleCount = arg1 >>> 0;
        },
        __wbg_set_sample_type_660a4d77497517e2: function(arg0, arg1) {
            arg0.sampleType = __wbindgen_enum_GpuTextureSampleType[arg1];
        },
        __wbg_set_sampler_35b5b2e68532815b: function(arg0, arg1) {
            arg0.sampler = arg1;
        },
        __wbg_set_shader_location_e0fdb186c91ac5df: function(arg0, arg1) {
            arg0.shaderLocation = arg1 >>> 0;
        },
        __wbg_set_size_f64_04b949f2af8176ba: function(arg0, arg1) {
            arg0.size = arg1;
        },
        __wbg_set_size_f64_2418f77508fb05d7: function(arg0, arg1) {
            arg0.size = arg1;
        },
        __wbg_set_size_gpu_extent_3d_dict_7180918365da46d5: function(arg0, arg1) {
            arg0.size = arg1;
        },
        __wbg_set_source_b59a95b00843da17: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_html_canvas_element_4f26d64b4546af95: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_html_image_element_03aa0983cb0c34d2: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_html_video_element_bf9ebfd8636f5c5e: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_image_data_0e1d7f66bd0ad53d: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_offscreen_canvas_83935447a290cc1a: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_source_video_frame_a3865463cefb847b: function(arg0, arg1) {
            arg0.source = arg1;
        },
        __wbg_set_src_factor_e72cbac8c7084adc: function(arg0, arg1) {
            arg0.srcFactor = __wbindgen_enum_GpuBlendFactor[arg1];
        },
        __wbg_set_stencil_back_4df76dba55137aa9: function(arg0, arg1) {
            arg0.stencilBack = arg1;
        },
        __wbg_set_stencil_clear_value_686c18ee265a672c: function(arg0, arg1) {
            arg0.stencilClearValue = arg1 >>> 0;
        },
        __wbg_set_stencil_front_ec8c0eedf46d4973: function(arg0, arg1) {
            arg0.stencilFront = arg1;
        },
        __wbg_set_stencil_load_op_1bce6d97f680eda7: function(arg0, arg1) {
            arg0.stencilLoadOp = __wbindgen_enum_GpuLoadOp[arg1];
        },
        __wbg_set_stencil_read_mask_1f242f58d95e02e1: function(arg0, arg1) {
            arg0.stencilReadMask = arg1 >>> 0;
        },
        __wbg_set_stencil_read_only_50c3a3b3cbdc83c1: function(arg0, arg1) {
            arg0.stencilReadOnly = arg1 !== 0;
        },
        __wbg_set_stencil_read_only_6df6597e753d1e68: function(arg0, arg1) {
            arg0.stencilReadOnly = arg1 !== 0;
        },
        __wbg_set_stencil_store_op_9703f525bc5e8e0c: function(arg0, arg1) {
            arg0.stencilStoreOp = __wbindgen_enum_GpuStoreOp[arg1];
        },
        __wbg_set_stencil_write_mask_463f4b6208354e15: function(arg0, arg1) {
            arg0.stencilWriteMask = arg1 >>> 0;
        },
        __wbg_set_step_mode_c10a50b921560088: function(arg0, arg1) {
            arg0.stepMode = __wbindgen_enum_GpuVertexStepMode[arg1];
        },
        __wbg_set_storage_texture_c2ed1f3eb327112e: function(arg0, arg1) {
            arg0.storageTexture = arg1;
        },
        __wbg_set_store_op_e3edba4d13e36cbf: function(arg0, arg1) {
            arg0.storeOp = __wbindgen_enum_GpuStoreOp[arg1];
        },
        __wbg_set_strip_index_format_a7cb0b950f8653f8: function(arg0, arg1) {
            arg0.stripIndexFormat = __wbindgen_enum_GpuIndexFormat[arg1];
        },
        __wbg_set_targets_b24b23a20f1c7f7f: function(arg0, arg1, arg2) {
            arg0.targets = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_texture_39ac35f54ef4c3ba: function(arg0, arg1) {
            arg0.texture = arg1;
        },
        __wbg_set_texture_8279b13f49532ba2: function(arg0, arg1) {
            arg0.texture = arg1;
        },
        __wbg_set_texture_c89ca659682f2fd6: function(arg0, arg1) {
            arg0.texture = arg1;
        },
        __wbg_set_timestamp_writes_90e77f617d9af260: function(arg0, arg1) {
            arg0.timestampWrites = arg1;
        },
        __wbg_set_timestamp_writes_9fd1c7b5cb0a6a5c: function(arg0, arg1) {
            arg0.timestampWrites = arg1;
        },
        __wbg_set_tone_mapping_92c0666fef742c68: function(arg0, arg1) {
            arg0.toneMapping = arg1;
        },
        __wbg_set_topology_ed2942658d3771ab: function(arg0, arg1) {
            arg0.topology = __wbindgen_enum_GpuPrimitiveTopology[arg1];
        },
        __wbg_set_type_4f916b69d83408df: function(arg0, arg1) {
            arg0.type = __wbindgen_enum_GpuQueryType[arg1];
        },
        __wbg_set_type_6cc967b44400577b: function(arg0, arg1) {
            arg0.type = __wbindgen_enum_GpuSamplerBindingType[arg1];
        },
        __wbg_set_type_dd6c71bc279b420e: function(arg0, arg1) {
            arg0.type = __wbindgen_enum_GpuBufferBindingType[arg1];
        },
        __wbg_set_unclipped_depth_f24953dc0eb8c84c: function(arg0, arg1) {
            arg0.unclippedDepth = arg1 !== 0;
        },
        __wbg_set_usage_1d663151adcb7f1a: function(arg0, arg1) {
            arg0.usage = arg1 >>> 0;
        },
        __wbg_set_usage_63cd5e88050b26e8: function(arg0, arg1) {
            arg0.usage = arg1 >>> 0;
        },
        __wbg_set_usage_6c4bd5f209a0579c: function(arg0, arg1) {
            arg0.usage = arg1 >>> 0;
        },
        __wbg_set_usage_a65753b69e218ec9: function(arg0, arg1) {
            arg0.usage = arg1 >>> 0;
        },
        __wbg_set_vertex_b8cfd3671e5edfbb: function(arg0, arg1) {
            arg0.vertex = arg1;
        },
        __wbg_set_view_dimension_ce6e77a9eb67aa53: function(arg0, arg1) {
            arg0.viewDimension = __wbindgen_enum_GpuTextureViewDimension[arg1];
        },
        __wbg_set_view_dimension_d5c87d8c6f1266b5: function(arg0, arg1) {
            arg0.viewDimension = __wbindgen_enum_GpuTextureViewDimension[arg1];
        },
        __wbg_set_view_formats_8b40d61be4d5be29: function(arg0, arg1, arg2) {
            arg0.viewFormats = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_view_formats_ea87e3d240842107: function(arg0, arg1, arg2) {
            arg0.viewFormats = getArrayJsValueViewFromWasm0(arg1, arg2);
        },
        __wbg_set_view_gpu_texture_view_bf636cc659953b65: function(arg0, arg1) {
            arg0.view = arg1;
        },
        __wbg_set_view_gpu_texture_view_d53664457085e78b: function(arg0, arg1) {
            arg0.view = arg1;
        },
        __wbg_set_visibility_f68d6576737b8b45: function(arg0, arg1) {
            arg0.visibility = arg1 >>> 0;
        },
        __wbg_set_width_5f89a551b5472887: function(arg0, arg1) {
            arg0.width = arg1 >>> 0;
        },
        __wbg_set_width_eb3001e1dcabb909: function(arg0, arg1) {
            arg0.width = arg1 >>> 0;
        },
        __wbg_set_width_fc76d04c0309b403: function(arg0, arg1) {
            arg0.width = arg1 >>> 0;
        },
        __wbg_set_write_mask_51378295d978a0f8: function(arg0, arg1) {
            arg0.writeMask = arg1 >>> 0;
        },
        __wbg_set_x_aa58610e8a2b3347: function(arg0, arg1) {
            arg0.x = arg1 >>> 0;
        },
        __wbg_set_x_c3ba1f5cf2cec3b7: function(arg0, arg1) {
            arg0.x = arg1 >>> 0;
        },
        __wbg_set_y_6a3e943d5ad07e0d: function(arg0, arg1) {
            arg0.y = arg1 >>> 0;
        },
        __wbg_set_y_d8105826fde6f243: function(arg0, arg1) {
            arg0.y = arg1 >>> 0;
        },
        __wbg_set_z_dc1a88e5f0e1508d: function(arg0, arg1) {
            arg0.z = arg1 >>> 0;
        },
        __wbg_stack_575c4e0918581b9c: function(arg0, arg1) {
            const ret = arg1.stack;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_static_accessor_GLOBAL_THIS_003ee833af9699fc: function() {
            const ret = typeof globalThis === 'undefined' ? undefined : globalThis;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_GLOBAL_e4293fb22cbe77da: function() {
            const ret = typeof global === 'undefined' ? undefined : global;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_SELF_53bb20457401453d: function() {
            const ret = typeof self === 'undefined' ? undefined : self;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_static_accessor_WINDOW_b5e0810bfecb7feb: function() {
            const ret = typeof window === 'undefined' ? undefined : window;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_stopImmediatePropagation_25ea563dea9c329f: function(arg0) {
            arg0.stopImmediatePropagation();
        },
        __wbg_subgroupMaxSize_b33b2d37e3f1f5f5: function(arg0) {
            const ret = arg0.subgroupMaxSize;
            return ret;
        },
        __wbg_subgroupMinSize_ff381626432f1cbc: function(arg0) {
            const ret = arg0.subgroupMinSize;
            return ret;
        },
        __wbg_submit_c4379e221512d3fa: function(arg0, arg1, arg2) {
            arg0.submit(getArrayJsValueViewFromWasm0(arg1, arg2));
        },
        __wbg_target_e5cd9c7aa87dd8df: function(arg0) {
            const ret = arg0.target;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_then_656f253a5dd7d8ea: function(arg0, arg1, arg2) {
            const ret = arg0.then(arg1, arg2);
            return ret;
        },
        __wbg_then_e3f7f2d365708be8: function(arg0, arg1) {
            const ret = arg0.then(arg1);
            return ret;
        },
        __wbg_type_5f9ceabba7ef7a1a: function(arg0, arg1) {
            const ret = arg1.type;
            const ptr1 = passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_unconfigure_7ca436ff70c0bcc3: function(arg0) {
            arg0.unconfigure();
        },
        __wbg_unmap_073211b910c6a369: function(arg0) {
            arg0.unmap();
        },
        __wbg_valueOf_2ad4a09774ac959e: function(arg0) {
            const ret = arg0.valueOf();
            return ret;
        },
        __wbg_width_000813f5f73b7341: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_babc5dc7654771b1: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_f84552448726a9a9: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_writeBuffer_dbc00ede89a23b5e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.writeBuffer(arg1, arg2, getArrayU8FromWasm0(arg3, arg4), arg5, arg6);
        }, arguments); },
        __wbg_writeTexture_ddcddb10ef4a4155: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.writeTexture(arg1, getArrayU8FromWasm0(arg2, arg3), arg4, arg5);
        }, arguments); },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [Externref], shim_idx: 149, ret: Result(Unit), inner_ret: Some(Result(Unit)) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_3424);
            return ret;
        },
        __wbindgen_generic_0000000000000002: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [NamedExternref("GPUDevice")], shim_idx: 87, ret: Result(Unit), inner_ret: Some(Result(Unit)) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_1915);
            return ret;
        },
        __wbindgen_generic_0000000000000003: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [NamedExternref("GPUUncapturedErrorEvent")], shim_idx: 89, ret: Unit, inner_ret: Some(Unit) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_1912);
            return ret;
        },
        __wbindgen_generic_0000000000000004: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [NamedExternref("any")], shim_idx: 87, ret: Result(Unit), inner_ret: Some(Result(Unit)) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_1915_481);
            return ret;
        },
        __wbindgen_generic_0000000000000005: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [NamedExternref("undefined")], shim_idx: 87, ret: Result(Unit), inner_ret: Some(Result(Unit)) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_1915_482);
            return ret;
        },
        __wbindgen_generic_0000000000000006: function(arg0) {
            // Cast intrinsic for `F64 -> Externref`.
            const ret = arg0;
            return ret;
        },
        __wbindgen_generic_0000000000000007: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(U8)) -> NamedExternref("Uint8Array")`.
            const ret = getArrayU8FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000008: function(arg0, arg1) {
            // Cast intrinsic for `Ref(String) -> Externref`.
            const ret = getStringFromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./bulwark_bg.js": import0,
    };
}

function __wasm_bindgen_func_elem_1912(arg0, arg1, arg2) {
    wasm.__wasm_bindgen_func_elem_1912(arg0, arg1, arg2);
}

function __wasm_bindgen_func_elem_3449(arg0, arg1, arg2, arg3) {
    wasm.__wasm_bindgen_func_elem_3449(arg0, arg1, arg2, arg3);
}

function __wasm_bindgen_func_elem_3424(arg0, arg1, arg2) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.__wasm_bindgen_func_elem_3424(retptr, arg0, arg1, arg2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        if (r1) {
            throw takeFromExternrefTable0(r0);
        }
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

function __wasm_bindgen_func_elem_1915(arg0, arg1, arg2) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.__wasm_bindgen_func_elem_1915(retptr, arg0, arg1, arg2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        if (r1) {
            throw takeFromExternrefTable0(r0);
        }
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

function __wasm_bindgen_func_elem_1915_481(arg0, arg1, arg2) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.__wasm_bindgen_func_elem_1915_481(retptr, arg0, arg1, arg2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        if (r1) {
            throw takeFromExternrefTable0(r0);
        }
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

function __wasm_bindgen_func_elem_1915_482(arg0, arg1, arg2) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.__wasm_bindgen_func_elem_1915_482(retptr, arg0, arg1, arg2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        if (r1) {
            throw takeFromExternrefTable0(r0);
        }
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}


const __wbindgen_enum_GpuAddressMode = ["clamp-to-edge", "repeat", "mirror-repeat"];


const __wbindgen_enum_GpuAutoLayoutMode = ["auto"];


const __wbindgen_enum_GpuBlendFactor = ["zero", "one", "src", "one-minus-src", "src-alpha", "one-minus-src-alpha", "dst", "one-minus-dst", "dst-alpha", "one-minus-dst-alpha", "src-alpha-saturated", "constant", "one-minus-constant", "src1", "one-minus-src1", "src1-alpha", "one-minus-src1-alpha"];


const __wbindgen_enum_GpuBlendOperation = ["add", "subtract", "reverse-subtract", "min", "max"];


const __wbindgen_enum_GpuBufferBindingType = ["uniform", "storage", "read-only-storage"];


const __wbindgen_enum_GpuCanvasAlphaMode = ["opaque", "premultiplied"];


const __wbindgen_enum_GpuCanvasToneMappingMode = ["standard", "extended"];


const __wbindgen_enum_GpuCompareFunction = ["never", "less", "equal", "less-equal", "greater", "not-equal", "greater-equal", "always"];


const __wbindgen_enum_GpuCullMode = ["none", "front", "back"];


const __wbindgen_enum_GpuFilterMode = ["nearest", "linear"];


const __wbindgen_enum_GpuFrontFace = ["ccw", "cw"];


const __wbindgen_enum_GpuIndexFormat = ["uint16", "uint32"];


const __wbindgen_enum_GpuLoadOp = ["load", "clear"];


const __wbindgen_enum_GpuMipmapFilterMode = ["nearest", "linear"];


const __wbindgen_enum_GpuPowerPreference = ["low-power", "high-performance"];


const __wbindgen_enum_GpuPrimitiveTopology = ["point-list", "line-list", "line-strip", "triangle-list", "triangle-strip"];


const __wbindgen_enum_GpuQueryType = ["occlusion", "timestamp"];


const __wbindgen_enum_GpuSamplerBindingType = ["filtering", "non-filtering", "comparison"];


const __wbindgen_enum_GpuStencilOperation = ["keep", "zero", "replace", "invert", "increment-clamp", "decrement-clamp", "increment-wrap", "decrement-wrap"];


const __wbindgen_enum_GpuStorageTextureAccess = ["write-only", "read-only", "read-write"];


const __wbindgen_enum_GpuStoreOp = ["store", "discard"];


const __wbindgen_enum_GpuTextureAspect = ["all", "stencil-only", "depth-only"];


const __wbindgen_enum_GpuTextureDimension = ["1d", "2d", "3d"];


const __wbindgen_enum_GpuTextureFormat = ["r8unorm", "r8snorm", "r8uint", "r8sint", "r16unorm", "r16snorm", "r16uint", "r16sint", "r16float", "rg8unorm", "rg8snorm", "rg8uint", "rg8sint", "r32uint", "r32sint", "r32float", "rg16unorm", "rg16snorm", "rg16uint", "rg16sint", "rg16float", "rgba8unorm", "rgba8unorm-srgb", "rgba8snorm", "rgba8uint", "rgba8sint", "bgra8unorm", "bgra8unorm-srgb", "rgb9e5ufloat", "rgb10a2uint", "rgb10a2unorm", "rg11b10ufloat", "rg32uint", "rg32sint", "rg32float", "rgba16unorm", "rgba16snorm", "rgba16uint", "rgba16sint", "rgba16float", "rgba32uint", "rgba32sint", "rgba32float", "stencil8", "depth16unorm", "depth24plus", "depth24plus-stencil8", "depth32float", "depth32float-stencil8", "bc1-rgba-unorm", "bc1-rgba-unorm-srgb", "bc2-rgba-unorm", "bc2-rgba-unorm-srgb", "bc3-rgba-unorm", "bc3-rgba-unorm-srgb", "bc4-r-unorm", "bc4-r-snorm", "bc5-rg-unorm", "bc5-rg-snorm", "bc6h-rgb-ufloat", "bc6h-rgb-float", "bc7-rgba-unorm", "bc7-rgba-unorm-srgb", "etc2-rgb8unorm", "etc2-rgb8unorm-srgb", "etc2-rgb8a1unorm", "etc2-rgb8a1unorm-srgb", "etc2-rgba8unorm", "etc2-rgba8unorm-srgb", "eac-r11unorm", "eac-r11snorm", "eac-rg11unorm", "eac-rg11snorm", "astc-4x4-unorm", "astc-4x4-unorm-srgb", "astc-5x4-unorm", "astc-5x4-unorm-srgb", "astc-5x5-unorm", "astc-5x5-unorm-srgb", "astc-6x5-unorm", "astc-6x5-unorm-srgb", "astc-6x6-unorm", "astc-6x6-unorm-srgb", "astc-8x5-unorm", "astc-8x5-unorm-srgb", "astc-8x6-unorm", "astc-8x6-unorm-srgb", "astc-8x8-unorm", "astc-8x8-unorm-srgb", "astc-10x5-unorm", "astc-10x5-unorm-srgb", "astc-10x6-unorm", "astc-10x6-unorm-srgb", "astc-10x8-unorm", "astc-10x8-unorm-srgb", "astc-10x10-unorm", "astc-10x10-unorm-srgb", "astc-12x10-unorm", "astc-12x10-unorm-srgb", "astc-12x12-unorm", "astc-12x12-unorm-srgb"];


const __wbindgen_enum_GpuTextureSampleType = ["float", "unfilterable-float", "depth", "sint", "uint"];


const __wbindgen_enum_GpuTextureViewDimension = ["1d", "2d", "2d-array", "cube", "cube-array", "3d"];


const __wbindgen_enum_GpuVertexFormat = ["uint8", "uint8x2", "uint8x4", "sint8", "sint8x2", "sint8x4", "unorm8", "unorm8x2", "unorm8x4", "snorm8", "snorm8x2", "snorm8x4", "uint16", "uint16x2", "uint16x4", "sint16", "sint16x2", "sint16x4", "unorm16", "unorm16x2", "unorm16x4", "snorm16", "snorm16x2", "snorm16x4", "float16", "float16x2", "float16x4", "float32", "float32x2", "float32x3", "float32x4", "uint32", "uint32x2", "uint32x3", "uint32x4", "sint32", "sint32x2", "sint32x3", "sint32x4", "unorm10-10-10-2", "unorm8x4-bgra"];


const __wbindgen_enum_GpuVertexStepMode = ["vertex", "instance"];
const ArmMemoryFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_armmemory_free(ptr, 1));
const EngineFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_engine_free(ptr, 1));
const FrameBudgetFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_framebudget_free(ptr, 1));
const FrontFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_front_free(ptr, 1));
const LegsFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_legs_free(ptr, 1));
const SightLinesFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_sightlines_free(ptr, 1));
const SkinBatchFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_skinbatch_free(ptr, 1));
const SkinPoseFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_skinpose_free(ptr, 1));
const SwarmKeptFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_swarmkept_free(ptr, 1));
const SwarmSimulationFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_swarmsimulation_free(ptr, 1));
const WindFieldFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_windfield_free(ptr, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__wbindgen_export5();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

function _assertClass(instance, klass) {
    if (!(instance instanceof klass)) {
        throw new Error(`expected instance of ${klass.name}`);
    }
}

const CLOSURE_DTORS = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(state => wasm.__wbindgen_export6(state.a, state.b));

function debugString(val) {
    switch (typeof val) {
        // primitive types
        case 'number':
        case 'boolean':
        case 'undefined':
        return `${val}`;
        case 'string':
        return JSON.stringify(val);
        case 'bigint':
        return `${val}n`;
        case 'symbol':
        return val.description !== undefined
            ? `Symbol(${val.description})`
            : 'Symbol';
        case 'function':
        return typeof val.name === 'string' && val.name !== ''
            ? `Function(${val.name})`
            : 'Function';
        case 'object': {
            if (val === null) {
                return 'null';
            }
            // objects
            if (Array.isArray(val)) {
                return '[' + Array.from(val, debugString).join(', ') + ']';
            }
            // errors
            if (val instanceof Error) {
                return `${val.name}: ${val.message}\n${val.stack}`;
            }

            const toStringOutput = toString.call(val);
            // Test for built-in
            const className = /\[object ([^\]]+)\]/.exec(toStringOutput)?.[1];

            // Failed to match the standard '[object ClassName]'
            if (className === undefined) {
                return toStringOutput;
            }
            if (className === 'Object') {
                // we're a user defined class or Object
                // JSON.stringify avoids problems with cycles, and is generally much
                // easier than looping through ownProperties of `val`.
                try {
                    return 'Object(' + JSON.stringify(val) + ')';
                } catch (_) {
                    return 'Object';
                }
            }
            // TODO we could test for more things here, like `Set`s and `Map`s.
            return className;
        }
        // Per MDN: 'This list of values is exhaustive.'
        // https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof#description
    }
}

function getArrayF32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayF64FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getFloat64ArrayMemory0().subarray(ptr / 8, ptr / 8 + len);
}

function getArrayJsValueViewFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    const mem = getDataViewMemory0();
    const result = [];
    for (let i = ptr; i < ptr + 4 * len; i += 4) {
        result.push(wasm.__wbindgen_externrefs.get(mem.getUint32(i, true)));
    }
    return result;
}

function getArrayU16FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint16ArrayMemory0().subarray(ptr / 2, ptr / 2 + len);
}

function getArrayU32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

let cachedDataViewMemory0 = null;
function getDataViewMemory0() {
    if (cachedDataViewMemory0 === null || cachedDataViewMemory0.buffer.detached === true || (cachedDataViewMemory0.buffer.detached === undefined && cachedDataViewMemory0.buffer !== wasm.memory.buffer)) {
        cachedDataViewMemory0 = new DataView(wasm.memory.buffer);
    }
    return cachedDataViewMemory0;
}

let cachedFloat32ArrayMemory0 = null;
function getFloat32ArrayMemory0() {
    if (cachedFloat32ArrayMemory0 === null || cachedFloat32ArrayMemory0.byteLength === 0) {
        cachedFloat32ArrayMemory0 = new Float32Array(wasm.memory.buffer);
    }
    return cachedFloat32ArrayMemory0;
}

let cachedFloat64ArrayMemory0 = null;
function getFloat64ArrayMemory0() {
    if (cachedFloat64ArrayMemory0 === null || cachedFloat64ArrayMemory0.byteLength === 0) {
        cachedFloat64ArrayMemory0 = new Float64Array(wasm.memory.buffer);
    }
    return cachedFloat64ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint16ArrayMemory0 = null;
function getUint16ArrayMemory0() {
    if (cachedUint16ArrayMemory0 === null || cachedUint16ArrayMemory0.byteLength === 0) {
        cachedUint16ArrayMemory0 = new Uint16Array(wasm.memory.buffer);
    }
    return cachedUint16ArrayMemory0;
}

let cachedUint32ArrayMemory0 = null;
function getUint32ArrayMemory0() {
    if (cachedUint32ArrayMemory0 === null || cachedUint32ArrayMemory0.byteLength === 0) {
        cachedUint32ArrayMemory0 = new Uint32Array(wasm.memory.buffer);
    }
    return cachedUint32ArrayMemory0;
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_export4(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function makeMutClosure(arg0, arg1, f) {
    const state = { a: arg0, b: arg1, cnt: 1 };
    const real = (...args) => {

        // First up with a closure we increment the internal reference
        // count. This ensures that the Rust closure environment won't
        // be deallocated while we're invoking it.
        state.cnt++;
        const a = state.a;
        state.a = 0;
        try {
            return f(a, state.b, ...args);
        } finally {
            state.a = a;
            real._wbg_cb_unref();
        }
    };
    real._wbg_cb_unref = () => {
        if (--state.cnt === 0) {
            wasm.__wbindgen_export6(state.a, state.b);
            state.a = 0;
            CLOSURE_DTORS.unregister(state);
        }
    };
    CLOSURE_DTORS.register(real, state, state);
    return real;
}

function passArray16ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 2, 2) >>> 0;
    getUint16ArrayMemory0().set(arg, ptr / 2);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getUint32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF32ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 4, 4) >>> 0;
    getFloat32ArrayMemory0().set(arg, ptr / 4);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passArrayF64ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 8, 8) >>> 0;
    getFloat64ArrayMemory0().set(arg, ptr / 8);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__wbindgen_export7(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedDataViewMemory0 = null;
    cachedFloat32ArrayMemory0 = null;
    cachedFloat64ArrayMemory0 = null;
    cachedUint16ArrayMemory0 = null;
    cachedUint32ArrayMemory0 = null;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('bulwark_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
