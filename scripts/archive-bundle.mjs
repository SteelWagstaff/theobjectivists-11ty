// Package the built site and all of its media as one zip that works offline,
// for deposit in a long-term archive such as Zenodo.
//
//   pnpm run build && pnpm run archive:bundle
//
// The live site loads images and PDFs from media.theobjectivists.org, resized
// by Cloudflare. The bundle instead carries the originals under assets/images/
// and assets/pdfs/, and every page and stylesheet points at those copies, so
// it doesn't depend on Cloudflare or R2. Media comes from media/ (git-ignored)
// where present, and is downloaded from the media domain otherwise.
//
// Writes archive/theobjectivists-site-<date>.zip (git-ignored). Pages use
// root-relative links, so view the unzipped folder through a local web server
// (see the README written into the bundle), not by opening files directly.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const site = '_site';
const manifest = JSON.parse(await fs.readFile('src/_data/media.json', 'utf8'));
const date = new Date().toISOString().slice(0, 10);
const name = `theobjectivists-site-${date}`;
const work = path.join('archive', name);
const zipPath = path.join('archive', `${name}.zip`);

// A resized copy (cdn-cgi) or the original in R2, both rewritten to the bundled original.
const MEDIA_URL =
  /https:\/\/theobjectivists\.org\/cdn-cgi\/image\/[^/]+\/https:\/\/media\.theobjectivists\.org\/|https:\/\/media\.theobjectivists\.org\//g;

try {
  await fs.access(path.join(site, 'index.html'));
} catch {
  console.error('No built site in _site/. Run `pnpm run build` first.');
  process.exit(1);
}

await fs.rm(work, { recursive: true, force: true });
await fs.mkdir('archive', { recursive: true });
await fs.cp(site, work, { recursive: true });

// Media: every file in the manifest, from media/ or the media domain.
let copied = 0;
let downloaded = 0;
for (const key of Object.keys(manifest)) {
  const target = path.join(work, 'assets', key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  try {
    await fs.copyFile(path.join('media', key), target);
    copied++;
  } catch {
    const url = `https://media.theobjectivists.org/${key.split('/').map(encodeURIComponent).join('/')}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    await fs.writeFile(target, Buffer.from(await response.arrayBuffer()));
    downloaded++;
  }
}

// Point pages and stylesheets at the bundled media.
async function* files(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(p);
    else yield p;
  }
}
let rewritten = 0;
for await (const file of files(work)) {
  if (!/\.(html|css|xml)$/.test(file)) continue;
  const before = await fs.readFile(file, 'utf8');
  const after = before.replace(MEDIA_URL, '/assets/');
  if (after !== before) {
    await fs.writeFile(file, after);
    rewritten++;
  }
}

await fs.writeFile(
  path.join(work, 'README-ARCHIVE.txt'),
  `The "Objectivists" (https://theobjectivists.org), by Steel Wagstaff
Snapshot of the complete site, made ${date}.

This folder is the whole website: every page, with the original images and
PDFs in assets/images/ and assets/pdfs/. To browse it, start a local web
server in this folder and open http://localhost:8000/, for example:

    python3 -m http.server 8000

(Pages link to each other from the site root, so opening the HTML files
directly in a browser will break links and styles. Search needs the server.)

Text and original material by Steel Wagstaff are licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Louis Zukofsky materials are
copyright Musical Observations, Inc., used by permission; other quoted and
reproduced materials remain the property of their rights holders. Source code:
https://github.com/SteelWagstaff/theobjectivists-11ty
`
);

await fs.rm(zipPath, { force: true });
await run('zip', ['-q', '-r', '-X', path.resolve(zipPath), name], { cwd: 'archive' });
await fs.rm(work, { recursive: true });
const { size } = await fs.stat(zipPath);
console.log(
  `Wrote ${zipPath} (${(size / 1e6).toFixed(1)} MB): ${copied + downloaded} media files ` +
    `(${copied} from media/, ${downloaded} downloaded), ${rewritten} pages and stylesheets rewritten.`
);
