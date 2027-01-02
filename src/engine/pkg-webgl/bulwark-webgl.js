/* @ts-self-types="./bulwark-webgl.d.ts" */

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
     * What's outlined in `style` (0 to 3) stands before the page's pictures of shapes that `ui_cut_picture` names, from the next
     * frame on, with no line of its own round it: they are left out where it shows, the hero's arms through his eyes no further
     * than `within` m from them. A style past 3 (`u32::MAX`): nothing does.
     * @param {number} style
     * @param {number} within
     */
    before_pictures(style, within) {
        wasm.engine_before_pictures(this.__wbg_ptr, style, within);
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
     * Opt into sparse placement for this submission. Mark direct local and visibility writes by id.
     * @returns {number}
     */
    node_writes() {
        const ret = wasm.engine_node_writes(this.__wbg_ptr);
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
     * A contiguous span of a position-only mesh. First is in vertices, not floats.
     * @param {number} id
     * @param {number} first
     * @param {Float32Array | number[]} xyz
     * @returns {boolean}
     */
    set_mesh_span(id, first, xyz) {
        const val2 = +id;
        const val3 = +first;
        const ptr0 = passArrayF32ToWasm0(xyz, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.engine_set_mesh_span(this.__wbg_ptr, val2, val3, ptr0, len0);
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
     * Restrict temporal sampling to opaque materials marked with flag 4096.
     * @param {boolean} selective
     */
    set_temporal_selective(selective) {
        wasm.engine_set_temporal_selective(this.__wbg_ptr, selective);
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
     * A panel's picture of shapes left out where what stands before it shows (`before_pictures`), and its shade on it: two places
     * in the UI's pixels of the screen, each the line it lies round (x, y to x, y), then how far from it at both ends of the first and of the second (0
     * at both: none there), then how much further to where no shade falls. No numbers: nothing stands before it.
     * @param {number} id
     * @param {Float32Array | number[]} cut
     */
    ui_cut_picture(id, cut) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(cut, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.engine_ui_cut_picture(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Retained disc layer. Style is view width, radius, outside rim width and centre and rim RGBA.
     * @param {number} id
     * @param {Float32Array | number[]} xy
     * @param {Float32Array | number[]} style
     */
    ui_discs(id, xy, style) {
        const val3 = +id;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(xy, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.engine_ui_discs(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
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
     * A panel's picture is the picture of shapes `shapes`, its look's corners in that one's units (-1: of the atlas).
     * @param {number} id
     * @param {number} shapes
     */
    ui_show_shapes(id, shapes) {
        wasm.engine_ui_show_shapes(this.__wbg_ptr, id, shapes);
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
     * Opt into sparse placement for this submission. Mark direct local and visibility writes by id.
     * @returns {number}
     */
    node_writes() {
        const ret = wasm.front_node_writes(this.__wbg_ptr);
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
     * A panel's picture of shapes left out where what stands before it shows (`before_pictures`), and its shade on it: two places
     * in the UI's pixels of the screen, each the line it lies round (x, y to x, y), then how far from it at both ends of the first and of the second (0
     * at both: none there), then how much further to where no shade falls. No numbers: nothing stands before it.
     * @param {number} id
     * @param {Float32Array | number[]} cut
     */
    ui_cut_picture(id, cut) {
        const val2 = +id;
        const ptr0 = passArrayF32ToWasm0(cut, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.front_ui_cut_picture(this.__wbg_ptr, val2, ptr0, len0);
    }
    /**
     * Retained disc layer. Style is view width, radius, outside rim width and centre and rim RGBA.
     * @param {number} id
     * @param {Float32Array | number[]} xy
     * @param {Float32Array | number[]} style
     */
    ui_discs(id, xy, style) {
        const val3 = +id;
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passArrayF32ToWasm0(xy, wasm.__wbindgen_export);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArrayF32ToWasm0(style, wasm.__wbindgen_export);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 4, 4); }
            if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 4, 4); }
            throw e;
        }
        wasm.front_ui_discs(this.__wbg_ptr, val3, ptr0, len0, ptr1, len1);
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
     * A panel's picture is the picture of shapes `shapes`, its look's corners in that one's units (-1: of the atlas).
     * @param {number} id
     * @param {number} shapes
     */
    ui_show_shapes(id, shapes) {
        wasm.front_ui_show_shapes(this.__wbg_ptr, id, shapes);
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
     * A page with current world matrices need only send two hands. It
     * needn't transfer and reconstruct the full rig before and after IK.
     * @param {Float64Array | number[]} matrices
     */
    capture_hands(matrices) {
        const ptr0 = passArrayF64ToWasm0(matrices, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.legs_capture_hands(this.__wbg_ptr, ptr0, len0);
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
     * Chest world matrix followed by shoulder, elbow and hand turns on
     * each side. Only the two hands change. Return them in the first eight slots.
     * @param {Float64Array} turns
     * @param {number} weight
     * @returns {boolean}
     */
    restore_hands(turns, weight) {
        const val2 = +weight;
        var ptr0 = passArrayF64ToWasm0(turns, wasm.__wbindgen_export);
        var len0 = WASM_VECTOR_LEN;
        const ret = wasm.legs_restore_hands(this.__wbg_ptr, ptr0, len0, turns, val2);
        return ret !== 0;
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
 * A picture's words being made.
 */
export class ShapesMaking {
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        ShapesMakingFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_shapesmaking_free(ptr, 0);
    }
    /**
     * `calls` as shapes/told.rs reads them, the `colours` they name a line each, the `sizes` of the pictures they draw (a width and
     * a height each) and those pictures' `pixels`, one after another's. The picture is cut into squares `cell` across, each
     * reaching `margin` past its side: half the largest pixel it's ever drawn with. Throws for calls it can't draw.
     * @param {Float64Array | number[]} calls
     * @param {string} colours
     * @param {Uint32Array | number[]} sizes
     * @param {Uint8Array | number[]} pixels
     * @param {number} cell
     * @param {number} margin
     */
    constructor(calls, colours, sizes, pixels, cell, margin) {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            const val5 = +cell;
            const val6 = +margin;
            let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
            try {
                ptr0 = passArrayF64ToWasm0(calls, wasm.__wbindgen_export);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(colours, wasm.__wbindgen_export, wasm.__wbindgen_export2);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray32ToWasm0(sizes, wasm.__wbindgen_export);
                len2 = WASM_VECTOR_LEN;
                ptr3 = passArray8ToWasm0(pixels, wasm.__wbindgen_export);
                len3 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr3) { wasm.__wbindgen_export3(ptr3, len3 * 1, 1); }
                if (ptr2) { wasm.__wbindgen_export3(ptr2, len2 * 4, 4); }
                if (ptr1) { wasm.__wbindgen_export3(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_export3(ptr0, len0 * 8, 8); }
                throw e;
            }
            wasm.shapesmaking_new(retptr, ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3, val5, val6);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            if (r2) {
                throw takeFromExternrefTable0(r1);
            }
            this.__wbg_ptr = r0;
            ShapesMakingFinalization.register(this, this.__wbg_ptr, this);
            return this;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
    /**
     * Another part of it, about a millisecond's; whether there is more.
     * @returns {boolean}
     */
    step() {
        try {
            const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            wasm.shapesmaking_step(retptr, this.__wbg_ptr);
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
     * Its words, whatever is left of it made.
     * @returns {Uint32Array}
     */
    words() {
        try {
            let ptr, retptr;
            try {
                ptr = this.__destroy_into_raw();
                retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
            } catch (e) {
                if (ptr) wasm.__wbg_shapesmaking_free(ptr, 1);
                throw e;
            }
            wasm.shapesmaking_words(retptr, ptr);
            var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
            var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
            var r2 = getDataViewMemory0().getInt32(retptr + 4 * 2, true);
            var r3 = getDataViewMemory0().getInt32(retptr + 4 * 3, true);
            if (r3) {
                throw takeFromExternrefTable0(r2);
            }
            var v1 = getArrayU32FromWasm0(r0, r1).slice();
            wasm.__wbindgen_export3(r0, r1 * 4, 4);
            return v1;
        } finally {
            wasm.__wbindgen_add_to_stack_pointer(16);
        }
    }
}
if (Symbol.dispose) ShapesMaking.prototype[Symbol.dispose] = ShapesMaking.prototype.free;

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

/**
 * The bytes the pictures of shapes hold on the GPU.
 * @param {Engine} engine
 * @returns {number}
 */
export function shapes_bytes(engine) {
    _assertClass(engine, Engine);
    const ret = wasm.shapes_bytes(engine.__wbg_ptr);
    return ret;
}

/**
 * The parts of the atlas its labels leave (x, y, width, height each) from now on: told before a label is painted into one that was
 * free, as what stands still of a picture of shapes is kept there (gpu/shapes_kept.rs). Untold, none is.
 * @param {Engine} engine
 * @param {Uint32Array | number[]} free
 */
export function shapes_free(engine, free) {
    _assertClass(engine, Engine);
    const ptr0 = passArray32ToWasm0(free, wasm.__wbindgen_export);
    const len0 = WASM_VECTOR_LEN;
    wasm.shapes_free(engine.__wbg_ptr, ptr0, len0);
}

/**
 * Whether what stands still of a picture of shapes is kept as its pixels in the overlay's atlas, where no label is (it is): a
 * harness's, to hold one to the other.
 * @param {Engine} engine
 * @param {boolean} on
 */
export function shapes_keep(engine, on) {
    _assertClass(engine, Engine);
    wasm.shapes_keep(engine.__wbg_ptr, on);
}

/**
 * Of the tiles (64 pixels a side) last frame showed of a picture that stands still, how many were kept, how many there were (more,
 * where the atlas had no room for them), and how many were painted so far.
 * @param {Engine} engine
 * @returns {Float64Array}
 */
export function shapes_kept(engine) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        _assertClass(engine, Engine);
        wasm.shapes_kept(retptr, engine.__wbg_ptr);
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
 * The outlines of what's drawn on a canvas `width` across, from how much of each pixel is `covered`: each how many numbers it has,
 * then its points, from the first pixel's middle. For letters, which a worker has no face of.
 * @param {Uint8Array | number[]} covered
 * @param {number} width
 * @returns {Float64Array}
 */
export function shapes_outlines(covered, width) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        const val2 = +width;
        const ptr0 = passArray8ToWasm0(covered, wasm.__wbindgen_export);
        const len0 = WASM_VECTOR_LEN;
        wasm.shapes_outlines(retptr, ptr0, len0, val2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        var v3 = getArrayF64FromWasm0(r0, r1).slice();
        wasm.__wbindgen_export3(r0, r1 * 8, 8);
        return v3;
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

/**
 * The share of what's seen of a picture painted a frame while its size changes, the rest of it shown a little stretched, and at its
 * own size within a few frames of coming to rest: for a slow GPU (0, as it is at first: drawn from its shapes each frame).
 * @param {Engine} engine
 * @param {number} share
 */
export function shapes_paced(engine, share) {
    _assertClass(engine, Engine);
    wasm.shapes_paced(engine.__wbg_ptr, share);
}

/**
 * The picture of shapes `id` (the page's own number, from 0) is `words` from now on; none: let go, its memory with it. False for
 * words of another build's form.
 * @param {Engine} engine
 * @param {number} id
 * @param {Uint32Array | number[]} words
 * @returns {boolean}
 */
export function shapes_put(engine, id, words) {
    _assertClass(engine, Engine);
    const val2 = +id;
    const ptr0 = passArray32ToWasm0(words, wasm.__wbindgen_export);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.shapes_put(engine.__wbg_ptr, val2, ptr0, len0);
    return ret !== 0;
}

/**
 * The pipelines of pictures of shapes made ahead of the first one drawn or painted.
 * @param {Engine} engine
 */
export function shapes_ready(engine) {
    _assertClass(engine, Engine);
    wasm.shapes_ready(engine.__wbg_ptr);
}

/**
 * A map `across` by `down` pixels of the part `x`, `y`, `width`, `height` of the picture of shapes `shapes`, sRGB, its foot at v 0
 * if `flip`; 0 where there's no such picture. Let go as any map is (`drop_texture`).
 * @param {Engine} engine
 * @param {number} shapes
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {number} across
 * @param {number} down
 * @param {boolean} flip
 * @returns {number}
 */
export function shapes_texture(engine, shapes, x, y, width, height, across, down, flip) {
    _assertClass(engine, Engine);
    const ret = wasm.shapes_texture(engine.__wbg_ptr, shapes, x, y, width, height, across, down, flip);
    return ret >>> 0;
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
        __wbg_activeTexture_45b425a49df733ce: function(arg0, arg1) {
            arg0.activeTexture(arg1 >>> 0);
        },
        __wbg_activeTexture_89cef8c297ad0698: function(arg0, arg1) {
            arg0.activeTexture(arg1 >>> 0);
        },
        __wbg_attachShader_3ed301cc92db59f6: function(arg0, arg1, arg2) {
            arg0.attachShader(arg1, arg2);
        },
        __wbg_attachShader_817dcec9e79fd18f: function(arg0, arg1, arg2) {
            arg0.attachShader(arg1, arg2);
        },
        __wbg_beginQuery_f800947e639433e8: function(arg0, arg1, arg2) {
            arg0.beginQuery(arg1 >>> 0, arg2);
        },
        __wbg_bindAttribLocation_40c41e6185822b52: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.bindAttribLocation(arg1, arg2 >>> 0, getStringFromWasm0(arg3, arg4));
        },
        __wbg_bindAttribLocation_b51bf2d65ded8f70: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.bindAttribLocation(arg1, arg2 >>> 0, getStringFromWasm0(arg3, arg4));
        },
        __wbg_bindBufferRange_da5accbcd5d223ad: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.bindBufferRange(arg1 >>> 0, arg2 >>> 0, arg3, arg4, arg5);
        },
        __wbg_bindBuffer_b3bb001fdbee089a: function(arg0, arg1, arg2) {
            arg0.bindBuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindBuffer_cbc9075f76fffa51: function(arg0, arg1, arg2) {
            arg0.bindBuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindFramebuffer_79534f24b57b7b95: function(arg0, arg1, arg2) {
            arg0.bindFramebuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindFramebuffer_b245cd93a150dd96: function(arg0, arg1, arg2) {
            arg0.bindFramebuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindRenderbuffer_3458a69a6dc55057: function(arg0, arg1, arg2) {
            arg0.bindRenderbuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindRenderbuffer_612f27d9b3b97b9f: function(arg0, arg1, arg2) {
            arg0.bindRenderbuffer(arg1 >>> 0, arg2);
        },
        __wbg_bindSampler_0fb033a6ffd5d7b3: function(arg0, arg1, arg2) {
            arg0.bindSampler(arg1 >>> 0, arg2);
        },
        __wbg_bindTexture_6f822943b2790466: function(arg0, arg1, arg2) {
            arg0.bindTexture(arg1 >>> 0, arg2);
        },
        __wbg_bindTexture_a23350e1b573ddfd: function(arg0, arg1, arg2) {
            arg0.bindTexture(arg1 >>> 0, arg2);
        },
        __wbg_bindVertexArrayOES_5161c1f5b1fea3f9: function(arg0, arg1) {
            arg0.bindVertexArrayOES(arg1);
        },
        __wbg_bindVertexArray_cc64c48bf67ab8d4: function(arg0, arg1) {
            arg0.bindVertexArray(arg1);
        },
        __wbg_blendColor_8631cab46394c93b: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.blendColor(arg1, arg2, arg3, arg4);
        },
        __wbg_blendColor_957c8ddad53063a2: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.blendColor(arg1, arg2, arg3, arg4);
        },
        __wbg_blendEquationSeparate_0dceb23863585a87: function(arg0, arg1, arg2) {
            arg0.blendEquationSeparate(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_blendEquationSeparate_156fe040a9aebfd6: function(arg0, arg1, arg2) {
            arg0.blendEquationSeparate(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_blendEquation_847eb360af3b2786: function(arg0, arg1) {
            arg0.blendEquation(arg1 >>> 0);
        },
        __wbg_blendEquation_cd72c0ac181cd88d: function(arg0, arg1) {
            arg0.blendEquation(arg1 >>> 0);
        },
        __wbg_blendFuncSeparate_6db2212299fd7f1e: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.blendFuncSeparate(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_blendFuncSeparate_eb9098d760f4a25c: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.blendFuncSeparate(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_blendFunc_378a3be8ab6cb7d0: function(arg0, arg1, arg2) {
            arg0.blendFunc(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_blendFunc_68b4cfb9bd98a13f: function(arg0, arg1, arg2) {
            arg0.blendFunc(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_blitFramebuffer_d17b7bddf5e86dbc: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10) {
            arg0.blitFramebuffer(arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0);
        },
        __wbg_bufferData_2fb8740d60478bf0: function(arg0, arg1, arg2, arg3) {
            arg0.bufferData(arg1 >>> 0, arg2, arg3 >>> 0);
        },
        __wbg_bufferData_41b591a9f2d502ad: function(arg0, arg1, arg2, arg3) {
            arg0.bufferData(arg1 >>> 0, arg2, arg3 >>> 0);
        },
        __wbg_bufferData_9305dba3ba9cba4e: function(arg0, arg1, arg2, arg3) {
            arg0.bufferData(arg1 >>> 0, arg2, arg3 >>> 0);
        },
        __wbg_bufferData_9eb9c4c5053ac480: function(arg0, arg1, arg2, arg3) {
            arg0.bufferData(arg1 >>> 0, arg2, arg3 >>> 0);
        },
        __wbg_bufferSubData_8acfdcd4b9f7edeb: function(arg0, arg1, arg2, arg3) {
            arg0.bufferSubData(arg1 >>> 0, arg2, arg3);
        },
        __wbg_bufferSubData_9bec93d67e98757e: function(arg0, arg1, arg2, arg3) {
            arg0.bufferSubData(arg1 >>> 0, arg2, arg3);
        },
        __wbg_call_40b008ba32f73991: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.call(arg1);
            return ret;
        }, arguments); },
        __wbg_call_a410eb4b59ed5965: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.call(arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_clearBufferfv_474b28c18db287a8: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.clearBufferfv(arg1 >>> 0, arg2, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_clearBufferiv_a89cfdf7da6f2819: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.clearBufferiv(arg1 >>> 0, arg2, getArrayI32FromWasm0(arg3, arg4));
        },
        __wbg_clearBufferuiv_e723936f302725de: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.clearBufferuiv(arg1 >>> 0, arg2, getArrayU32FromWasm0(arg3, arg4));
        },
        __wbg_clearDepth_3417be30229e823a: function(arg0, arg1) {
            arg0.clearDepth(arg1);
        },
        __wbg_clearDepth_3dc1f52f96f29526: function(arg0, arg1) {
            arg0.clearDepth(arg1);
        },
        __wbg_clearStencil_29f687031586f5e6: function(arg0, arg1) {
            arg0.clearStencil(arg1);
        },
        __wbg_clearStencil_59a8a925116b24ec: function(arg0, arg1) {
            arg0.clearStencil(arg1);
        },
        __wbg_clear_3ffa1ed794f92a04: function(arg0, arg1) {
            arg0.clear(arg1 >>> 0);
        },
        __wbg_clear_ccb3d618da90fea3: function(arg0, arg1) {
            arg0.clear(arg1 >>> 0);
        },
        __wbg_clientWaitSync_fee803cb72073198: function(arg0, arg1, arg2, arg3) {
            const ret = arg0.clientWaitSync(arg1, arg2 >>> 0, arg3 >>> 0);
            return ret;
        },
        __wbg_colorMask_24c1b6c3ec53f8c8: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.colorMask(arg1 !== 0, arg2 !== 0, arg3 !== 0, arg4 !== 0);
        },
        __wbg_colorMask_cfc2d619716d01ed: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.colorMask(arg1 !== 0, arg2 !== 0, arg3 !== 0, arg4 !== 0);
        },
        __wbg_compileShader_11eb6754e9b15970: function(arg0, arg1) {
            arg0.compileShader(arg1);
        },
        __wbg_compileShader_54c3771819e6caba: function(arg0, arg1) {
            arg0.compileShader(arg1);
        },
        __wbg_compressedTexSubImage2D_8706ea3fb9e0180c: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8) {
            arg0.compressedTexSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8);
        },
        __wbg_compressedTexSubImage2D_b6a8807f715c2782: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.compressedTexSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8, arg9);
        },
        __wbg_compressedTexSubImage2D_d66b16b23793038b: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8) {
            arg0.compressedTexSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8);
        },
        __wbg_compressedTexSubImage3D_74b7bfbc9a7fc90f: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.compressedTexSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10, arg11);
        },
        __wbg_compressedTexSubImage3D_e1d361485803b713: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10) {
            arg0.compressedTexSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10);
        },
        __wbg_copyBufferSubData_b10635982222cbc4: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.copyBufferSubData(arg1 >>> 0, arg2 >>> 0, arg3, arg4, arg5);
        },
        __wbg_copyTexSubImage2D_0cc80bc35bca1d8e: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8) {
            arg0.copyTexSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8);
        },
        __wbg_copyTexSubImage2D_be50078e0f0575f1: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8) {
            arg0.copyTexSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8);
        },
        __wbg_copyTexSubImage3D_e35f615c7c8244ba: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.copyTexSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9);
        },
        __wbg_createBuffer_2c27ad5f899d418d: function(arg0) {
            const ret = arg0.createBuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createBuffer_ca6ca40e9fb13678: function(arg0) {
            const ret = arg0.createBuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createElement_de4a31ed2fb252be: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.createElement(getStringFromWasm0(arg1, arg2));
            return ret;
        }, arguments); },
        __wbg_createFramebuffer_cdf686778c61014d: function(arg0) {
            const ret = arg0.createFramebuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createFramebuffer_f52399034cb1a200: function(arg0) {
            const ret = arg0.createFramebuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createProgram_de0881c688a8e43b: function(arg0) {
            const ret = arg0.createProgram();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createProgram_ea784724f6f0074f: function(arg0) {
            const ret = arg0.createProgram();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createQuery_8f0481bdf42276b8: function(arg0) {
            const ret = arg0.createQuery();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createRenderbuffer_19c2eec619a37a15: function(arg0) {
            const ret = arg0.createRenderbuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createRenderbuffer_e45c14c918a72668: function(arg0) {
            const ret = arg0.createRenderbuffer();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createSampler_5bc030b64ed02c52: function(arg0) {
            const ret = arg0.createSampler();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createShader_9754a1e4ef374e84: function(arg0, arg1) {
            const ret = arg0.createShader(arg1 >>> 0);
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createShader_d2d90020273cef2b: function(arg0, arg1) {
            const ret = arg0.createShader(arg1 >>> 0);
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createTexture_3287f26407473071: function(arg0) {
            const ret = arg0.createTexture();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createTexture_eec9a1994aabeca7: function(arg0) {
            const ret = arg0.createTexture();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createVertexArrayOES_3eaf087ef22da1cb: function(arg0) {
            const ret = arg0.createVertexArrayOES();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_createVertexArray_1293d2ffa8346be2: function(arg0) {
            const ret = arg0.createVertexArray();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_cullFace_208151a46885a1fa: function(arg0, arg1) {
            arg0.cullFace(arg1 >>> 0);
        },
        __wbg_cullFace_9eaca57652d7ed37: function(arg0, arg1) {
            arg0.cullFace(arg1 >>> 0);
        },
        __wbg_data_bf4b5c8a5fc46441: function(arg0, arg1) {
            const ret = arg1.data;
            const ptr1 = passArray8ToWasm0(ret, wasm.__wbindgen_export);
            const len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_deleteBuffer_673584ba5a55669d: function(arg0, arg1) {
            arg0.deleteBuffer(arg1);
        },
        __wbg_deleteBuffer_ffa760fd3b0b5ef1: function(arg0, arg1) {
            arg0.deleteBuffer(arg1);
        },
        __wbg_deleteFramebuffer_0ec884f89db72a3e: function(arg0, arg1) {
            arg0.deleteFramebuffer(arg1);
        },
        __wbg_deleteFramebuffer_ffdb1bee4c92ae4c: function(arg0, arg1) {
            arg0.deleteFramebuffer(arg1);
        },
        __wbg_deleteProgram_8c38fff0f4a88dea: function(arg0, arg1) {
            arg0.deleteProgram(arg1);
        },
        __wbg_deleteProgram_c07d952a1b0c1cb6: function(arg0, arg1) {
            arg0.deleteProgram(arg1);
        },
        __wbg_deleteQuery_dfd665f6d8652e22: function(arg0, arg1) {
            arg0.deleteQuery(arg1);
        },
        __wbg_deleteRenderbuffer_3a6e1676ab926e0f: function(arg0, arg1) {
            arg0.deleteRenderbuffer(arg1);
        },
        __wbg_deleteRenderbuffer_895ff607251243a9: function(arg0, arg1) {
            arg0.deleteRenderbuffer(arg1);
        },
        __wbg_deleteSampler_2b73428131e403e1: function(arg0, arg1) {
            arg0.deleteSampler(arg1);
        },
        __wbg_deleteShader_320530dd636bc187: function(arg0, arg1) {
            arg0.deleteShader(arg1);
        },
        __wbg_deleteShader_ac74568b64a1c3c7: function(arg0, arg1) {
            arg0.deleteShader(arg1);
        },
        __wbg_deleteSync_eede535e5826f144: function(arg0, arg1) {
            arg0.deleteSync(arg1);
        },
        __wbg_deleteTexture_1653a9994a44215e: function(arg0, arg1) {
            arg0.deleteTexture(arg1);
        },
        __wbg_deleteTexture_89bd1d49ae4fb309: function(arg0, arg1) {
            arg0.deleteTexture(arg1);
        },
        __wbg_deleteVertexArrayOES_2214ecdf65be031d: function(arg0, arg1) {
            arg0.deleteVertexArrayOES(arg1);
        },
        __wbg_deleteVertexArray_2589b74b67ba20c8: function(arg0, arg1) {
            arg0.deleteVertexArray(arg1);
        },
        __wbg_depthFunc_04abd9f6ff980ba9: function(arg0, arg1) {
            arg0.depthFunc(arg1 >>> 0);
        },
        __wbg_depthFunc_584bfa0174e7628a: function(arg0, arg1) {
            arg0.depthFunc(arg1 >>> 0);
        },
        __wbg_depthMask_276856a569045897: function(arg0, arg1) {
            arg0.depthMask(arg1 !== 0);
        },
        __wbg_depthMask_2ba7e83178c3cec3: function(arg0, arg1) {
            arg0.depthMask(arg1 !== 0);
        },
        __wbg_depthRange_8b4b69a7c91ff92b: function(arg0, arg1, arg2) {
            arg0.depthRange(arg1, arg2);
        },
        __wbg_depthRange_942825e3232596de: function(arg0, arg1, arg2) {
            arg0.depthRange(arg1, arg2);
        },
        __wbg_disableVertexAttribArray_011898581287ef1e: function(arg0, arg1) {
            arg0.disableVertexAttribArray(arg1 >>> 0);
        },
        __wbg_disableVertexAttribArray_5c66375eba552ee7: function(arg0, arg1) {
            arg0.disableVertexAttribArray(arg1 >>> 0);
        },
        __wbg_disable_2ead6c11cefd0322: function(arg0, arg1) {
            arg0.disable(arg1 >>> 0);
        },
        __wbg_disable_8a9e81e6d64d046b: function(arg0, arg1) {
            arg0.disable(arg1 >>> 0);
        },
        __wbg_displayHeight_fb2700c23cca6739: function(arg0) {
            const ret = arg0.displayHeight;
            return ret;
        },
        __wbg_displayWidth_9e9d6031a3036613: function(arg0) {
            const ret = arg0.displayWidth;
            return ret;
        },
        __wbg_document_3b5c3071b43e97ee: function(arg0) {
            const ret = arg0.document;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_drawArraysInstancedANGLE_635e10224985b842: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.drawArraysInstancedANGLE(arg1 >>> 0, arg2, arg3, arg4);
        },
        __wbg_drawArraysInstanced_762b36f2147c7a85: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.drawArraysInstanced(arg1 >>> 0, arg2, arg3, arg4);
        },
        __wbg_drawArrays_a9c18db2e94f4a82: function(arg0, arg1, arg2, arg3) {
            arg0.drawArrays(arg1 >>> 0, arg2, arg3);
        },
        __wbg_drawArrays_fe5a51410bfabb5b: function(arg0, arg1, arg2, arg3) {
            arg0.drawArrays(arg1 >>> 0, arg2, arg3);
        },
        __wbg_drawBuffersWEBGL_49c672d0ddcdfe71: function(arg0, arg1) {
            arg0.drawBuffersWEBGL(arg1);
        },
        __wbg_drawBuffers_e296659ce384e721: function(arg0, arg1) {
            arg0.drawBuffers(arg1);
        },
        __wbg_drawElementsInstancedANGLE_470ce8b489eeafa5: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.drawElementsInstancedANGLE(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5);
        },
        __wbg_drawElementsInstanced_3240c0c168d6af87: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.drawElementsInstanced(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5);
        },
        __wbg_drawImage_3f55b4d823e8d88e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.drawImage(arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9);
        }, arguments); },
        __wbg_drawImage_648b3a7f7560dd1c: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.drawImage(arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9);
        }, arguments); },
        __wbg_drawImage_f6dcb1e2c24e0cd2: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.drawImage(arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9);
        }, arguments); },
        __wbg_drawImage_fe04922b8f002aa8: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.drawImage(arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9);
        }, arguments); },
        __wbg_enableVertexAttribArray_d485706ade6bebf8: function(arg0, arg1) {
            arg0.enableVertexAttribArray(arg1 >>> 0);
        },
        __wbg_enableVertexAttribArray_eeecc6185af24227: function(arg0, arg1) {
            arg0.enableVertexAttribArray(arg1 >>> 0);
        },
        __wbg_enable_c3c00565c89d3175: function(arg0, arg1) {
            arg0.enable(arg1 >>> 0);
        },
        __wbg_enable_e955d456ef6b93f7: function(arg0, arg1) {
            arg0.enable(arg1 >>> 0);
        },
        __wbg_endQuery_f052a8f0f3589d3b: function(arg0, arg1) {
            arg0.endQuery(arg1 >>> 0);
        },
        __wbg_engine_new: function(arg0) {
            const ret = Engine.__wrap(arg0);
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
        __wbg_fenceSync_53f6f24f4bb43d24: function(arg0, arg1, arg2) {
            const ret = arg0.fenceSync(arg1 >>> 0, arg2 >>> 0);
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_finish_783de9bff3b56540: function(arg0) {
            arg0.finish();
        },
        __wbg_finish_abf9726b03095270: function(arg0) {
            arg0.finish();
        },
        __wbg_flush_4911c503a18d091d: function(arg0) {
            arg0.flush();
        },
        __wbg_flush_a9981e0bd1a44897: function(arg0) {
            arg0.flush();
        },
        __wbg_framebufferRenderbuffer_1c89563506a7d0ac: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.framebufferRenderbuffer(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4);
        },
        __wbg_framebufferRenderbuffer_ffaba93222aea77c: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.framebufferRenderbuffer(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4);
        },
        __wbg_framebufferTexture2D_2c69ac0ce67faf7d: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.framebufferTexture2D(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4, arg5);
        },
        __wbg_framebufferTexture2D_b6250a0c37eb48c2: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.framebufferTexture2D(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4, arg5);
        },
        __wbg_framebufferTextureLayer_2f6e24e2dbf9b214: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.framebufferTextureLayer(arg1 >>> 0, arg2 >>> 0, arg3, arg4, arg5);
        },
        __wbg_framebufferTextureMultiviewOVR_63308e847d8b8f6c: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.framebufferTextureMultiviewOVR(arg1 >>> 0, arg2 >>> 0, arg3, arg4, arg5, arg6);
        },
        __wbg_frontFace_124bb11a73cc0dd1: function(arg0, arg1) {
            arg0.frontFace(arg1 >>> 0);
        },
        __wbg_frontFace_8bbd77ca3b8f90a6: function(arg0, arg1) {
            arg0.frontFace(arg1 >>> 0);
        },
        __wbg_getBufferSubData_4a9f8244f0e59e63: function(arg0, arg1, arg2, arg3) {
            arg0.getBufferSubData(arg1 >>> 0, arg2, arg3);
        },
        __wbg_getContext_1938edb9a972f63d: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getContext_9d32151c28a36ed6: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2), arg3);
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getContext_d93f904b714852ae: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getContext_f2ea37484e3f8ff4: function() { return handleError(function (arg0, arg1, arg2, arg3) {
            const ret = arg0.getContext(getStringFromWasm0(arg1, arg2), arg3);
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getExtension_30c10f49f67eb05d: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getExtension(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_getImageData_284584d5017b9f60: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4) {
            const ret = arg0.getImageData(arg1, arg2, arg3, arg4);
            return ret;
        }, arguments); },
        __wbg_getImageData_45c2151e5321bb89: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4) {
            const ret = arg0.getImageData(arg1, arg2, arg3, arg4);
            return ret;
        }, arguments); },
        __wbg_getIndexedParameter_5d1c39ef8e171053: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.getIndexedParameter(arg1 >>> 0, arg2 >>> 0);
            return ret;
        }, arguments); },
        __wbg_getParameter_4c67158a3cef7a34: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.getParameter(arg1 >>> 0);
            return ret;
        }, arguments); },
        __wbg_getParameter_7fbe79a0114e119f: function() { return handleError(function (arg0, arg1) {
            const ret = arg0.getParameter(arg1 >>> 0);
            return ret;
        }, arguments); },
        __wbg_getProgramInfoLog_01799fd7b07b7f3c: function(arg0, arg1, arg2) {
            const ret = arg1.getProgramInfoLog(arg2);
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_getProgramInfoLog_92d61551e1ab39ea: function(arg0, arg1, arg2) {
            const ret = arg1.getProgramInfoLog(arg2);
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_getProgramParameter_1e7562e7d66170c3: function(arg0, arg1, arg2) {
            const ret = arg0.getProgramParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getProgramParameter_3edd526f9e5f6c10: function(arg0, arg1, arg2) {
            const ret = arg0.getProgramParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getQueryParameter_0beb5dc153d8ca4f: function(arg0, arg1, arg2) {
            const ret = arg0.getQueryParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getShaderInfoLog_3cfe5b3e097d0f2d: function(arg0, arg1, arg2) {
            const ret = arg1.getShaderInfoLog(arg2);
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_getShaderInfoLog_8758e8aea7960121: function(arg0, arg1, arg2) {
            const ret = arg1.getShaderInfoLog(arg2);
            var ptr1 = isLikeNone(ret) ? 0 : passStringToWasm0(ret, wasm.__wbindgen_export, wasm.__wbindgen_export2);
            var len1 = WASM_VECTOR_LEN;
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 1, len1, true);
            getDataViewMemory0().setInt32((arg0 >>> 0) + 4 * 0, ptr1, true);
        },
        __wbg_getShaderParameter_a346f74d5ba41c4b: function(arg0, arg1, arg2) {
            const ret = arg0.getShaderParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getShaderParameter_fc64069fbc010d19: function(arg0, arg1, arg2) {
            const ret = arg0.getShaderParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getSupportedExtensions_f48b337512e8f8ce: function(arg0) {
            const ret = arg0.getSupportedExtensions();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_getSupportedProfiles_b5cc35261935c0c9: function(arg0) {
            const ret = arg0.getSupportedProfiles();
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_getSyncParameter_8b7b36e9efd95806: function(arg0, arg1, arg2) {
            const ret = arg0.getSyncParameter(arg1, arg2 >>> 0);
            return ret;
        },
        __wbg_getUniformBlockIndex_0742ae35f926850a: function(arg0, arg1, arg2, arg3) {
            const ret = arg0.getUniformBlockIndex(arg1, getStringFromWasm0(arg2, arg3));
            return ret;
        },
        __wbg_getUniformLocation_6352e0669c8f5393: function(arg0, arg1, arg2, arg3) {
            const ret = arg0.getUniformLocation(arg1, getStringFromWasm0(arg2, arg3));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_getUniformLocation_e0d11c86376cdd26: function(arg0, arg1, arg2, arg3) {
            const ret = arg0.getUniformLocation(arg1, getStringFromWasm0(arg2, arg3));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_get_2080c49015e35254: function() { return handleError(function (arg0, arg1) {
            const ret = Reflect.get(arg0, arg1);
            return ret;
        }, arguments); },
        __wbg_get_unchecked_e6325ad374eff861: function(arg0, arg1) {
            const ret = arg0[arg1 >>> 0];
            return ret;
        },
        __wbg_height_1934e7a5ea0b477e: function(arg0) {
            const ret = arg0.height;
            return ret;
        },
        __wbg_height_63914f938cb8dcb6: function(arg0) {
            const ret = arg0.height;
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
        __wbg_includes_40dae55ee37516e5: function(arg0, arg1, arg2) {
            const ret = arg0.includes(arg1, arg2);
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
        __wbg_instanceof_Performance_2b9444a94b6a603f: function(arg0) {
            let result;
            try {
                result = arg0 instanceof Performance;
            } catch (_) {
                result = false;
            }
            const ret = result;
            return ret;
        },
        __wbg_instanceof_WebGl2RenderingContext_de6feb460369d6c6: function(arg0) {
            let result;
            try {
                result = arg0 instanceof WebGL2RenderingContext;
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
        __wbg_invalidateFramebuffer_33206c632642a1bd: function() { return handleError(function (arg0, arg1, arg2) {
            arg0.invalidateFramebuffer(arg1 >>> 0, arg2);
        }, arguments); },
        __wbg_isContextLost_dc5d602e27060cc9: function(arg0) {
            const ret = arg0.isContextLost();
            return ret;
        },
        __wbg_is_2248ff2b575d60c7: function(arg0, arg1) {
            const ret = Object.is(arg0, arg1);
            return ret;
        },
        __wbg_length_b03a0fabb109b1e9: function(arg0) {
            const ret = arg0.length;
            return ret;
        },
        __wbg_linkProgram_99848b73f1ebab5f: function(arg0, arg1) {
            arg0.linkProgram(arg1);
        },
        __wbg_linkProgram_dee7cda98bacb12f: function(arg0, arg1) {
            arg0.linkProgram(arg1);
        },
        __wbg_matchMedia_b53687d22ec43649: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.matchMedia(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_matches_a47c420646498c64: function(arg0) {
            const ret = arg0.matches;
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
        __wbg_new_37eb45aaf5eeb820: function() {
            const ret = new Array();
            return ret;
        },
        __wbg_new_bb74001155cb8ca8: function() {
            const ret = new Error();
            return ret;
        },
        __wbg_new_cd4348290afae586: function() {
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
                        return __wasm_bindgen_func_elem_7542(a, state0.b, arg0, arg1);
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
        __wbg_now_043d245551b22f9c: function(arg0) {
            const ret = arg0.now();
            return ret;
        },
        __wbg_of_027eb15371aac932: function(arg0) {
            const ret = Array.of(arg0);
            return ret;
        },
        __wbg_performance_50e6a3f8dc80bbca: function(arg0) {
            const ret = arg0.performance;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_pixelStorei_43dc7945a0d4d49c: function(arg0, arg1, arg2) {
            arg0.pixelStorei(arg1 >>> 0, arg2);
        },
        __wbg_pixelStorei_6dd56b4da047c480: function(arg0, arg1, arg2) {
            arg0.pixelStorei(arg1 >>> 0, arg2);
        },
        __wbg_pointerLockElement_2a03445f48e55859: function(arg0) {
            const ret = arg0.pointerLockElement;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_polygonOffset_41bc1f487e5f53fe: function(arg0, arg1, arg2) {
            arg0.polygonOffset(arg1, arg2);
        },
        __wbg_polygonOffset_acf166e60739dbfa: function(arg0, arg1, arg2) {
            arg0.polygonOffset(arg1, arg2);
        },
        __wbg_preventDefault_cfb06b02e7406899: function(arg0) {
            arg0.preventDefault();
        },
        __wbg_push_c9f4893fc209f768: function(arg0, arg1) {
            const ret = arg0.push(arg1);
            return ret;
        },
        __wbg_queryCounterEXT_d43bae4582de7efd: function(arg0, arg1, arg2) {
            arg0.queryCounterEXT(arg1, arg2 >>> 0);
        },
        __wbg_querySelector_72201b7c62dc196b: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = arg0.querySelector(getStringFromWasm0(arg1, arg2));
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        }, arguments); },
        __wbg_queueMicrotask_1e8503a8a690f0a3: function(arg0) {
            const ret = arg0.queueMicrotask;
            return ret;
        },
        __wbg_queueMicrotask_4a1a4d8dd332373b: function(arg0) {
            queueMicrotask(arg0);
        },
        __wbg_readBuffer_49d4b278b9838d40: function(arg0, arg1) {
            arg0.readBuffer(arg1 >>> 0);
        },
        __wbg_readPixels_22316d250d820aff: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7) {
            arg0.readPixels(arg1, arg2, arg3, arg4, arg5 >>> 0, arg6 >>> 0, arg7);
        }, arguments); },
        __wbg_readPixels_56a96c4d106afcbc: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7) {
            arg0.readPixels(arg1, arg2, arg3, arg4, arg5 >>> 0, arg6 >>> 0, arg7);
        }, arguments); },
        __wbg_readPixels_7c7b54a733248182: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7) {
            arg0.readPixels(arg1, arg2, arg3, arg4, arg5 >>> 0, arg6 >>> 0, arg7);
        }, arguments); },
        __wbg_renderbufferStorageMultisample_d5b01825cc08514b: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.renderbufferStorageMultisample(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5);
        },
        __wbg_renderbufferStorage_0d080ee86520d3bd: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.renderbufferStorage(arg1 >>> 0, arg2 >>> 0, arg3, arg4);
        },
        __wbg_renderbufferStorage_ebe429f577dae949: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.renderbufferStorage(arg1 >>> 0, arg2 >>> 0, arg3, arg4);
        },
        __wbg_resolve_dbf78ab4942478b0: function(arg0) {
            const ret = Promise.resolve(arg0);
            return ret;
        },
        __wbg_samplerParameterf_1fb6c6796e22f10f: function(arg0, arg1, arg2, arg3) {
            arg0.samplerParameterf(arg1, arg2 >>> 0, arg3);
        },
        __wbg_samplerParameteri_defcb3b230e696e7: function(arg0, arg1, arg2, arg3) {
            arg0.samplerParameteri(arg1, arg2 >>> 0, arg3);
        },
        __wbg_scissor_17956d9d23dfe025: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.scissor(arg1, arg2, arg3, arg4);
        },
        __wbg_scissor_bb7201f050f220ac: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.scissor(arg1, arg2, arg3, arg4);
        },
        __wbg_set_2793479888329cb6: function() { return handleError(function (arg0, arg1, arg2) {
            const ret = Reflect.set(arg0, arg1, arg2);
            return ret;
        }, arguments); },
        __wbg_set_height_ae0610d318c3428c: function(arg0, arg1) {
            arg0.height = arg1 >>> 0;
        },
        __wbg_set_height_ae24c2f7d580ae0a: function(arg0, arg1) {
            arg0.height = arg1 >>> 0;
        },
        __wbg_set_width_5f89a551b5472887: function(arg0, arg1) {
            arg0.width = arg1 >>> 0;
        },
        __wbg_set_width_eb3001e1dcabb909: function(arg0, arg1) {
            arg0.width = arg1 >>> 0;
        },
        __wbg_shaderSource_519d0f56b613b2f9: function(arg0, arg1, arg2, arg3) {
            arg0.shaderSource(arg1, getStringFromWasm0(arg2, arg3));
        },
        __wbg_shaderSource_c4c06a3cbc2e7bf3: function(arg0, arg1, arg2, arg3) {
            arg0.shaderSource(arg1, getStringFromWasm0(arg2, arg3));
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
        __wbg_stencilFuncSeparate_bd578fbb298ad0e6: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.stencilFuncSeparate(arg1 >>> 0, arg2 >>> 0, arg3, arg4 >>> 0);
        },
        __wbg_stencilFuncSeparate_c4e19ab2f6a233b9: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.stencilFuncSeparate(arg1 >>> 0, arg2 >>> 0, arg3, arg4 >>> 0);
        },
        __wbg_stencilMaskSeparate_41c3f5591b508051: function(arg0, arg1, arg2) {
            arg0.stencilMaskSeparate(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_stencilMaskSeparate_b009d9ab29dc5926: function(arg0, arg1, arg2) {
            arg0.stencilMaskSeparate(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_stencilMask_1fe24adb96500c11: function(arg0, arg1) {
            arg0.stencilMask(arg1 >>> 0);
        },
        __wbg_stencilMask_6d5dbf91337de94e: function(arg0, arg1) {
            arg0.stencilMask(arg1 >>> 0);
        },
        __wbg_stencilOpSeparate_9a2068a0767d6507: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.stencilOpSeparate(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_stencilOpSeparate_f4319497016868f8: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.stencilOpSeparate(arg1 >>> 0, arg2 >>> 0, arg3 >>> 0, arg4 >>> 0);
        },
        __wbg_stopImmediatePropagation_25ea563dea9c329f: function(arg0) {
            arg0.stopImmediatePropagation();
        },
        __wbg_target_e5cd9c7aa87dd8df: function(arg0) {
            const ret = arg0.target;
            return isLikeNone(ret) ? 0 : addToExternrefTable0(ret);
        },
        __wbg_texImage2D_20b5002326193fe6: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texImage2D_5048d2cd8540da16: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texImage2D_84bdef619a1ea935: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texImage3D_5b7fe3781e1db22a: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10) {
            arg0.texImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8 >>> 0, arg9 >>> 0, arg10);
        }, arguments); },
        __wbg_texImage3D_abf2fdb0f8c4c1b6: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10) {
            arg0.texImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8 >>> 0, arg9 >>> 0, arg10);
        }, arguments); },
        __wbg_texParameteri_0afc5d515132fed2: function(arg0, arg1, arg2, arg3) {
            arg0.texParameteri(arg1 >>> 0, arg2 >>> 0, arg3);
        },
        __wbg_texParameteri_e24e4fdc17153838: function(arg0, arg1, arg2, arg3) {
            arg0.texParameteri(arg1 >>> 0, arg2 >>> 0, arg3);
        },
        __wbg_texStorage2D_e0ebb5940fa1fc5e: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.texStorage2D(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5);
        },
        __wbg_texStorage3D_a82e5be79cb278dc: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.texStorage3D(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5, arg6);
        },
        __wbg_texSubImage2D_0fed1a7412bc7a63: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_1434c994889108aa: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_4343af4633b8b8f8: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_4aef07460a86c81e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_9c7e2d1250b1f95f: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_a26a8700e734449a: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_a271f112c3b60b18: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage2D_baff05c8a8de2e17: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9) {
            arg0.texSubImage2D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7 >>> 0, arg8 >>> 0, arg9);
        }, arguments); },
        __wbg_texSubImage3D_00e908f23d33228d: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_286489de7bf7239a: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_32223c3dd7dcdd78: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_5e8b27dc040faf8d: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_b1b631c3011a209e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_e8f20815b70bc7cb: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
        __wbg_texSubImage3D_ed8982daddcccd1e: function() { return handleError(function (arg0, arg1, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9, arg10, arg11) {
            arg0.texSubImage3D(arg1 >>> 0, arg2, arg3, arg4, arg5, arg6, arg7, arg8, arg9 >>> 0, arg10 >>> 0, arg11);
        }, arguments); },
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
        __wbg_uniform1f_0b36dc15cb2b4991: function(arg0, arg1, arg2) {
            arg0.uniform1f(arg1, arg2);
        },
        __wbg_uniform1f_fe417acc7c7a1dc5: function(arg0, arg1, arg2) {
            arg0.uniform1f(arg1, arg2);
        },
        __wbg_uniform1i_385ebc488d4d763f: function(arg0, arg1, arg2) {
            arg0.uniform1i(arg1, arg2);
        },
        __wbg_uniform1i_778a02a48ecdceed: function(arg0, arg1, arg2) {
            arg0.uniform1i(arg1, arg2);
        },
        __wbg_uniform1ui_79071fccd0396b88: function(arg0, arg1, arg2) {
            arg0.uniform1ui(arg1, arg2 >>> 0);
        },
        __wbg_uniform2fv_486658e6bcddfbaf: function(arg0, arg1, arg2, arg3) {
            arg0.uniform2fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform2fv_71fe605c72879b61: function(arg0, arg1, arg2, arg3) {
            arg0.uniform2fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform2iv_80c1acefe7258756: function(arg0, arg1, arg2, arg3) {
            arg0.uniform2iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform2iv_d6efe574c69f5aed: function(arg0, arg1, arg2, arg3) {
            arg0.uniform2iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform2uiv_f9619772d6706c37: function(arg0, arg1, arg2, arg3) {
            arg0.uniform2uiv(arg1, getArrayU32FromWasm0(arg2, arg3));
        },
        __wbg_uniform3fv_431207a9407b7d29: function(arg0, arg1, arg2, arg3) {
            arg0.uniform3fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform3fv_58fa948c65cb5f6c: function(arg0, arg1, arg2, arg3) {
            arg0.uniform3fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform3iv_11889262cf74698c: function(arg0, arg1, arg2, arg3) {
            arg0.uniform3iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform3iv_e9d02a45a4149457: function(arg0, arg1, arg2, arg3) {
            arg0.uniform3iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform3uiv_b71a1165273e4af4: function(arg0, arg1, arg2, arg3) {
            arg0.uniform3uiv(arg1, getArrayU32FromWasm0(arg2, arg3));
        },
        __wbg_uniform4f_14a3638afe93aa8f: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.uniform4f(arg1, arg2, arg3, arg4, arg5);
        },
        __wbg_uniform4f_5c31fb6dab645ad8: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.uniform4f(arg1, arg2, arg3, arg4, arg5);
        },
        __wbg_uniform4fv_a1415c11925ac651: function(arg0, arg1, arg2, arg3) {
            arg0.uniform4fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform4fv_d3afea28181f5342: function(arg0, arg1, arg2, arg3) {
            arg0.uniform4fv(arg1, getArrayF32FromWasm0(arg2, arg3));
        },
        __wbg_uniform4iv_c9e8520342091b0a: function(arg0, arg1, arg2, arg3) {
            arg0.uniform4iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform4iv_fa18eabf499f4df7: function(arg0, arg1, arg2, arg3) {
            arg0.uniform4iv(arg1, getArrayI32FromWasm0(arg2, arg3));
        },
        __wbg_uniform4uiv_7a5b848aa1084b38: function(arg0, arg1, arg2, arg3) {
            arg0.uniform4uiv(arg1, getArrayU32FromWasm0(arg2, arg3));
        },
        __wbg_uniformBlockBinding_61c5a97721e0f36b: function(arg0, arg1, arg2, arg3) {
            arg0.uniformBlockBinding(arg1, arg2 >>> 0, arg3 >>> 0);
        },
        __wbg_uniformMatrix2fv_0a42d3c91d7cb169: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix2fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix2fv_8b3774cc1f2dd2af: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix2fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix2x3fv_f9e50997fac55ae7: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix2x3fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix2x4fv_080d208b4f9c72be: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix2x4fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix3fv_15b2b1f5505b8506: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix3fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix3fv_df1958f8b617c8d6: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix3fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix3x2fv_6730abc8ef13d7d3: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix3x2fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix3x4fv_3eb72e0d85856655: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix3x4fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix4fv_cd0ba72d1d780759: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix4fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix4fv_edd2b51dbb1caffd: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix4fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix4x2fv_b0c23910facd8e86: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix4x2fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_uniformMatrix4x3fv_b6f9b241f392f245: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.uniformMatrix4x3fv(arg1, arg2 !== 0, getArrayF32FromWasm0(arg3, arg4));
        },
        __wbg_useProgram_d9c24a7d8632c4c1: function(arg0, arg1) {
            arg0.useProgram(arg1);
        },
        __wbg_useProgram_f6341ea2eeea1e5a: function(arg0, arg1) {
            arg0.useProgram(arg1);
        },
        __wbg_vertexAttribDivisorANGLE_5bec9a774ccd1cf8: function(arg0, arg1, arg2) {
            arg0.vertexAttribDivisorANGLE(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_vertexAttribDivisor_5b64fc697c0496e1: function(arg0, arg1, arg2) {
            arg0.vertexAttribDivisor(arg1 >>> 0, arg2 >>> 0);
        },
        __wbg_vertexAttribIPointer_a6240b64263fb63b: function(arg0, arg1, arg2, arg3, arg4, arg5) {
            arg0.vertexAttribIPointer(arg1 >>> 0, arg2, arg3 >>> 0, arg4, arg5);
        },
        __wbg_vertexAttribPointer_39b706eb26c50057: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.vertexAttribPointer(arg1 >>> 0, arg2, arg3 >>> 0, arg4 !== 0, arg5, arg6);
        },
        __wbg_vertexAttribPointer_9e0e4517b8d274bd: function(arg0, arg1, arg2, arg3, arg4, arg5, arg6) {
            arg0.vertexAttribPointer(arg1 >>> 0, arg2, arg3 >>> 0, arg4 !== 0, arg5, arg6);
        },
        __wbg_videoHeight_0d108b7f03cde4ef: function(arg0) {
            const ret = arg0.videoHeight;
            return ret;
        },
        __wbg_videoWidth_34b4e257cb35c6ca: function(arg0) {
            const ret = arg0.videoWidth;
            return ret;
        },
        __wbg_viewport_aaac6dd8cff1831a: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.viewport(arg1, arg2, arg3, arg4);
        },
        __wbg_viewport_cdae9e8b2f33343d: function(arg0, arg1, arg2, arg3, arg4) {
            arg0.viewport(arg1, arg2, arg3, arg4);
        },
        __wbg_width_000813f5f73b7341: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_5f6c6b065ab41588: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_babc5dc7654771b1: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_e84eb9f231f9e62a: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbg_width_f84552448726a9a9: function(arg0) {
            const ret = arg0.width;
            return ret;
        },
        __wbindgen_generic_0000000000000001: function(arg0, arg1) {
            // Cast intrinsic for `Closure(Closure { owned: true, function: Function { arguments: [Externref], shim_idx: 2024, ret: Result(Unit), inner_ret: Some(Result(Unit)) }, mutable: true }) -> Externref`.
            const ret = makeMutClosure(arg0, arg1, __wasm_bindgen_func_elem_7519);
            return ret;
        },
        __wbindgen_generic_0000000000000002: function(arg0) {
            // Cast intrinsic for `F64 -> Externref`.
            const ret = arg0;
            return ret;
        },
        __wbindgen_generic_0000000000000003: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(F32)) -> NamedExternref("Float32Array")`.
            const ret = getArrayF32FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000004: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(I16)) -> NamedExternref("Int16Array")`.
            const ret = getArrayI16FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000005: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(I32)) -> NamedExternref("Int32Array")`.
            const ret = getArrayI32FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000006: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(I8)) -> NamedExternref("Int8Array")`.
            const ret = getArrayI8FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000007: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(U16)) -> NamedExternref("Uint16Array")`.
            const ret = getArrayU16FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000008: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(U32)) -> NamedExternref("Uint32Array")`.
            const ret = getArrayU32FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_0000000000000009: function(arg0, arg1) {
            // Cast intrinsic for `Ref(Slice(U8)) -> NamedExternref("Uint8Array")`.
            const ret = getArrayU8FromWasm0(arg0, arg1);
            return ret;
        },
        __wbindgen_generic_000000000000000a: function(arg0, arg1) {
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
        "./bulwark-webgl_bg.js": import0,
    };
}

function __wasm_bindgen_func_elem_7542(arg0, arg1, arg2, arg3) {
    wasm.__wasm_bindgen_func_elem_7542(arg0, arg1, arg2, arg3);
}

function __wasm_bindgen_func_elem_7519(arg0, arg1, arg2) {
    try {
        const retptr = wasm.__wbindgen_add_to_stack_pointer(-16) >>> 0;
        wasm.__wasm_bindgen_func_elem_7519(retptr, arg0, arg1, arg2);
        var r0 = getDataViewMemory0().getInt32(retptr + 4 * 0, true);
        var r1 = getDataViewMemory0().getInt32(retptr + 4 * 1, true);
        if (r1) {
            throw takeFromExternrefTable0(r0);
        }
    } finally {
        wasm.__wbindgen_add_to_stack_pointer(16);
    }
}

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
const ShapesMakingFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_shapesmaking_free(ptr, 1));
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

function getArrayI16FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getInt16ArrayMemory0().subarray(ptr / 2, ptr / 2 + len);
}

function getArrayI32FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getInt32ArrayMemory0().subarray(ptr / 4, ptr / 4 + len);
}

function getArrayI8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getInt8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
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

let cachedInt16ArrayMemory0 = null;
function getInt16ArrayMemory0() {
    if (cachedInt16ArrayMemory0 === null || cachedInt16ArrayMemory0.byteLength === 0) {
        cachedInt16ArrayMemory0 = new Int16Array(wasm.memory.buffer);
    }
    return cachedInt16ArrayMemory0;
}

let cachedInt32ArrayMemory0 = null;
function getInt32ArrayMemory0() {
    if (cachedInt32ArrayMemory0 === null || cachedInt32ArrayMemory0.byteLength === 0) {
        cachedInt32ArrayMemory0 = new Int32Array(wasm.memory.buffer);
    }
    return cachedInt32ArrayMemory0;
}

let cachedInt8ArrayMemory0 = null;
function getInt8ArrayMemory0() {
    if (cachedInt8ArrayMemory0 === null || cachedInt8ArrayMemory0.byteLength === 0) {
        cachedInt8ArrayMemory0 = new Int8Array(wasm.memory.buffer);
    }
    return cachedInt8ArrayMemory0;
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
    cachedInt16ArrayMemory0 = null;
    cachedInt32ArrayMemory0 = null;
    cachedInt8ArrayMemory0 = null;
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
        module_or_path = new URL('bulwark-webgl_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
