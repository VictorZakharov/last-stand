// `npm run lips -- <command>`: when each sound of the villagers' recordings is said, for their mouths (README.md). Its
// TypeScript is run by Node itself, below normal priority as every harness runs. Needs ffmpeg on the path.
import { lowerProcess } from '../lab/node/priority.mjs';
import { main } from './cli.ts';

lowerProcess();
await main(process.argv.slice(2));
