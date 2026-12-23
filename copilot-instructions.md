---
title: Copilot / Agent Instructions
---

# The "Objectivists": agent instructions

A digital humanities site about the "Objectivist" poets (Zukofsky, Niedecker, Oppen, Williams, Bunting, Rakosi, Reznikoff), built with 11ty 3 and served from Cloudflare Workers static assets. See [README.md](README.md) for the folder layout, content conventions, and redirects.

## Working on the site

- Run `mise install` to get the Node and pnpm versions pinned in `mise.toml`; never edit `.node-version`, `packageManager` or `engines.node` by hand. Use pnpm, not npm.
- Run `pnpm run format` before committing; CI fails if `pnpm run format:check` does.
- `pnpm run dev` serves the site at http://localhost:8080; `pnpm run build` writes `_site/`. Always run a build before opening a PR.
- The default branch is `dev`. Work on a feature branch and open a PR.
- Content is Markdown with raw HTML. Markdown is **not** processed inside HTML blocks (`<figure>`, `<div>`, etc.), so use `<em>` and `<a>` there.
- Footnotes use `[^n]` references and `[^n]: …` definitions at the end of the file. Do not hand-write `<sup>` footnote markup; reading.js turns the notes into margin notes and popups.
- A page's contents list is built from its h2–h5 headings (four or more), so give long pages real headings rather than bold paragraphs.
- Images and PDFs live in R2 (media.theobjectivists.org), not the repo. Refer to them as `/assets/images/<file>` or `/assets/pdfs/<file>`; the build rewrites those (`lib/media.js`). Never link to `theobjectivists.org/wp-content/…`; that WordPress site no longer exists.
- When a page URL changes, add a 301 rule to `src/_redirects` above the splat rules.
- Give every image meaningful alt text, and cite the holding archive in captions for archival items.
- The seven poets' names, dates, URL slugs and homepage card images live in `src/_data/poets.json`; don't repeat them in front matter or CSS. A page's layout and tags come from its folder's `*.json` file, and its URL from its path.
- The four sections' titles, URLs and homepage settings live in `src/_data/sections.json`, and their colours in the `.section-<key>` rules in `style.css`. Style section-coloured elements with the `--section-*` variables, not a rule per section.
- Links to images open in the PhotoSwipe lightbox automatically; don't add lightbox markup by hand. A page that shouldn't appear in search results sets `searchable: false` in its front matter.
- Prefer `https://` for outside links. Keep `http://` only where the site doesn't serve HTTPS. Don't delete a dead outside link: add an archived copy for it to `src/_data/archived-links.json`.
- Every dated page gets a "Cite this page" block; set `citable: false` in front matter for pages that shouldn't be cited.
- New media goes in the git-ignored `media/images/` or `media/pdfs/`; run `pnpm run media:upload` and commit the updated `src/_data/media.json`. `pnpm run check:links` fails on media missing from that manifest.
- Give every `<iframe>` `loading="lazy"` and a descriptive `title`.
