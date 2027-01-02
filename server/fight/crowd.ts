// Fight workers use CPU movement and separation. They have no crowd rigs or palette memory.
import type * as Bank from '../../src/entities/models/swarmBank';
import type * as Core from '../../src/entities/swarmCoreBridge';
import type * as Crowd from '../../src/engine/crowd';
import type * as Pose from '../../src/entities/models/pose/crowd';
import type * as Wasm from '../../src/entities/swarmWasm';

const off = () => false;
const skip = () => undefined;

// Neither fight worker may run the browser's presentation or pulse kernels.
const noDevice = (): never => { throw Error('A fight tried to use the browser crowd'); };
export const constraintGround: typeof Crowd.constraintGround = noDevice;
export const stepChains: typeof Crowd.stepChains = noDevice;
export const glyphRun: typeof Crowd.glyphRun = noDevice;
export const radialPulse: typeof Crowd.radialPulse = noDevice;
export const refillPool: typeof Crowd.refillPool = noDevice;
export const MAX_LIVE_RIGS = 0;

export const joinCrowd: typeof Pose.joinCrowd = () => null;
export const syncCrowdFor: typeof Crowd.syncCrowdFor = skip;
export const syncCrowdUnder: typeof Crowd.syncCrowdUnder = skip;

// The worker's bodyAsOne returns no swarm data. Each foe owns its gameplay contacts.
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
function noWasm(): never { throw new Error('Headless fights have no WASM crowd'); }
export const swarmFocusParams: typeof Bank.swarmFocusParams = noWasm;
export const setFeaturedLiveIds: typeof Bank.setFeaturedLiveIds = noWasm;
export const markWasmSeparated: typeof Wasm.markWasmSeparated = noWasm;
export const stepSwarmWasm: typeof Wasm.stepSwarmWasm = noWasm;
export const wasmFlowMatches: typeof Wasm.wasmFlowMatches = noWasm;
export const chooseCoreFlow: typeof Core.chooseCoreFlow = noWasm;
export const stepAndPackSwarmCore: typeof Core.stepAndPackSwarmCore = noWasm;
export const SC_OUT_IN_VIEW = 0, SC_OUT_PACKED = 0;
