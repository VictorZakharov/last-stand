import type { Lab, Report } from '../lab';
import type { WeatherOptions } from '../weatherRoute';

/** Compare the same view in clear weather and in a storm on the outdoor route. */
export async function weather(lab: Lab, options: WeatherOptions): Promise<Report> {
  type Reporter = (message: string) => Promise<void>;
  const progress = (window as Window & { __weatherProgress?: Reporter }).__weatherProgress;
  await progress?.('loading game modules');
  const { weatherRoute } = await import('../weatherRoute');
  return weatherRoute(lab, options, progress);
}
