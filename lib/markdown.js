const markdownIt = require('markdown-it');
const markdownItAnchor = require('markdown-it-anchor');
const markdownItFootnote = require('markdown-it-footnote');

// Markdown: allow raw HTML, and give every heading a linkable id
// so sections of long essays can be cited directly.
module.exports = function (eleventyConfig) {
  const md = markdownIt({ html: true, linkify: true, typographer: true })
    .use(markdownItAnchor, {
      level: [2, 3, 4, 5],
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
};
