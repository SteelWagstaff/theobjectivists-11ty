const markdownIt = require('markdown-it');
const markdownItAnchor = require('markdown-it-anchor');
const markdownItFootnote = require('markdown-it-footnote');

module.exports = function (eleventyConfig) {
  // Collections
  eleventyConfig.addCollection('people', (c) => c.getFilteredByTag('people'));
  eleventyConfig.addCollection('materials', (c) => c.getFilteredByTag('materials'));
  eleventyConfig.addCollection('scholarship', (c) => c.getFilteredByTag('scholarship'));
  eleventyConfig.addCollection('writing', (c) => c.getFilteredByTag('writing'));

  // Static files
  eleventyConfig.addPassthroughCopy('src/assets');
  eleventyConfig.addPassthroughCopy('src/_redirects');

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
