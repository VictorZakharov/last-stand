// A browser's own maths by its digits. JavaScript leaves the last digit of Math.sin and its like to the browser, so
// two of them play one fight a digit apart in the 16th place, and a fight told by thousands of frames parts from there:
// each function's answers over a fixed list of numbers are summed into a short print, so two PCs' runs that part can
// be told from two that should have been one.
// Pure, no imports: Node prints its own too (tools/lab/test/mathPrint.test.mjs).

/** the numbers each function is asked: how many, spread over some turns of a circle either way */
const ASKED = 20000;
const REACH = 40;

/** the functions the game's fight goes through that a browser may answer its own way */
const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  atan2: (value) => Math.atan2(value, value * value - 3),
  acos: (value) => Math.acos(value / REACH),
  exp: (value) => Math.exp(value / 4),
  log: (value) => Math.log(Math.abs(value) + 1e-3),
  pow: (value) => Math.pow(Math.abs(value) + 1e-3, 1.7),
  hypot: (value) => Math.hypot(value, value / 3 + 1),
  sqrt: (value) => Math.sqrt(Math.abs(value)),
};

/** FNV-1a over the bytes of `numbers`, as six digits. */
function printOf(numbers: Float64Array): string {
  let hash = 0x811c9dc5;
  for (const byte of new Uint8Array(numbers.buffer)) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return hash.toString(16).padStart(8, '0').slice(0, 6);
}

/** Each function's print here. */
export function mathPrints(functions = FUNCTIONS): Record<string, string> {
  const prints: Record<string, string> = {};
  for (const [name, answer] of Object.entries(functions)) {
    const answers = Float64Array.from({ length: ASKED }, (_, index) => answer((index / ASKED - 0.5) * 2 * REACH));
    prints[name] = printOf(answers);
  }
  return prints;
}

/** The browser's name and version, of what it calls itself. */
function browserName(agent: string): string {
  return agent.match(/Edg\/[\d.]+/)?.[0] ?? agent.match(/Chrome\/[\d.]+/)?.[0] ?? agent.slice(0, 40);
}

/** This browser's maths in a line: the same on two PCs whose fights should be the same to the last digit. */
export function mathLine(agent: string): string {
  const prints = Object.entries(mathPrints()).map(([name, print]) => `${name} ${print}`);
  return `the browser's own maths (${browserName(agent)}): ${prints.join(', ')}`;
}
