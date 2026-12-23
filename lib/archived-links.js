/**
 * Outside links decay. src/_data/archived-links.json maps a link that no longer
 * works to an archived copy (usually in the Wayback Machine), and the build
 * puts an "(archived)" link right after every link to it. The original link
 * stays, so readers can see where it pointed and a site that comes back works
 * again; remove its entry then.
 *
 * Keys are the href as written, without its #fragment.
 */
const archived = require('../src/_data/archived-links.json');

function normalise(href) {
  return href.replace(/&amp;/g, '&').replace(/#.*$/, '');
}

/** Adds an "(archived)" link after each link whose target has an archived copy. */
function addArchivedLinks(html) {
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/g, (whole, attributes) => {
    const href = /\shref="([^"]*)"/.exec(attributes)?.[1];
    const copy = href && archived[normalise(href)];
    if (!copy) return whole;
    return `${whole} <a class="archived-link" href="${copy.replace(/&/g, '&amp;')}" title="Archived copy of this page">(archived)</a>`;
  });
}

module.exports = { addArchivedLinks, archived };
