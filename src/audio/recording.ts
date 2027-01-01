// Every standalone recording has both formats. Its primary URL also identifies it to listeners and the lab.
export interface AudioFiles { url: string; fallback: string }

export function audioFiles(urls: Record<string, string>, stem: string): AudioFiles {
  return { url: urls[stem + '.webm'], fallback: urls[stem + '.mp3'] };
}

async function audioBytes(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(response.statusText);
  return response.arrayBuffer();
}

// Like musicStream, remember a decoder failure for this session. A cancelled reply or network error says
// nothing about codec support. Never fetch the larger file alongside the smaller one.
let useOpus = true;
export async function decode(ctx: Pick<BaseAudioContext, 'decodeAudioData'>, files: AudioFiles,
  signal?: AbortSignal): Promise<AudioBuffer> {
  if (useOpus) {
    const data = await audioBytes(files.url, signal);
    try {
      return await ctx.decodeAudioData(data);
    } catch {
      signal?.throwIfAborted();
      useOpus = false;
    }
  }
  return ctx.decodeAudioData(await audioBytes(files.fallback, signal));
}
