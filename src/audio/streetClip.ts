import { lineName } from './castle/line';
import { audioFiles, type AudioFiles } from './recording';
import { files } from './streetFiles';

const villagers: Record<string, string> = {
  shopCounter: 'odo',
  'village:alys': 'planter',
  'village:edwin': 'hallKeeper',
};

export function streetClip(id: string, female: boolean, text: string): AudioFiles | undefined {
  const [, job, driver] = id.split(':');
  const speaker = villagers[id] ?? (job === 'rowan' ? driver : job) ?? id;
  const find = (name: string) => {
    const clip = audioFiles(files, './street/' + lineName(name, text));
    return clip.url && clip.fallback ? clip : undefined;
  };
  return find(speaker) ?? (job === 'east' || job === 'west' ? find('villager') : undefined)
    ?? find(female ? 'sharedF' : 'sharedM');
}
