// Citations (partials/cite.njk, partials/meta.njk). Front-matter dates are
// calendar days, so format them in UTC to keep the day from shifting.
module.exports = function (eleventyConfig) {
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

  // Straight quotes to curly ones, for titles set inside citations.
  eleventyConfig.addFilter('curlyQuotes', (s) =>
    String(s)
      .replace(/(^|[\s(])"/g, '$1\u201c')
      .replace(/"/g, '\u201d')
      .replace(/'/g, '\u2019')
  );
};
