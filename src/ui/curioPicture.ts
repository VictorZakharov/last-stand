// A curio's picture on the page (data/decor.ts): its portrait (ui/guide/portraits.ts, `curio:<id>`), made once and kept
// as an image's source, shown by the curios menu (ui/screens/curios) and Odo's buy card and list (ui/screens/decor).
// An image asked for before its picture is made shows the making (`.making` on its holder) and takes the picture as
// it comes, wherever on the page it stands. While one shown waits, the pictures are made every frame (`curiosWaiting`,
// main.ts), not a piece now and then behind the lobby: the curios menu showed cards empty for half a minute (from the
// review of #1076's pictures, five of 22 still drawing), and a picture that comes back empty is asked for again.
import type { DecorId } from '../data/decor';
import { portrait, portraitMade, retryPortrait } from './guide/portraits';

/** each curio's picture as an image's source, made once from its portrait */
const pictureSrc = new Map<DecorId, string>();

/** how many times a picture that came back empty is asked for again before its card gives up waiting */
const TRIES = 3;
/** the tries each curio's picture has had */
const tried = new Map<DecorId, number>();

/** a picture's source as kept: WebP, some 15 KB where a PNG was ten times that */
const sourceOf = (pic: HTMLCanvasElement): string => pic.toDataURL('image/webp', 0.9);

/** Every image of curio `id` on the page given its picture (made since they were drawn). */
function pictureCame(id: DecorId): void {
  for (const img of document.querySelectorAll<HTMLImageElement>(`img[data-curio="${id}"]`)) {
    img.src = pictureSrc.get(id)!;
    img.parentElement!.classList.remove('making');
  }
}

/** Curio `id`'s picture as an image's source, or '' while it's being made (its making asked for). */
export function pictureOf(id: DecorId): string {
  const have = pictureSrc.get(id);
  if (have) return have;
  const pic = portraitMade(`curio:${id}`);
  if (pic) {
    pictureSrc.set(id, sourceOf(pic));
    return pictureSrc.get(id)!;
  }
  ask(id);
  return '';
}

/** Curio `id`'s portrait asked for, and asked again where it comes back empty (`TRIES` times). */
function ask(id: DecorId): void {
  void portrait(`curio:${id}`).then((made) => {
    if (made) {
      pictureSrc.set(id, sourceOf(made));
      pictureCame(id);
      return;
    }
    const tries = (tried.get(id) ?? 0) + 1;
    tried.set(id, tries);
    if (tries < TRIES) {
      retryPortrait(`curio:${id}`);
      ask(id);
    } else gaveUp(id);
  });
}

/** Every image of curio `id` on the page no longer waiting: its holder shows its plain mark, not the making. */
function gaveUp(id: DecorId): void {
  for (const img of document.querySelectorAll<HTMLImageElement>(`img[data-curio="${id}"]`)) {
    img.parentElement!.classList.remove('making');
  }
}

/** Whether a curio's picture shown on the page is still being made (main.ts makes the pictures every frame then). */
export const curiosWaiting = (): boolean => [...document.querySelectorAll<HTMLElement>('.making > img[data-curio]')]
  .some((img) => !img.closest('.hidden'));

/** `holder` showing curio `id`'s picture (an image in it), or its making till it comes. */
export function picture(holder: HTMLElement, id: DecorId): void {
  let img = holder.querySelector('img');
  if (!img) {
    img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    holder.append(img);
  }
  const src = pictureOf(id);
  img.dataset.curio = id;
  if (src) img.src = src;
  else img.removeAttribute('src');
  holder.classList.toggle('making', !src);
}
