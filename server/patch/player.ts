// Replaces net/transport in the optional player only. Do not import the relay or read ?server= here.
import type { LinkAs, RefusedWhy, RoomListing } from '../../src/net/transport.ts';
import { accountBanks, type Account } from './banks.ts';
import { openPatchLink, type SDK } from './link.ts';

interface PlayerSDK extends SDK, Account {
  getLaunch(): Promise<{ room: string | null }>;
}
const sdk = () => (window as Window & { patch?: PlayerSDK }).patch;
export const bankKeeper = accountBanks(sdk);

export class ServerDown extends Error {}
export class RoomRefused extends Error {
  readonly why: RefusedWhy;
  constructor(why: RefusedWhy) { super(why); this.why = why; }
}
export const SERVER_DOWN = 'Open Last Stand on Patch to play together.';
export const serverUp = async () => !!sdk()?.rooms;
export const roomMost = () => 64;
export const listRooms = async (): Promise<RoomListing[]> => [];
export const serverHttp = () => ''; // No relay, heartbeat, reports or traces.

// Ask while the renderer boots. Even a stalled SDK must let the player reach the village.
export const launchRoom = (async () => {
  const patch = sdk();
  if (!patch) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), 5000); });
    return (await Promise.race([patch.getLaunch(), timeout]))?.room ?? null;
  } catch { return null; }
  finally { clearTimeout(timer); }
})();

export async function openLink(code: string, as: LinkAs = {}) {
  const patch = sdk();
  if (!patch?.rooms) throw new ServerDown();
  if (as.password || as.host?.pub || as.host?.password) throw Error('Patch rooms are private');
  const link = await openPatchLink(patch, as.host ? { max: as.host.max } : { code }, {
    closed: reason => as.closed?.(reason),
    hostChanged: id => as.hostChanged?.(id),
  }).catch(error => {
    if (error?.code === 'room_full') throw new RoomRefused('full');
    throw error;
  });
  if (!!as.host !== (link.host === link.self)) {
    link.leave();
    throw Error('The room host changed. Please open a new room.');
  }
  return link;
}
