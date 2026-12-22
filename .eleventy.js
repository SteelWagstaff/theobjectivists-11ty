const markdownIt = require('markdown-it');
const markdownItAnchor = require('markdown-it-anchor');
const markdownItFootnote = require('markdown-it-footnote');
const { eleventyImageTransformPlugin } = require('@11ty/eleventy-img');
const crypto = require('node:crypto');
const fs = require('node:fs');

module.exports = function (eleventyConfig) {
  // Collections
  eleventyConfig.addCollection('people', (c) => c.getFilteredByTag('people'));
  eleventyConfig.addCollection('materials', (c) => c.getFilteredByTag('materials'));
  eleventyConfig.addCollection('scholarship', (c) => c.getFilteredByTag('scholarship'));
  eleventyConfig.addCollection('writing', (c) => c.getFilteredByTag('writing'));

  // Responsive images: every <img> pointing at a local file is resized into
  // several widths, served as WebP with the original format as a fallback, and
  // given width/height (no layout shift) and lazy loading. Links to the original
  // files (for full-resolution scans) are left untouched.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    formats: ['webp', 'auto'],
    widths: [240, 480, 800, 1400, 'auto'],
    sharpJpegOptions: { quality: 78, mozjpeg: true },
    sharpWebpOptions: { quality: 75 },
    htmlOptions: {
      imgAttributes: {
        loading: 'lazy',
        decoding: 'async',
        // "auto" lets browsers that support it pick by rendered size (covers are
        // ~110px); others fall back to the content column width.
        sizes: 'auto, (min-width: 780px) 680px, 100vw',
      },
    },
  });

  // Static files
  eleventyConfig.addPassthroughCopy('src/assets');
  eleventyConfig.addPassthroughCopy('src/_redirects');
  eleventyConfig.addPassthroughCopy('src/_headers');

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
