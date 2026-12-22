// Upload site media to the R2 bucket served at media.theobjectivists.org, and
// record what is there in src/_data/media.json.
//
//   pnpm run media:upload            upload files the media domain doesn't serve yet
//   pnpm run media:upload --dry-run  list what would be uploaded
//
// Originals live in media/images/ and media/pdfs/ (git-ignored). The manifest
// stores each image's width and height, so the build can size <img> tags and
// the link check can confirm every media reference exists, without the files.
//
// Needs a Wrangler sign-in (`pnpm exec wrangler login`) or CLOUDFLARE_API_TOKEN.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const bucket = process.env.MEDIA_BUCKET ?? 'theobjectivists-media';
const mediaOrigin = (process.env.MEDIA_ORIGIN ?? 'https://media.theobjectivists.org').replace(
  /\/+$/,
  ''
);
const localRoot = 'media';
const folders = ['images', 'pdfs'];
const manifestPath = 'src/_data/media.json';
const dryRun = process.argv.includes('--dry-run');
const concurrency = 6;

const contentTypes = {
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

async function listFiles(folder) {
  const entries = await fs
    .readdir(path.join(localRoot, folder), { withFileTypes: true })
    .catch(() => []);
  return entries
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => ({
      file: path.join(localRoot, folder, entry.name),
      key: `${folder}/${entry.name}`,
    }));
}

async function isPublished(key) {
  try {
    const url = `${mediaOrigin}/${key.split('/').map(encodeURIComponent).join('/')}`;
    return (await fetch(url, { method: 'HEAD' })).ok;
  } catch {
    return false;
  }
}

async function upload({ file, key }) {
  await run(
    'pnpm',
    [
      'exec',
      'wrangler',
      'r2',
      'object',
      'put',
      `${bucket}/${key}`,
      '--remote',
      '--file',
      file,
      '--content-type',
      contentTypes[path.extname(key).toLowerCase()] ?? 'application/octet-stream',
      '--cache-control',
      'public, max-age=604800, stale-while-revalidate=2592000',
    ],
    { env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } }
  );
}

const files = (await Promise.all(folders.map(listFiles))).flat();
if (files.length === 0) {
  console.error(`No files in ${localRoot}/images or ${localRoot}/pdfs.`);
  process.exit(1);
}

// Update the manifest from the local files, keeping entries for files that are
// in R2 but not on this machine.
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8').catch(() => '{}'));
for (const { file, key } of files) {
  if (key.startsWith('images/')) {
    const { width, height } = await sharp(file).metadata();
    manifest[key] = { width, height };
  } else {
    manifest[key] = { bytes: (await fs.stat(file)).size };
  }
}
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
if (!dryRun) await fs.writeFile(manifestPath, `${JSON.stringify(sorted, null, 2)}\n`);

let uploaded = 0;
let present = 0;
const failures = [];
const queue = [...files];

async function worker() {
  for (let item = queue.shift(); item; item = queue.shift()) {
    try {
      if (await isPublished(item.key)) {
        present += 1;
        continue;
      }
      if (dryRun) console.log(`would upload ${item.key}`);
      else await upload(item);
      uploaded += 1;
      if (!dryRun && uploaded % 50 === 0) console.log(`  ${uploaded} uploaded…`);
    } catch (error) {
      failures.push(`${item.key}: ${error.stderr?.trim() || error.message}`);
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, worker));

console.log(
  `Media upload ${dryRun ? '(dry run) ' : ''}complete: ${uploaded} ${dryRun ? 'to upload' : 'uploaded'}, ${present} already published, ${failures.length} failed.`
);
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
