# The "Objectivists"

Source for [theobjectivists.org](https://theobjectivists.org), a digital humanities site about the "Objectivist" poets: Louis Zukofsky, Lorine Niedecker, George Oppen, William Carlos Williams, Basil Bunting, Carl Rakosi, and Charles Reznikoff.

The site was originally built in WordPress. It is now a static site built with [11ty](https://www.11ty.dev/) and served by Cloudflare Workers static assets.

## Commands

```bash
mise install           # install the Node and pnpm versions pinned in mise.toml
pnpm install
pnpm run dev           # local server with live reload at http://localhost:8080
pnpm run build         # build the site into _site/
pnpm run format        # format code with oxfmt
pnpm run format:check  # check formatting without changing files (run in CI)
pnpm run check:links   # check internal links, images and redirects in _site/ (run after build)
```

[oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) formats the JavaScript, CSS, JSON, YAML and top-level Markdown. Content Markdown under `src/` is left alone, because reformatting the raw HTML in it could change how pages render.

Cloudflare builds the site with `pnpm run build`, deploys it with `pnpm exec wrangler deploy` (Wrangler is pinned in `package.json`), and serves `_site/` according to [wrangler.toml](wrangler.toml). GitHub Actions checks formatting, runs the build and checks internal links on every pull request to `dev`. Every Monday a separate workflow checks external links and keeps an issue labelled "broken links" up to date with any that fail. Dependabot opens weekly pull requests for npm updates and monthly ones for GitHub Actions.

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
│   └── media.json           What is in the R2 media bucket, with image sizes
├── _includes/layouts/       base, home, page, person, materials
├── assets/                  css/ and theme/ (copied as-is)
├── _redirects               Old WordPress and /assets/ URLs → new URLs (Cloudflare format)
├── _headers                 Browser caching rules (Cloudflare format)
├── 404.md                   Not-found page
├── sitemap.njk, robots.njk
lib/media.js                 Rewrites media references to R2 and Cloudflare resizing
scripts/                     upload-media.mjs (media:upload), check-links.mjs (check:links)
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
- **Caching**: R2 objects are uploaded with a one-week `Cache-Control`. [src/_headers](src/_headers) caches the stylesheet for a year (its URL carries a `?v=` content hash).
- **Embeds** (`<iframe>`) should have `loading="lazy"` and a descriptive `title`.

## Redirects

[src/_redirects](src/_redirects) maps every URL the WordPress site used (pages, attachment pages, and `/wp-content/uploads/…` media, including resized variants) to its new location. Static rules must come before splat (`*`) rules. Cloudflare allows 2,000 static and 100 dynamic rules.

## Known gaps

- Some biography sections (notably Lorine Niedecker's) are headings without text yet.
