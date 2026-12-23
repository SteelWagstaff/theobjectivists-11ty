// Check the built site for broken internal references. Run after a build:
//   pnpm run build && pnpm run check:links
//
// Checks, in every page of _site/:
//   - href and src that point at this site, including #anchors
//   - every srcset entry
//   - url(...) references in the stylesheet and in style attributes
//   - _redirects targets that are paths on this site
//   - media in R2 (media.theobjectivists.org, directly or through Cloudflare
//     resizing): the file must be listed in src/_data/media.json
// Other external links are not checked here; see the weekly external link
// check in .github/workflows/links.yml.
import fs from 'node:fs';
import path from 'node:path';

const MEDIA_ORIGIN = 'https://media.theobjectivists.org/';
const manifest = JSON.parse(fs.readFileSync('src/_data/media.json', 'utf8'));

const site = path.resolve(process.argv[2] ?? '_site');
const problems = [];
let checked = 0;

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(site);
const pages = files.filter((file) => file.endsWith('.html'));

// Resolve a site path (e.g. /people/x/) to the file Cloudflare would serve.
function resolveTarget(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  const full = path.join(site, decoded);
  if (!full.startsWith(site)) return null;
  for (const candidate of [full, path.join(full, 'index.html'), `${full}.html`]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

const idCache = new Map();
function idsIn(file) {
  if (!idCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idCache.set(file, new Set([...html.matchAll(/\b(?:id|name)="([^"]+)"/g)].map((m) => m[1])));
  }
  return idCache.get(file);
}

// A media URL, possibly wrapped in /cdn-cgi/image/<options>/, must be in the manifest.
function checkMedia(from, ref) {
  const at = ref.indexOf(MEDIA_ORIGIN);
  if (at === -1) return false;
  checked += 1;
  const rawKey = ref.slice(at + MEDIA_ORIGIN.length).split(/[?#]/, 1)[0];
  let key = rawKey;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    // keep the raw key
  }
  if (!(key in manifest)) problems.push(`${from}: not in R2 (src/_data/media.json): ${ref}`);
  return true;
}

function check(from, ref) {
  if (ref && checkMedia(path.relative(site, from), ref)) return;
  if (!ref || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(ref)) return; // external, mailto:, data:
  checked += 1;
  const [beforeHash, hash] = ref.split('#', 2);
  const [pathPart] = beforeHash.split('?', 1);
  let target;
  if (pathPart === '') {
    target = from;
  } else {
    const absolute = pathPart.startsWith('/')
      ? pathPart
      : path.posix.join(path.posix.dirname(`/${path.relative(site, from)}`), pathPart);
    target = resolveTarget(absolute);
    if (!target) {
      problems.push(`${path.relative(site, from)}: missing ${ref}`);
      return;
    }
  }
  if (hash && target.endsWith('.html') && !idsIn(target).has(decodeURIComponent(hash))) {
    problems.push(`${path.relative(site, from)}: no #${hash} in ${ref}`);
  }
}

function checkCssUrls(from, text) {
  for (const [, ref] of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) check(from, ref);
}

for (const page of pages) {
  const html = fs.readFileSync(page, 'utf8');
  for (const [, ref] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) check(page, ref);
  for (const [, set] of html.matchAll(/\ssrcset="([^"]*)"/g)) {
    for (const candidate of set.split(/,\s+/)) check(page, candidate.trim().split(/\s+/)[0]);
  }
  for (const [, style] of html.matchAll(/\sstyle="([^"]*)"/g)) checkCssUrls(page, style);
}

for (const css of files.filter((file) => file.endsWith('.css'))) {
  checkCssUrls(css, fs.readFileSync(css, 'utf8'));
}

const redirects = path.join(site, '_redirects');
if (fs.existsSync(redirects)) {
  for (const line of fs.readFileSync(redirects, 'utf8').split('\n')) {
    const [from, to] = line.trim().split(/\s+/);
    // Skip comments and rules whose target uses a placeholder (:splat, :file, …).
    if (!from || from.startsWith('#') || !to || /\/:[a-z]+/i.test(to.replace(/^[a-z]+:\/\//i, '')))
      continue;
    if (checkMedia('_redirects', to)) continue;
    if (to.startsWith('/')) {
      checked += 1;
      if (!resolveTarget(to.split(/[?#]/, 1)[0]))
        problems.push(`_redirects: ${from} -> missing ${to}`);
    }
  }
}

console.log(`Checked ${checked} internal references in ${pages.length} pages.`);
if (problems.length) {
  console.error(`${problems.length} broken:\n${problems.join('\n')}`);
  process.exitCode = 1;
}
