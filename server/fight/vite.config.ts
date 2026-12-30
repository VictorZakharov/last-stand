// The deployed Node worker uses measured combat bodies and stump sizes.
// The whole worker keeps the original geometry for the lab comparison.
import { resolve } from 'node:path';
import { mergeConfig, type Plugin } from 'vite';
import { bodyAlone } from './bodies.ts';
import { simulation } from './gameBodies.ts';
import whole from './whole.config.ts';

const HULLS = '/src/headless/swap/entities/models/hulls.ts';
const ARROWS = '/src/fx/stuckArrows.ts';
const SURFACES = 'BODIES_MET: boolean = true';
const MODELS = '/src/headless/swap/entities/models/index.ts';

function combatBodies(): Plugin {
  const instead = (file: string) => `export * from ${JSON.stringify(resolve(import.meta.dirname, file))};`;
  return {
    name: 'combat-bodies',
    enforce: 'pre',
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
  plugins: [simulation(), combatBodies()],
  resolve: { alias: { './stumpPool': resolve(import.meta.dirname, 'stumps.ts') } },
});
