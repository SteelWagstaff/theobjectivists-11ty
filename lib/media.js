/**
 * Site media (images and PDFs) lives in the R2 bucket served at MEDIA_ORIGIN,
 * under images/<file> and pdfs/<file>. Content keeps referring to it by the
 * paths it had in the repo (/assets/images/<file>, /assets/pdfs/<file>); the
 * build rewrites those references (see rewriteMediaInHtml).
 *
 * Responsive sizes come from Cloudflare Image Transformations on the site's
 * zone: /cdn-cgi/image/<options>/<source> resizes on request and serves AVIF
 * or WebP per browser, so nothing is generated at build time. Each image and
 * width is one transformation against the monthly allowance.
 *
 * src/_data/media.json (written by `pnpm run media:upload`) lists what is in
 * the bucket, with each image's width and height.
 */
const manifest = require('../src/_data/media.json');

const SITE_ORIGIN = 'https://theobjectivists.org';
const MEDIA_ORIGIN = 'https://media.theobjectivists.org';
const IMAGE_WIDTHS = [320, 640, 1280];
const SIZES = 'auto, (min-width: 780px) 680px, 100vw';
const RESIZABLE = /\.(jpe?g|png|webp)$/i;

/** The bucket key for a repo-style media path, or undefined if it isn't one. */
function mediaKey(src) {
  const match = /^\/assets\/(images|pdfs)\/([^?#]+)/.exec(src);
  if (!match) return undefined;
  let file = match[2];
  try {
    file = decodeURIComponent(file);
  } catch {
    // leave as-is
  }
  return `${match[1]}/${file}`;
}

/** The public URL of a bucket key. */
function mediaUrl(key) {
  return `${MEDIA_ORIGIN}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/** A Cloudflare-resized URL for an image key at the given width. */
function resizedUrl(key, width) {
  return `${SITE_ORIGIN}/cdn-cgi/image/width=${width},fit=scale-down,quality=75,format=auto/${mediaUrl(key)}`;
}

/** Widths worth offering for an image: the standard ones it is wider than, plus its own width. */
function widthsFor(key) {
  const original = manifest[key]?.width;
  if (!original) return IMAGE_WIDTHS;
  const smaller = IMAGE_WIDTHS.filter((width) => width < original);
  return original <= IMAGE_WIDTHS.at(-1)
    ? [...smaller, original]
    : [...smaller, IMAGE_WIDTHS.at(-1)];
}

function setAttribute(tag, name, value) {
  const pattern = new RegExp(`\\s${name}="[^"]*"`);
  const attribute = ` ${name}="${value}"`;
  return pattern.test(tag)
    ? tag.replace(pattern, attribute)
    : tag.replace(/\s*\/?>$/, `${attribute}>`);
}

/** Rewrites one <img> tag that points at site media. */
function rewriteImg(tag) {
  const src = /\ssrc="([^"]*)"/.exec(tag)?.[1];
  const key = src && mediaKey(src);
  if (!key) return tag;
  if (!RESIZABLE.test(key)) return setAttribute(tag, 'src', mediaUrl(key));

  const widths = widthsFor(key);
  let out = setAttribute(tag, 'src', resizedUrl(key, widths.at(-1)));
  out = setAttribute(out, 'srcset', widths.map((w) => `${resizedUrl(key, w)} ${w}w`).join(', '));
  out = setAttribute(out, 'sizes', SIZES);
  const size = manifest[key];
  if (size?.width && size?.height) {
    out = setAttribute(out, 'width', size.width);
    out = setAttribute(out, 'height', size.height);
  }
  if (!/\sloading="/.test(out)) out = setAttribute(out, 'loading', 'lazy');
  if (!/\sdecoding="/.test(out)) out = setAttribute(out, 'decoding', 'async');
  return out;
}

/** Rewrites media references in a built HTML page. */
function rewriteMediaInHtml(html) {
  return html
    .replace(/<img\b[^>]*>/g, rewriteImg)
    .replace(/(\shref=")(\/assets\/(?:images|pdfs)\/[^"]*)"/g, (whole, prefix, href) => {
      const key = mediaKey(href);
      return key ? `${prefix}${mediaUrl(key)}"` : whole;
    });
}

module.exports = {
  SITE_ORIGIN,
  MEDIA_ORIGIN,
  IMAGE_WIDTHS,
  manifest,
  mediaKey,
  mediaUrl,
  resizedUrl,
  rewriteMediaInHtml,
};
