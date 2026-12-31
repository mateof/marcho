import { createFontFile } from './fontFile';

export const FONT_FAMILY = 'Marcho';

export async function loadFont(): Promise<void> {
  const face = new FontFace(FONT_FAMILY, createFontFile(FONT_FAMILY).buffer);
  await face.load();
  document.fonts.add(face);
}
