// Ask the Internet Archive's Wayback Machine to capture every page of the live
// site (from its sitemap), and with --media every image and PDF too.
//
//   pnpm run archive:capture                 pages captured more than 30 days ago
//   pnpm run archive:capture --media         pages, images and PDFs
//   pnpm run archive:capture --dry-run       list what would be captured
//
// With IA_ACCESS_KEY and IA_SECRET_KEY set (keys from
// https://archive.org/account/s3.php), it uses the Save Page Now API, which
// also captures each page's images and stylesheets. Without them it uses the
// anonymous form, which is slower and rate-limited. Either way, anything the
// Wayback Machine captured in the last 30 days is skipped.
const SITE = 'https://theobjectivists.org';
const MEDIA = 'https://media.theobjectivists.org';
const FRESH_DAYS = 30;

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const withMedia = args.has('--media');
const key = process.env.IA_ACCESS_KEY;
const secret = process.env.IA_SECRET_KEY;
const authenticated = Boolean(key && secret);
const pause = authenticated ? 6_000 : 15_000;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const headers = { 'User-Agent': 'theobjectivists-archive-capture' };

async function siteUrls() {
  const sitemap = await (await fetch(`${SITE}/sitemap.xml`, { headers })).text();
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (!urls.length) throw new Error('No URLs in the sitemap');
  return [`${SITE}/`, ...urls.filter((u) => u !== `${SITE}/`)];
}

async function mediaUrls() {
  const { default: manifest } = await import('../src/_data/media.json', { with: { type: 'json' } });
  return Object.keys(manifest).map(
    (k) => `${MEDIA}/${k.split('/').map(encodeURIComponent).join('/')}`
  );
}

/** The date of the Wayback Machine's latest capture of a URL, or undefined. */
async function lastCapture(url) {
  const query = new URLSearchParams({
    url,
    fl: 'timestamp',
    limit: '-1',
    filter: 'statuscode:200',
  });
  const response = await fetch(`https://web.archive.org/cdx/search/cdx?${query}`, { headers });
  if (!response.ok) return undefined;
  const ts = (await response.text()).trim().split('\n').at(-1);
  if (!/^\d{14}$/.test(ts)) return undefined;
  return new Date(`${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}T00:00:00Z`);
}

async function capture(url) {
  if (authenticated) {
    const response = await fetch('https://web.archive.org/save', {
      method: 'POST',
      headers: {
        ...headers,
        Accept: 'application/json',
        Authorization: `LOW ${key}:${secret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ url, if_not_archived_within: `${FRESH_DAYS}d` }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.status === 'error') {
      throw new Error(body.message ?? `HTTP ${response.status}`);
    }
    return body.job_id ? `queued (${body.job_id})` : (body.message ?? 'queued');
  }
  const response = await fetch(`https://web.archive.org/save/${url}`, {
    headers,
    redirect: 'manual',
  });
  if (response.status >= 400) throw new Error(`HTTP ${response.status}`);
  return 'saved';
}

const urls = [...(await siteUrls()), ...(withMedia ? await mediaUrls() : [])];
const cutoff = Date.now() - FRESH_DAYS * 864e5;
console.log(
  `${urls.length} URLs; ${authenticated ? 'Save Page Now API' : 'anonymous Save Page Now'}${dryRun ? ' (dry run)' : ''}`
);

let saved = 0;
let skipped = 0;
const failed = [];
for (const url of urls) {
  const last = await lastCapture(url);
  if (last && last.getTime() > cutoff) {
    skipped++;
    continue;
  }
  if (dryRun) {
    console.log(
      `would capture ${url}${last ? ` (last ${last.toISOString().slice(0, 10)})` : ' (never)'}`
    );
    continue;
  }
  for (let attempt = 1; ; attempt++) {
    try {
      console.log(`${await capture(url)}  ${url}`);
      saved++;
      break;
    } catch (error) {
      if (attempt === 3) {
        console.log(`FAILED  ${url}: ${error.message}`);
        failed.push(url);
        break;
      }
      await sleep(pause * 4 * attempt);
    }
  }
  await sleep(pause);
}

console.log(
  `Captured ${saved}, skipped ${skipped} captured in the last ${FRESH_DAYS} days, failed ${failed.length}.`
);
if (failed.length) process.exitCode = 1;
