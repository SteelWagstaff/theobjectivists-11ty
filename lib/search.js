const path = require('node:path');

// Full-text search: once the site is written, Pagefind indexes it into
// _site/pagefind/, which the search page (src/search.njk) loads. Only the
// <main> of pages marked data-pagefind-body (base.njk) is indexed.
module.exports = function (eleventyConfig) {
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
};
