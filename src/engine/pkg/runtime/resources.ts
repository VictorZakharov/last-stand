// One allocator on the producer. The device installs directly at the supplied id.
// Releases are ordered with respect to every frame. Reuse an id in constant time.
import type { Engine } from '../bulwark';
import type { Enqueue } from './operations';

class Slots {
  private readonly sizes: number[] = [0];
  private readonly free: number[] = [];

  take(size = 1): number {
    const id = this.free.pop() ?? this.sizes.length;
    this.sizes[id] = size;
    return id;
  }
  size(id: number): number { return Math.max(0, this.sizes[id] ?? 0); }
  drop(id: number): void {
    if (!id || this.sizes[id] === undefined || this.sizes[id] < 0) return;
    this.sizes[id] = -1;
    this.free.push(id);
  }
}

export function resources(send: Enqueue) {
  const meshes = new Slots(), materials = new Slots(), textures = new Slots();
  const joinable = new Set<number>();
  let shaders = 0, volumes = 0, sets = 0;
  return {
    add_mesh(...a: Parameters<Engine['add_mesh']>) {
      const id = meshes.take(a[0].length);
      send('add_mesh', a, id);
      return id;
    },
    add_packed_mesh(packet: Uint8Array | number[]) {
      // Check the fixed header before reserving an id. A rejected operation cannot leave a hole
      // or force an asynchronous device error. Paired Wasm tests cover this format on both backends.
      const bytes = packet instanceof Uint8Array ? packet : Uint8Array.from(packet);
      if (bytes.byteLength < 36) return 0;
      const header = new DataView(bytes.buffer, bytes.byteOffset, 36);
      const count = header.getUint32(16, true), indices = header.getUint32(20, true);
      const skin = header.getUint32(24, true), colors = header.getUint32(28, true), width = header.getUint32(32, true);
      if (!count || !indices || skin > 1 || colors > 1 || (width !== 2 && width !== 4) ||
          bytes.byteLength !== 36 + count * (24 + (colors + skin) * 16) + Math.ceil(indices * width / 4) * 4) return 0;
      const id = meshes.take(count * 3);
      send('add_packed_mesh', [bytes], id);
      return id;
    },
    add_mesh_sharing(base: number, indices: Uint32Array | number[]) {
      if (!meshes.size(base) || !indices.length) return 0;
      const id = meshes.take(meshes.size(base));
      send('add_mesh_sharing', [base, indices], id);
      return id;
    },
    set_mesh_indices(...a: Parameters<Engine['set_mesh_indices']>) {
      if (!meshes.size(a[0]) || !a[1].length) return false;
      send('set_mesh_indices', a, true);
      return true;
    },
    set_mesh_vertices(...a: Parameters<Engine['set_mesh_vertices']>) {
      if (!meshes.size(a[0]) || meshes.size(a[0]) !== a[1].length) return false;
      send('set_mesh_vertices', a, true);
      return true;
    },
    drop_mesh(id: number) { meshes.drop(id); send('drop_mesh', [id]); },
    add_texture(...a: Parameters<Engine['add_texture']>) {
      if (!a[0] || !a[1] || a[0] * a[1] * 4 !== a[2].length) return 0;
      const id = textures.take();
      send('add_texture', a, id);
      return id;
    },
    // A DOM source cannot cross the worker boundary. Request the bridge's RGBA fallback.
    add_texture_from() { return 0; },
    drop_texture(id: number) { textures.drop(id); send('drop_texture', [id]); },
    add_material(...a: Parameters<Engine['add_material']>) {
      const id = materials.take();
      send('add_material', a, id);
      return id;
    },
    add_custom_material(...a: Parameters<Engine['add_custom_material']>) {
      if (!a[0] || a[0] > shaders) return 0;
      const id = materials.take();
      send('add_custom_material', a, id);
      return id;
    },
    drop_material(id: number) { materials.drop(id); send('drop_material', [id]); },
    set_instances(...a: Parameters<Engine['set_instances']>) {
      const id = a[0] && a[0] <= sets ? a[0] : ++sets;
      send('set_instances', a, id);
      return id;
    },
    add_volume(...a: Parameters<Engine['add_volume']>) {
      if (!a[3].length || a[0] * a[1] * a[2] !== a[3].length) return 0;
      send('add_volume', a, ++volumes);
      return volumes;
    },
    add_shader(hooks: string) {
      if (!hooks.includes('fn place_hook')) joinable.add(shaders + 1);
      send('add_shader', [hooks], ++shaders);
      return shaders;
    },
    join_shaders(ids: Uint32Array | number[]) {
      const parts = Array.from(ids).filter(id => joinable.has(id));
      if (new Set(parts).size < 2) return 0;
      for (const id of parts) joinable.delete(id);
      send('join_shaders', [ids], ++shaders);
      return shaders;
    },
    overlay_paint(canvas: HTMLCanvasElement | OffscreenCanvas, sx: number, sy: number,
      w: number, h: number, x: number, y: number) {
      if (!w || !h) return true;
      const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
      if (!ctx) return false;
      const rgba = ctx.getImageData(sx, sy, w, h).data;
      send('paint_pixels', [new Uint8Array(rgba.buffer), w, h, x, y], true);
      return true;
    },
  };
}
