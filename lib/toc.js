// Contents list for long pages (layouts/page.njk, person.njk, materials.njk):
// nested lists of the h2–h5 headings markdown-it-anchor gave ids, or ''
// when a page has fewer than TOC_MIN of them. assets/js/reading.js keeps
// it in view and marks the section being read.
module.exports = function (eleventyConfig) {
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
};
