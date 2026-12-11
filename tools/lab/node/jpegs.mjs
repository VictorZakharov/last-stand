// PNG pictures written again as JPEGs, coded by the lab's own browser (the repo keeps no image coder of its own).
import { readFileSync, writeFileSync } from 'node:fs';

/** The quality the pictures the repo keeps are coded at (docs/screenshots, public/share.jpg): 150 to 460 KB at
 *  1600x900. */
export const KEPT_QUALITY = 0.86;

/**
 * Writes each PNG of `pngFiles` beside itself as a JPEG at `quality` (0 to 1), coded by a page of `browser`, and
 * returns the JPEGs' paths.
 */
export async function writeJpegs(browser, pngFiles, quality = KEPT_QUALITY) {
  const page = await browser.newPage();
  try {
    const written = [];
    for (const pngFile of pngFiles) {
      const jpegFile = pngFile.replace(/\.png$/, '.jpg');
      const png = readFileSync(pngFile).toString('base64');
      const jpeg = await page.evaluate(codeAsJpeg, { png, quality });
      writeFileSync(jpegFile, Buffer.from(jpeg, 'base64'));
      written.push(jpegFile);
    }
    return written;
  } finally {
    await page.close();
  }
}

/** On the page: a PNG (base64) drawn on a canvas of its size and coded as a JPEG (base64). */
async function codeAsJpeg({ png, quality }) {
  const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
  const canvas = new OffscreenCanvas(picture.width, picture.height);
  canvas.getContext('2d').drawImage(picture, 0, 0);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
