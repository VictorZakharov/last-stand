// A curio's picture on the page (data/decor.ts): its portrait (ui/guide/portraits.ts, `curio:<id>`), made once and kept
// as an image's source, shown by the curios menu (ui/screens/curios) and Odo's buy card and list (ui/screens/decor).
// An image asked for before its picture is made shows the making (`.making` on its holder) and takes the picture as
// it comes, wherever on the page it stands.
import type { DecorId } from '../data/decor';
import { portrait, portraitMade } from './guide/portraits';

/** each curio's picture as an image's source, made once from its portrait */
const pictureSrc = new Map<DecorId, string>();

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
  void portrait(`curio:${id}`).then((made) => {
    if (!made) return;
    pictureSrc.set(id, sourceOf(made));
    pictureCame(id);
  });
  return '';
}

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
