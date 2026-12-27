// Short-lived coturn REST credentials for joined game sockets.
import { createHmac, randomUUID } from 'node:crypto';

/** One allocation identity per request. Only the derived password crosses the socket. */
export function voiceTicket(env, now) {
  const url = env.TURN_URL;
  if (!/^turns:[a-z0-9.-]+(:[0-9]{1,5})?\?transport=tcp$/i.test(url ?? '') || !env.TURN_SECRET) return null;
  const username = `${Math.floor(now / 1000) + 900}:${randomUUID()}`;
  const credential = createHmac('sha1', env.TURN_SECRET).update(username).digest('base64');
  return { urls: url, username, credential };
}
