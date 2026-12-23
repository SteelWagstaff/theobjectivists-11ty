const { resizedUrl } = require('./media');

// Poets (src/_data/poets.json): find one by the slug of their biography, link
// to their page in a section, and size their homepage card images.
module.exports = function (eleventyConfig) {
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
};
