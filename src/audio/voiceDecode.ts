// Voice clips load one at a time, on the conversation's abort signal.
type Clip = { url: string; opus?: string };

async function audioBytes(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(response.statusText);
  return response.arrayBuffer();
}

// Like musicStream, remember a decoder failure for this session. A cancelled reply or network error says
// nothing about codec support. Never fetch the larger file alongside the smaller one.
let useOpus = true;
export async function decode(ctx: Pick<AudioContext, 'decodeAudioData'>, line: Clip, signal: AbortSignal): Promise<AudioBuffer> {
  if (useOpus && line.opus) {
    const data = await audioBytes(line.opus, signal);
    try {
      return await ctx.decodeAudioData(data);
    } catch {
      signal.throwIfAborted();
      useOpus = false;
    }
  }
  return ctx.decodeAudioData(await audioBytes(line.url, signal));
}
