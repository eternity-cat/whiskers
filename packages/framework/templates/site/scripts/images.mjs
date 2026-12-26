// Smaller copies of the pictures in public/images for src/lib/image-loader.ts. Runs before `next build` and `next dev`.
// The live server must not do this work: it has little memory, and many pictures asked for at once can take all of it.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const OUT = 'public/resized';
const { imageSizes, deviceSizes } = JSON.parse(await readFile('src/lib/image-widths.json', 'utf8'));
const widths = [...imageSizes, ...deviceSizes];
const files = (await readdir('public/images', { recursive: true })).filter((file) => /\.(png|jpe?g|webp|avif)$/i.test(file));

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, '.gitignore'), '*\n');
for (const file of files) {
  const out = join(OUT, 'images', file);
  await mkdir(dirname(out), { recursive: true });
  for (const width of widths) {
    await sharp(join('public/images', file)).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${out}-${width}.webp`);
  }
}
console.log(`${files.length} pictures, ${widths.length} widths each`);
