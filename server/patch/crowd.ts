// No engine or WASM memory is installed in a fight worker. Use the same script poses, enemy updates and
// separation as the native fallback. Keep rigPool's first model build (including its seeded draws).
import type * as Bank from '../../src/entities/models/swarmBank';
import type * as Core from '../../src/entities/swarmCoreBridge';
import type * as Crowd from '../../src/engine/crowd';
import type * as Pose from '../../src/entities/models/pose/crowd';
import type * as Wasm from '../../src/entities/swarmWasm';

const off = () => false;
const skip = () => undefined;

export const joinCrowd: typeof Pose.joinCrowd = () => null;
export const syncCrowdFor: typeof Crowd.syncCrowdFor = skip;
export const syncCrowdUnder: typeof Crowd.syncCrowdUnder = skip;

// The worker's bodyAsOne returns no swarm data. A foe always owns its rig.
export const ensureSwarmKind: typeof Bank.ensureSwarmKind = off;
export const canSwarmKind: typeof Bank.canSwarmKind = off;
export const isFeaturedLive: typeof Bank.isFeaturedLive = off;
export const selectFeaturedLive: typeof Bank.selectFeaturedLive = skip;
export const beginSwarmFrame: typeof Bank.beginSwarmFrame = skip;
export const endSwarmFrame: typeof Bank.endSwarmFrame = skip;
export const clearSwarm: typeof Bank.clearSwarm = skip;
export const pushSwarmAura: typeof Bank.pushSwarmAura = skip;
export const pushSwarmFoe: typeof Bank.pushSwarmFoe = skip;

export const isSwarmWasmActive: typeof Wasm.isSwarmWasmActive = off;
export const wasmSeparatedThisTick: typeof Wasm.wasmSeparatedThisTick = off;
export const isSwarmCoreActive: typeof Core.isSwarmCoreActive = off;
export const isSwarmCoreFrameActive: typeof Core.isSwarmCoreFrameActive = off;
export const setSwarmCoreFrameActive: typeof Core.setSwarmCoreFrameActive = skip;
export const clearSwarmCore: typeof Core.clearSwarmCore = skip;
export const releaseSwarmCoreSlot: typeof Core.releaseSwarmCoreSlot = skip;

// Only reachable inside a WASM update. Fail loudly if that changes.
function noWasm(): never { throw new Error('Patch has no WASM crowd'); }
export const swarmFocusParams: typeof Bank.swarmFocusParams = noWasm;
export const setFeaturedLiveIds: typeof Bank.setFeaturedLiveIds = noWasm;
export const markWasmSeparated: typeof Wasm.markWasmSeparated = noWasm;
export const stepSwarmWasm: typeof Wasm.stepSwarmWasm = noWasm;
export const wasmFlowMatches: typeof Wasm.wasmFlowMatches = noWasm;
export const chooseCoreFlow: typeof Core.chooseCoreFlow = noWasm;
export const stepAndPackSwarmCore: typeof Core.stepAndPackSwarmCore = noWasm;
export const SC_OUT_IN_VIEW = 0, SC_OUT_PACKED = 0;
