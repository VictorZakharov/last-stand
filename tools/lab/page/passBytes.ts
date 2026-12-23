// What a frame's render passes move between memory and a tiled GPU's tiles, worked out from what each pass loads,
// stores and resolves (`node/gpuPassTargets.mjs` notes them): pure, unit tested (test/passBytes.test.mjs).

/** What a pass draws into, as the page's script noted it. */
export interface PassTarget {
  label: string;
  width: number;
  height: number;
  format: string;
  samples: number;
  load?: 'load' | 'clear';
  store?: 'store' | 'discard';
  resolve?: PassTarget | null;
}

/** A render pass noted: its name, its colours and its depth. */
export interface PassNoted {
  label: string;
  colours: PassTarget[];
  depth: PassTarget | null;
}

/** What a pass moves (bytes): read from memory as it begins, written to it as it ends. */
export interface PassMoves {
  loaded: number;
  stored: number;
}

/** bytes a pixel of the formats a pass draws into; any other is counted as 4 */
const PIXEL_BYTES: Record<string, number> = {
  r8unorm: 1,
  rg8unorm: 2,
  r16float: 2,
  depth16unorm: 2,
  rgba16float: 8,
  rg32float: 8,
  rgba32float: 16,
};

/** A target's bytes, all its samples. */
export function targetBytes(target: PassTarget): number {
  return target.width * target.height * target.samples * (PIXEL_BYTES[target.format] ?? 4);
}

/** What one pass loads and stores: a target loaded, one stored, and what a target of several samples resolves into. */
export function passMoves(pass: PassNoted): PassMoves {
  const targets = pass.depth ? [...pass.colours, pass.depth] : pass.colours;
  let loaded = 0;
  let stored = 0;
  for (const target of targets) {
    if (target.load === 'load') loaded += targetBytes(target);
    if (target.store === 'store') stored += targetBytes(target);
    if (target.resolve) stored += targetBytes(target.resolve);
  }
  return { loaded, stored };
}

/** Bytes as MB, to a tenth. */
const inMb = (bytes: number): string => (bytes / 1e6).toFixed(1);

/** A pass's targets in words: `5120x2636 bgra8unorm load store`. */
function targetsSaid(pass: PassNoted): string {
  const said = (target: PassTarget): string => {
    const samples = target.samples > 1 ? ` x${target.samples}` : '';
    const resolved = target.resolve ? ', resolved' : '';
    return `${target.width}x${target.height} ${target.format}${samples} (${target.load}, ${target.store}${resolved})`;
  };
  return [...pass.colours, ...(pass.depth ? [pass.depth] : [])].map(said).join(' + ');
}

/** The passes of a frame as lines, those that move the most first, and what they move in all. */
export function movesLines(passes: PassNoted[]): string[] {
  const moved = passes.map((pass) => ({ pass, moves: passMoves(pass) }));
  const all = moved.reduce((sum, { moves }) => ({
    loaded: sum.loaded + moves.loaded,
    stored: sum.stored + moves.stored,
  }), { loaded: 0, stored: 0 });
  const total = (moves: PassMoves): number => moves.loaded + moves.stored;
  const rows = [...moved].sort((a, b) => total(b.moves) - total(a.moves)).map(({ pass, moves }) =>
    `  ${pass.label || 'a pass'}: ${inMb(moves.loaded)} MB loaded, ${inMb(moves.stored)} stored: ${targetsSaid(pass)}`);
  return [
    `what the frame's ${passes.length} render passes move between memory and a tiled GPU's tiles: `
      + `${inMb(total(all))} MB (${inMb(all.loaded)} loaded, ${inMb(all.stored)} stored)`,
    ...rows,
  ];
}
