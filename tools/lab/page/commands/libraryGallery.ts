// The page entry point for `lab librarygallery`.
import type { Lab, Report } from '../lab';
import type { GalleryOptions } from '../libraryGallery';

/** The library's tower and gallery walked and pictured. */
export async function libraryGallery(lab: Lab, options: GalleryOptions): Promise<Report> {
  const { libraryGallery: measure } = await import('../libraryGallery');
  return measure(lab, options);
}
