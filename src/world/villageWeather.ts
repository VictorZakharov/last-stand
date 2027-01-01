// The local preview is independent of the clock. Auto always rejoins the current host forecast.
import { showers } from '../data/showers';

export const WEATHER = [
  { label: 'Auto', sky: null },
  { label: 'Clear', sky: { cloud: 0, rain: 0, wet: 0 } },
  { label: 'Overcast', sky: { cloud: 0.8, rain: 0, wet: 0 } },
  { label: 'Drizzle', sky: { cloud: 0.78, rain: 0.3, wet: 0.3 } },
  { label: 'Rain', sky: { cloud: 0.92, rain: 0.65, wet: 0.65 } },
  { label: 'Downpour', sky: { cloud: 1, rain: 1, wet: 1 } },
] as const;

let preview = 0;
export const heldWeather = (): number => preview;
export function holdWeather(index: number): void {
  preview = WEATHER[index] ? index : 0;
}

export const weatherNow = (hour: number) => {
  const manual = WEATHER[preview].sky;
  return manual ? { ...manual, fill: null } : showers(hour);
};
