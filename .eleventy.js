const { rewriteMediaInHtml } = require('./lib/media');
const { addArchivedLinks } = require('./lib/archived-links');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// PhotoSwipe is copied from node_modules into a versioned folder, so its files
// can be cached for a year and still change when the package is upgraded.
const PHOTOSWIPE_DIST = path.dirname(require.resolve('photoswipe/photoswipe.css'));
const PHOTOSWIPE_VERSION = JSON.parse(
  fs.readFileSync(path.join(PHOTOSWIPE_DIST, '..', 'package.json'), 'utf8')
).version;
const PHOTOSWIPE_PATH = `/assets/vendor/photoswipe-${PHOTOSWIPE_VERSION}/`;

module.exports = function (eleventyConfig) {
  // Filters, shortcodes and Markdown settings, one file per feature in lib/.
  eleventyConfig.addPlugin(require('./lib/markdown'));
  eleventyConfig.addPlugin(require('./lib/poets'));
  eleventyConfig.addPlugin(require('./lib/citations'));
  eleventyConfig.addPlugin(require('./lib/toc'));
  eleventyConfig.addPlugin(require('./lib/timeline'));
  eleventyConfig.addPlugin(require('./lib/search'));

  // Media lives in R2: point images, scans and PDFs at media.theobjectivists.org,
  // give images Cloudflare-resized srcsets and their dimensions, and open image
  // links in the zoomable lightbox (lib/media.js).
  eleventyConfig.addTransform('media', function (content) {
    return this.page.outputPath?.endsWith('.html')
      ? rewriteMediaInHtml(content, { lightboxVendorPath: PHOTOSWIPE_PATH })
      : content;
  });

  // Links to outside pages that are gone get an "(archived)" link to a saved
  // copy, from src/_data/archived-links.json (lib/archived-links.js).
  eleventyConfig.addTransform('archived-links', function (content) {
    return this.page.outputPath?.endsWith('.html') ? addArchivedLinks(content) : content;
  });

  // Static files
  eleventyConfig.addPassthroughCopy('src/assets');
  eleventyConfig.addPassthroughCopy('src/_redirects');
  eleventyConfig.addPassthroughCopy('src/_headers');
  eleventyConfig.addPassthroughCopy('src/favicon.ico');
  for (const file of [
    'photoswipe.css',
    'photoswipe.esm.min.js',
    'photoswipe-lightbox.esm.min.js',
  ]) {
    eleventyConfig.addPassthroughCopy({
      [path.join(PHOTOSWIPE_DIST, file)]: `${PHOTOSWIPE_PATH.slice(1)}${file}`,
    });
  }

  // A short content hash for an asset's URL, so it can be cached for a year
  // and still update as soon as it changes (see src/_headers).
  eleventyConfig.addFilter('assetVersion', (file) =>
    crypto
      .createHash('md5')
      .update(fs.readFileSync(path.join('src', file)))
      .digest('hex')
      .slice(0, 10)
  );

  return {
    dir: {
      input: 'src',
      output: '_site',
      includes: '_includes',
      data: '_data',
    },
    markdownTemplateEngine: 'njk',
    htmlTemplateEngine: 'njk',
  };
};
