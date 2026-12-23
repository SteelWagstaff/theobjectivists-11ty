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

const { url: SITE_ORIGIN } = require('../src/_data/site.json');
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
function mediaUrl(key, origin = MEDIA_ORIGIN) {
  return `${origin}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/** A Cloudflare-resized URL for an image key at the given width. */
function resizedUrl(key, width, quality = 75) {
  return `${SITE_ORIGIN}/cdn-cgi/image/width=${width},fit=scale-down,quality=${quality},format=auto/${mediaUrl(key)}`;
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

/*
 * Lightbox: a link to a site image opens it in PhotoSwipe (assets/js/lightbox.js)
 * instead of loading the bare file. The link carries the image's dimensions and
 * a srcset that runs up to the full-resolution scan, so PhotoSwipe loads a
 * screen-sized copy first and the original only when the reader zooms in.
 * Without JavaScript the link still opens the original.
 */
const LIGHTBOX_WIDTHS = [1280, 2048];
/** Unlinked images get a lightbox link only if the original is at least this wide (so not the 300px covers). */
const LIGHTBOX_MIN_WIDTH = 600;

function lightboxAttributes(key) {
  const size = manifest[key];
  if (!size?.width || !size?.height || !RESIZABLE.test(key)) return undefined;
  const widths = [...LIGHTBOX_WIDTHS.filter((w) => w < size.width), size.width];
  return [
    `data-pswp-src="${resizedUrl(key, widths.at(-1), 85)}"`,
    `data-pswp-srcset="${widths.map((w) => `${resizedUrl(key, w, 85)} ${w}w`).join(', ')}"`,
    `data-pswp-width="${size.width}"`,
    `data-pswp-height="${size.height}"`,
  ].join(' ');
}

/**
 * Marks links to site images for the lightbox, and wraps unlinked images whose
 * originals are worth enlarging in such a link. Runs on the source-style paths
 * (/assets/images/…), before rewriteImg and the href rewrite.
 */
function addLightbox(html) {
  let depth = 0;
  return html.replace(/<a\b[^>]*>|<\/a>|<img\b[^>]*>/g, (tag) => {
    if (tag === '</a>') {
      depth = Math.max(0, depth - 1);
      return tag;
    }
    if (tag.startsWith('<a')) {
      depth++;
      const href = /\shref="([^"]*)"/.exec(tag)?.[1];
      const key = href && mediaKey(href);
      const attributes = key?.startsWith('images/') && lightboxAttributes(key);
      return attributes && !/\sdata-pswp-/.test(tag) ? tag.replace(/>$/, ` ${attributes}>`) : tag;
    }
    if (depth > 0) return tag;
    const src = /\ssrc="([^"]*)"/.exec(tag)?.[1];
    const key = src && mediaKey(src);
    const attributes =
      key && (manifest[key]?.width ?? 0) >= LIGHTBOX_MIN_WIDTH && lightboxAttributes(key);
    return attributes ? `<a href="${src}" ${attributes}>${tag}</a>` : tag;
  });
}

/** The tags a page with lightbox links needs: PhotoSwipe's stylesheet and the script that starts it. */
function lightboxHead(vendorPath) {
  return (
    `<link rel="stylesheet" href="${vendorPath}photoswipe.css">\n` +
    `<script type="module">import { initLightbox } from '/assets/js/lightbox.js'; initLightbox('${vendorPath}');</script>\n`
  );
}

/** Rewrites media references in a built HTML page. */
function rewriteMediaInHtml(html, { lightboxVendorPath } = {}) {
  if (lightboxVendorPath) {
    html = addLightbox(html);
    if (html.includes('data-pswp-width'))
      html = html.replace('</head>', `${lightboxHead(lightboxVendorPath)}</head>`);
  }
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
