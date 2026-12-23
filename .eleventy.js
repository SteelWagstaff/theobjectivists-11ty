const markdownIt = require('markdown-it');
const markdownItAnchor = require('markdown-it-anchor');
const markdownItFootnote = require('markdown-it-footnote');
const { rewriteMediaInHtml } = require('./lib/media');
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
  // Collections
  eleventyConfig.addCollection('people', (c) => c.getFilteredByTag('people'));
  eleventyConfig.addCollection('materials', (c) => c.getFilteredByTag('materials'));
  eleventyConfig.addCollection('scholarship', (c) => c.getFilteredByTag('scholarship'));
  eleventyConfig.addCollection('writing', (c) => c.getFilteredByTag('writing'));

  // Media lives in R2: point images, scans and PDFs at media.theobjectivists.org,
  // give images Cloudflare-resized srcsets and their dimensions, and open image
  // links in the zoomable lightbox (lib/media.js).
  eleventyConfig.addTransform('media', function (content) {
    return this.page.outputPath?.endsWith('.html')
      ? rewriteMediaInHtml(content, { lightboxVendorPath: PHOTOSWIPE_PATH })
      : content;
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

  // Full-text search: once the site is written, Pagefind indexes it into
  // _site/pagefind/, which the search page (src/search.njk) loads. Only the
  // <main> of pages marked data-pagefind-body (base.njk) is indexed.
  eleventyConfig.on('eleventy.after', async ({ directories }) => {
    const pagefind = await import('pagefind');
    const { index, errors } = await pagefind.createIndex();
    if (!index) throw new Error(`Pagefind: ${errors.join(', ')}`);
    const added = await index.addDirectory({ path: directories.output });
    if (added.errors.length) throw new Error(`Pagefind: ${added.errors.join(', ')}`);
    await index.writeFiles({ outputPath: path.join(directories.output, 'pagefind') });
    await pagefind.close();
    console.log(`[pagefind] Indexed ${added.page_count} pages`);
  });

  // Version the stylesheet URL by its content, so it can be cached for a year
  // (see src/_headers) and still update as soon as it changes.
  eleventyConfig.addGlobalData('cssVersion', () =>
    crypto
      .createHash('md5')
      .update(fs.readFileSync('src/assets/css/style.css'))
      .digest('hex')
      .slice(0, 10)
  );

  // Markdown: allow raw HTML, and give every heading a linkable id
  // so sections of long essays can be cited directly.
  const md = markdownIt({ html: true, linkify: true, typographer: true })
    .use(markdownItAnchor, {
      level: [2, 3, 4],
      slugify: (s) =>
        s
          .toLowerCase()
          .normalize('NFKD')
          .replace(/[^a-z0-9\s-]/g, '')
          .trim()
          .replace(/[\s-]+/g, '-'),
    })
    .use(markdownItFootnote);

  // Footnotes: [^1] in the text, [^1]: note at the end of the file.
  // Render the notes under a "Notes" heading, without the default <hr>.
  md.renderer.rules.footnote_block_open = () =>
    '<section class="footnotes" aria-labelledby="notes">\n' +
    '<h2 id="notes">Notes</h2>\n<ol class="footnotes-list">\n';
  md.renderer.rules.footnote_caption = (tokens, idx) => {
    const n = tokens[idx].meta.id + 1;
    const sub = tokens[idx].meta.subId > 0 ? `:${tokens[idx].meta.subId}` : '';
    return `[${n}${sub}]`;
  };
  eleventyConfig.setLibrary('md', md);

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
