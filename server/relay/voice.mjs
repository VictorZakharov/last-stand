// Short-lived coturn REST credentials for joined game sockets.
import { createHmac, randomUUID } from 'node:crypto';

/** Whether a voice relay is set up here: told to every game as it joins, so none offers voice that can't be had. */
export function voiceReady(env) {
  return /^turns:[a-z0-9.-]+(:[0-9]{1,5})?\?transport=tcp$/i.test(env.TURN_URL ?? '') && !!env.TURN_SECRET;
}

/** One allocation identity per request. Only the derived password crosses the socket. */
export function voiceTicket(env, now) {
  if (!voiceReady(env)) return null;
  const username = `${Math.floor(now / 1000) + 900}:${randomUUID()}`;
  const credential = createHmac('sha1', env.TURN_SECRET).update(username).digest('base64');
  return { urls: env.TURN_URL, username, credential };
}
