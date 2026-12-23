# The "Objectivists"

Source for [theobjectivists.org](https://theobjectivists.org), a digital humanities site about the "Objectivist" poets: Louis Zukofsky, Lorine Niedecker, George Oppen, William Carlos Williams, Basil Bunting, Carl Rakosi, and Charles Reznikoff.

The site was originally built in WordPress. It is now a static site built with [11ty](https://www.11ty.dev/) and served by Cloudflare Workers static assets.

## Commands

```bash
mise install           # install the Node and pnpm versions pinned in mise.toml
pnpm install
pnpm run dev           # local server with live reload at http://localhost:8080
pnpm run build         # build the site into _site/, with its search index
pnpm run format        # format code with oxfmt
pnpm run format:check  # check formatting without changing files (run in CI)
pnpm run check:links   # check internal links, images and redirects in _site/ (run after build)
pnpm run archive:bundle   # package the built site and its media as an offline zip, in archive/
pnpm run archive:capture  # ask the Wayback Machine to capture the live site (--media for images and PDFs)
```

[oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) formats the JavaScript, CSS, JSON, YAML and top-level Markdown. Content Markdown under `src/` is left alone, because reformatting the raw HTML in it could change how pages render.

Cloudflare builds the site with `pnpm run build`, deploys it with `pnpm exec wrangler deploy` (Wrangler is pinned in `package.json`), and serves `_site/` according to [wrangler.toml](wrangler.toml). GitHub Actions checks formatting, runs the build and checks internal links on every pull request to `dev`. Every Monday a separate workflow checks external links and keeps an issue labelled "broken links" up to date with any that fail. On the 3rd of each month another asks the Internet Archive to capture the site (see Citing and archiving). Dependabot opens weekly pull requests for npm updates and monthly ones for GitHub Actions.

### Changing the Node or pnpm version

[mise](https://mise.jdx.dev/) manages Node and pnpm, and [mise.toml](mise.toml) is the single source of truth. To change either, edit `node_version` or `pnpm_version` there and run `mise install`. A postinstall hook rewrites `packageManager` and `engines.node` in `package.json` and `.node-version`, which Cloudflare reads. Commit those files along with `mise.toml`.

## Layout

```
src/
├── index.md                 Homepage (uses layouts/home.njk)
├── pages/                   The four section essays, plus introduction, timelines, colophon
├── people/                  One biography per poet       → /people/<slug>/
├── writing/                 One bibliography per poet    → /writing/<name>s-writing/
├── scholarship/             Scholarship on each poet     → /scholarship/<name>-scholarship/
├── materials/               Archives and media per poet  → /materials/<name>-materials/
├── _data/
│   ├── site.json            Site URL and title
│   ├── poets.json           The seven poets; drives the homepage grids
│   ├── media.json           What is in the R2 media bucket, with image sizes
│   └── archived-links.json  Dead outside links → archived copies
├── _includes/layouts/       base, home, page, person, materials
├── _includes/partials/      cite.njk (Cite this page), meta.njk (citation and link-preview metadata)
├── assets/                  css/, fonts/, js/ and theme/ (copied as-is)
├── _redirects               Old WordPress and /assets/ URLs → new URLs (Cloudflare format)
├── _headers                 Browser caching rules (Cloudflare format)
├── 404.md                   Not-found page
├── favicon.ico              Site icon (with icon-192.png and apple-touch-icon.png in assets/theme/)
├── search.njk               Search page (Pagefind)
├── sitemap.njk, robots.njk
lib/media.js                 Rewrites media references to R2 and Cloudflare resizing; marks lightbox links
lib/archived-links.js        Adds "(archived)" links after dead outside links
scripts/                     upload-media.mjs, check-links.mjs, archive-bundle.mjs, archive-capture.mjs
CITATION.cff, .zenodo.json   How to cite the project; metadata for its Zenodo deposit
media/                       Local originals of images and PDFs (git-ignored; live in R2)
```

Each folder's `*.json` file sets the body class for the pages in it; each page sets its own `layout` and `permalink` in front matter.

## Writing content

Content is Markdown with raw HTML allowed.

- **Footnotes** use [markdown-it-footnote](https://github.com/markdown-it/markdown-it-footnote) syntax: `text.[^1]` in the body, and `[^1]: The note.` at the end of the file. Notes are rendered under a "Notes" heading automatically. Markdown (italics, links) works inside notes.
- **Headings** at levels 2–4 get an automatic `id` (for example `## Little Magazines` → `#little-magazines`), so sections can be linked and cited.
- **Images with captions** are written as HTML:

  ```html
  <figure class="alignright">
    <a href="/assets/images/file.jpg"
      ><img src="/assets/images/file.jpg" alt="Describe the image"
    /></a>
    <figcaption>Caption. Use <em>…</em> for titles, not underscores.</figcaption>
  </figure>
  ```

  Markdown is not processed inside HTML blocks, so use HTML for italics and links in captions.

- **Galleries**: wrap several `<figure>`s in `<div class="gallery">`.
- **Media files** are linked as `/assets/images/<file>` and `/assets/pdfs/<file>`; the build points those at R2 (see Media below).

## Media

Images and PDFs live in the R2 bucket `theobjectivists-media`, served at `https://media.theobjectivists.org` as `images/<file>` and `pdfs/<file>`. They are not in the repo.

- **Content keeps its old paths.** Write `/assets/images/<file>` and `/assets/pdfs/<file>` as before. At build time [lib/media.js](lib/media.js) rewrites them: links go to the file in R2, and every `<img>` gets `width`, `height`, lazy loading and a `srcset` of 320, 640 and 1280px versions.
- **Cloudflare resizes on request.** Those versions are [Image Transformations](https://developers.cloudflare.com/images/transform-images/) URLs on the site's zone (`/cdn-cgi/image/…`), served as AVIF or WebP per browser. Nothing is generated or stored at build time. Each image and width counts once against the free monthly allowance of 5,000 unique transformations; the site uses about 800. Image Transformations must stay enabled for theobjectivists.org.
- **Homepage card images** are CSS backgrounds in [style.css](src/assets/css/style.css) and use the same resizing URLs, at 640px.
- **Adding or replacing media**: put the file in `media/images/` or `media/pdfs/` (git-ignored), refer to it by its `/assets/…` path, and run `pnpm run media:upload`. It uploads files the media domain doesn't already serve, and records each image's dimensions in `src/_data/media.json`; commit that file. It needs a Wrangler sign-in (`pnpm exec wrangler login`). To replace a file under the same name, delete it from the bucket first, or give the new version a new name.
- **The link check** (`pnpm run check:links`, also in CI) fails if a page refers to media that is not in `src/_data/media.json`.
- **sharp** reads image dimensions for the manifest. It needs its install script, so it is listed under `allowBuilds` in [pnpm-workspace.yaml](pnpm-workspace.yaml).
- **Lightbox**: every link to a site image opens it in [PhotoSwipe](https://photoswipe.com/), which can zoom to the full-resolution scan. The build marks those links with `data-pswp-*` attributes and a `srcset` running up to the original (lib/media.js). It also wraps an unlinked image in such a link if its original is at least 600px wide, and adds PhotoSwipe's files only to pages that have one. All the images on a page form one gallery. Captions come from the `<figcaption>`, or from the title in a list entry. [src/assets/js/lightbox.js](src/assets/js/lightbox.js) starts PhotoSwipe. PhotoSwipe itself is copied from `node_modules` into `/assets/vendor/photoswipe-<version>/` at build time. Without JavaScript the links open the original file.
- **Caching**: R2 objects are uploaded with a one-week `Cache-Control`. [src/_headers](src/_headers) caches the stylesheet for a year (its URL carries a `?v=` content hash), along with the fonts and PhotoSwipe.

## Search

[Pagefind](https://pagefind.app/) indexes the built site after every build, including `pnpm run dev` (see `eleventy.after` in [.eleventy.js](.eleventy.js)), and writes the index to `_site/pagefind/`. It indexes only the `<main>` of each page. A page with `searchable: false` in its front matter, such as the 404 and search pages, is left out. The header search box is a plain form that submits to `/search/?q=…`, where [src/search.njk](src/search.njk) loads Pagefind's UI.

## Fonts

The headings, body text and block quotes use Brandon Grotesque, Calluna and Prenton from an Adobe Fonts kit (`use.typekit.net/kxz8epr.css`, in [base.njk](src/_includes/layouts/base.njk)). The kit depends on an active Adobe subscription. Each font stack also names an openly licensed fallback, self-hosted in [src/assets/fonts/](src/assets/fonts/) with its license: Jost, Crimson Pro and Lato (SIL OFL 1.1, from [Fontsource](https://fontsource.org/)). Browsers download a fallback only if the kit fails to load, or for a character the kit lacks. `size-adjust` in each `@font-face` rule matches the fallback's width to the original's, so pages keep roughly the same layout. The site icon's "O" is set in Jost, white on the header's gray (#555).

- **Embeds** (`<iframe>`) should have `loading="lazy"` and a descriptive `title`.

## Citing and archiving

- **Cite this page.** Every dated page except the homepage and colophon ends with MLA, Chicago and APA citations. They're built from the page's `title` and `date` and from `author` in [site.json](src/_data/site.json). A page with `citable: false` in its front matter gets none. The same pages carry `citation_*`, Dublin Core, Open Graph and schema.org metadata ([partials/meta.njk](src/_includes/partials/meta.njk)), which Zotero, Google Scholar and link previews read.
- **The whole project** is described in [CITATION.cff](CITATION.cff) (GitHub's "Cite this repository") and [.zenodo.json](.zenodo.json). Once it has a DOI, put it in `doi` in site.json and in CITATION.cff. Each page's citation block then also shows how to cite the project.
- **A DOI from Zenodo.** Run `pnpm run build && pnpm run archive:bundle`. It writes `archive/theobjectivists-site-<date>.zip`: every page with the original images and PDFs, all pointing at the bundled copies, so the site works offline without Cloudflare or R2. Upload the zip to [Zenodo](https://zenodo.org/uploads/new) with the metadata from `.zenodo.json`, and publish. For a later snapshot, use "New version" on the same record, so the project keeps one DOI that always resolves to the latest version.
- **The Wayback Machine.** `pnpm run archive:capture` asks the Internet Archive to capture every page in the sitemap, skipping pages captured in the last 30 days. Add `--media` to capture every image and PDF too. The monthly [archive workflow](.github/workflows/archive.yml) does the same. Give the repository the secrets `IA_ACCESS_KEY` and `IA_SECRET_KEY` (from [archive.org/account/s3.php](https://archive.org/account/s3.php)) so it can use the Save Page Now API, which also captures each page's images. Without them it uses the slower anonymous form.
- **Dead outside links.** When the weekly link check reports a link that has died, find a good capture in the [Wayback Machine](https://web.archive.org/) from before it broke, and add `"<link as written>": "<archived URL>"` to [archived-links.json](src/_data/archived-links.json). The build adds "(archived)" after every link to it. If the original site comes back, delete the entry. If it has moved, update the link in the content instead.

## Redirects

[src/_redirects](src/_redirects) maps every URL the WordPress site used (pages, attachment pages, and `/wp-content/uploads/…` media, including resized variants) to its new location. Static rules must come before splat (`*`) rules. Cloudflare allows 2,000 static and 100 dynamic rules.

## Known gaps

- Some biography sections (notably Lorine Niedecker's) are headings without text yet.
