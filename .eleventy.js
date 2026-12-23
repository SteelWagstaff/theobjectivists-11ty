const markdownIt = require('markdown-it');
const markdownItAnchor = require('markdown-it-anchor');
const markdownItFootnote = require('markdown-it-footnote');
const { resizedUrl, rewriteMediaInHtml } = require('./lib/media');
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
  // Poets (src/_data/poets.json): find one by the slug of their biography, link
  // to their page in a section, and size their homepage card images.
  eleventyConfig.addFilter('poetBySlug', (poets, slug) => {
    const poet = poets.find((p) => p.slug === slug);
    if (!poet) throw new Error(`No poet with the slug "${slug}" in src/_data/poets.json`);
    return poet;
  });
  eleventyConfig.addFilter('poetUrl', (poet, section) => {
    if (section === 'people') return `/people/${poet.slug}/`;
    if (section === 'writing') return `/writing/${poet.possessive}-writing/`;
    return `/${section}/${poet.short}-${section}/`;
  });
  eleventyConfig.addFilter('cardImage', (file) => {
    if (!file) throw new Error('A poet in src/_data/poets.json is missing a card image');
    return resizedUrl(`images/${file}`, 640);
  });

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

  // Timelines: {% timeline "name", "Title" %} embeds src/assets/timelines/<name>.json
  // in Knight Lab's hosted Timeline NG player. The player fetches the JSON from the
  // live site (it allows cross-origin reads, see src/_headers), so a new or edited
  // timeline shows in an embed only once it is deployed. To edit one, import the
  // JSON at https://timeline.knightlab.com/ng/, then download it and replace the file.
  const SITE_URL = require('./src/_data/site.json').url;
  const escapeAttr = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  eleventyConfig.addShortcode('timeline', function (name, title, height = 650) {
    if (!fs.existsSync(path.join('src/assets/timelines', `${name}.json`))) {
      throw new Error(`timeline shortcode: no src/assets/timelines/${name}.json`);
    }
    const json = `${SITE_URL}/assets/timelines/${name}.json`;
    const src = `https://timeline.knightlab.com/ng/embed/?src=${encodeURIComponent(json)}`;
    return `<iframe class="timeline-embed" title="${escapeAttr(title)}" loading="lazy" src="${escapeAttr(src)}" width="100%" height="${Number(height)}" allowfullscreen></iframe>`;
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

  // Citations (partials/cite.njk, partials/meta.njk). Front-matter dates are
  // calendar days, so format them in UTC to keep the day from shifting.
  const MONTHS =
    'January February March April May June July August September October November December'.split(
      ' '
    );
  const MLA_MONTHS = 'Jan. Feb. Mar. Apr. May June July Aug. Sept. Oct. Nov. Dec.'.split(' ');
  eleventyConfig.addFilter('citeDate', (date, style) => {
    const d = new Date(date);
    const [y, m, day] = [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()];
    if (style === 'mla') return `${day} ${MLA_MONTHS[m]} ${y}`;
    if (style === 'apa') return `${y}, ${MONTHS[m]} ${day}`;
    if (style === 'meta')
      return `${y}/${String(m + 1).padStart(2, '0')}/${String(day).padStart(2, '0')}`;
    if (style === 'iso') return d.toISOString().slice(0, 10);
    return `${MONTHS[m]} ${day}, ${y}`;
  });
  // Contents list for long pages (layouts/page.njk, person.njk, materials.njk):
  // nested lists of the h2–h5 headings markdown-it-anchor gave ids, or ''
  // when a page has fewer than TOC_MIN of them. assets/js/reading.js keeps
  // it in view and marks the section being read.
  const TOC_MIN = 4;
  eleventyConfig.addFilter('toc', (html) => {
    const headings = [
      ...String(html).matchAll(/<h([2-5]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g),
    ].map(([, level, id, inner]) => ({
      level: Number(level),
      id,
      // Keep inline formatting such as <em>, but not links or note numbers.
      label: inner
        .replace(/<sup\b[\s\S]*?<\/sup>/g, '')
        .replace(/<\/?(?!em\b|i\b|strong\b|b\b)[a-z][^>]*>/gi, '')
        .trim(),
    }));
    if (headings.length < TOC_MIN) return '';
    // Depth 0 is the top level; a heading never sits more than one level
    // deeper than the one before it, so skipped levels can't nest lists badly.
    let depth = -1;
    let out = '';
    for (const h of headings) {
      const target = Math.min(h.level - 2, depth + 1);
      if (target > depth) out += '<ol>';
      else out += '</li>' + '</ol></li>'.repeat(depth - target);
      depth = target;
      out += `<li><a href="#${h.id}">${h.label}</a>`;
    }
    return out + '</li>' + '</ol></li>'.repeat(depth) + '</ol>';
  });

  // A short content hash for an asset's URL, so it can be cached for a year
  // and still update as soon as it changes (see src/_headers).
  eleventyConfig.addFilter('assetVersion', (file) =>
    crypto
      .createHash('md5')
      .update(fs.readFileSync(path.join('src', file)))
      .digest('hex')
      .slice(0, 10)
  );

  // Straight quotes to curly ones, for titles set inside citations.
  eleventyConfig.addFilter('curlyQuotes', (s) =>
    String(s)
      .replace(/(^|[\s(])"/g, '$1\u201c')
      .replace(/"/g, '\u201d')
      .replace(/'/g, '\u2019')
  );

  // Markdown: allow raw HTML, and give every heading a linkable id
  // so sections of long essays can be cited directly.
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
