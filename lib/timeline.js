const fs = require('node:fs');
const path = require('node:path');
const { SITE_ORIGIN } = require('./media');

// Timelines: {% timeline "name", "Title" %} embeds src/assets/timelines/<name>.json
// in Knight Lab's hosted Timeline NG player. The player fetches the JSON from the
// live site (it allows cross-origin reads, see src/_headers), so a new or edited
// timeline shows in an embed only once it is deployed. To edit one, import the
// JSON at https://timeline.knightlab.com/ng/, then download it and replace the file.
module.exports = function (eleventyConfig) {
  const escapeAttr = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  eleventyConfig.addShortcode('timeline', function (name, title, height = 650) {
    if (!fs.existsSync(path.join('src/assets/timelines', `${name}.json`))) {
      throw new Error(`timeline shortcode: no src/assets/timelines/${name}.json`);
    }
    const json = `${SITE_ORIGIN}/assets/timelines/${name}.json`;
    const src = `https://timeline.knightlab.com/ng/embed/?src=${encodeURIComponent(json)}`;
    return `<iframe class="timeline-embed" title="${escapeAttr(title)}" loading="lazy" src="${escapeAttr(src)}" width="100%" height="${Number(height)}" allowfullscreen></iframe>`;
  });
};
