// The fight's server build as it's deployed: the game's fight for Node (whole.config.ts) with each foe's body cut to
// its joints as it is compiled (bodies.ts), and the stumps measured, not sculpted (stumps.ts). The surface sculpted on
// a boss took a third of a second to make as it came, and every game in the room waited through it.
import { resolve } from 'node:path';
import { mergeConfig, type Plugin } from 'vite';
import { bodyAlone } from './bodies.ts';
import { measured, simulation } from './gameBodies.ts';
import whole from './whole.config.ts';

const HULLS = '/src/headless/swap/entities/models/hulls.ts';
const ARROWS = '/src/fx/stuckArrows.ts';
const SURFACES = 'BODIES_MET: boolean = true';
const MODELS = '/src/headless/swap/entities/models/index.ts';

function jointsAlone(): Plugin {
  const instead = (file: string) => `export * from ${JSON.stringify(resolve(import.meta.dirname, file))};`;
  return {
    name: 'joints-alone',
    enforce: 'pre',
    config: async () => ({ define: await measured() }),
    transform(code, id) {
      const source = id.replaceAll('\\', '/');
      if (source.endsWith(HULLS)) return instead('bodySizes.ts');
      if (source.endsWith(MODELS)) return instead('foeBodies.ts');
      if (source.endsWith(ARROWS)) {
        // (no surface to meet: a shot is judged by a foe's circle and height)
        if (!code.includes(SURFACES)) throw new Error(`${ARROWS} no longer says "${SURFACES}"`);
        return { code: code.replace(SURFACES, SURFACES.replace('true', 'false')), map: null };
      }
      const cut = bodyAlone(code, id);
      return cut === null || cut === undefined ? null : { code: cut, map: null };
    },
  };
}

export default mergeConfig(whole, {
  plugins: [simulation(), jointsAlone()],
  resolve: { alias: { './stumpPool': resolve(import.meta.dirname, 'stumps.ts') } },
});
