/** Gives `next/image` the ready copies from scripts/images.mjs. Everything that is not a picture from public/images stays as it is. */
export default function imageLoader({ src, width }: { src: string; width: number }) {
  return /^\/images\/.+\.(png|jpe?g|webp|avif)$/i.test(src) ? `/resized${src}-${width}.webp` : src;
}
