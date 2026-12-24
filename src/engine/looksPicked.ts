// Which way the engine's joined shaders pick a surface's look (Bulwark's `set_looks_by_switch`), by whose GPU it is:
// by an `if` each on Apple's, which draw a shader with a `switch` many times slower at 4 samples a pixel, by a
// `switch` on every other, as they were drawn until #1718 (docs/agents/tiled-gpu.md, "A look picked by whose GPU it
// is"). `?looks=ifs` or `?looks=switch` asks for one, so a device compares the two in one build.

/** What the browser says of its GPU (`GPUAdapterInfo`), each part left blank where it won't say. */
export interface GpuSaid {
  vendor?: string;
  architecture?: string;
}

const APPLES_DEVICES = /Macintosh|iPhone|iPad/;

/** Whether the GPU is Apple's: by its maker as the browser names it, or where it names none, by the device
 *  `userAgent` says it runs on (a Mac with another maker's GPU is told apart only where the maker is named). */
export function isApples(said: GpuSaid | undefined, userAgent: string): boolean {
  const vendor = said?.vendor?.toLowerCase() ?? '';
  return vendor ? vendor.includes('apple') : APPLES_DEVICES.test(userAgent);
}

/** Whether looks are picked by a `switch` on that GPU, or as the page's address (`search`) asks. */
export function looksBySwitch(said: GpuSaid | undefined, userAgent: string, search: string): boolean {
  const asked = new URLSearchParams(search).get('looks');
  if (asked === 'ifs') return false;
  if (asked === 'switch') return true;
  return !isApples(said, userAgent);
}
