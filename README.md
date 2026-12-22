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
│   └── poets.json           The seven poets; drives the homepage grids
├── _includes/layouts/       base, home, page, person, materials
├── assets/                  css/, images/, pdfs/ (copied as-is)
├── _redirects               Old WordPress URLs → new URLs (Cloudflare format)
├── _headers                 Browser caching rules (Cloudflare format)
├── 404.md                   Not-found page
├── sitemap.njk, robots.njk
scripts/card-images.mjs      Makes WebP copies of the homepage card images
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
- **Media files** go in `src/assets/images/` or `src/assets/pdfs/` and are linked as `/assets/images/…` and `/assets/pdfs/…`.

## Images and performance

- **Content images are optimized at build time.** Every `<img>` that points at a local file is resized by [@11ty/eleventy-img](https://www.11ty.dev/docs/plugins/image/) into several widths, served as WebP with a JPEG/PNG fallback, and given `width`, `height`, `loading="lazy"` and a `srcset`. Output goes to `_site/img/`. Keep linking to the original in `/assets/images/` (as figures do with `<a href>`) so readers can open the full-resolution scan.
- **Homepage card images** are CSS backgrounds, so the plugin doesn't see them. After adding or replacing one, run `pnpm run card-images`: it writes a WebP copy (max 640px) to `src/assets/images/cards/` and points `style.css` at it.
- **sharp** (the image library) needs its install script, so it is listed under `allowBuilds` in [pnpm-workspace.yaml](pnpm-workspace.yaml); without that, pnpm refuses to install it.
- **Caching** is set in [src/_headers](src/_headers). Resized images and the stylesheet are cached for a year: image file names are content hashes, and the stylesheet URL carries a `?v=` content hash. Original images and PDFs are cached for a week.
- **Embeds** (`<iframe>`) should have `loading="lazy"` and a descriptive `title`.

## Redirects

[src/_redirects](src/_redirects) maps every URL the WordPress site used (pages, attachment pages, and `/wp-content/uploads/…` media, including resized variants) to its new location. Static rules must come before splat (`*`) rules. Cloudflare allows 2,000 static and 100 dynamic rules.

## Known gaps

- Some images from the WordPress site are not yet in `src/assets/images/`; links to them are already in place, so adding the files with the same names fixes them.
- Some biography sections (notably Lorine Niedecker's) are headings without text yet.
