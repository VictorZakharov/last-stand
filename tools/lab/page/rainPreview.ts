// The weather slider on the lab clock, shared by the film and its soundtrack.
import { WEATHER } from '../../../src/world/villageWeather';
import { rainSound } from '../../../src/core/sounds/rain';

/** Seconds from the first frame and the stop to select at that time. */
export const RAIN_PREVIEW = [
  { at: 0, index: 1 },
  { at: 0.5, index: 3 },
  { at: 3, index: 4 },
  { at: 6, index: 5 },
  { at: 9.5, index: 1 },
] as const;

/** Play the continuous voice through the slider changes, then start a second shower under cover. */
export async function rainPreview(context: OfflineAudioContext): Promise<void> {
  const listen = rainSound();
  const timeline = [...RAIN_PREVIEW, { at: 11, index: 5 }, { at: 13, index: 1 }];
  for (const { at, index } of timeline) {
    if (at === 0) continue;
    void context.suspend(at).then(() => {
      listen(WEATHER[index].sky?.rain ?? 0, at === 11);
      return context.resume();
    });
  }
}
