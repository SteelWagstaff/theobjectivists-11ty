---
title: Copilot / Agent Instructions
---

# The "Objectivists": agent instructions

A digital humanities site about the "Objectivist" poets (Zukofsky, Niedecker, Oppen, Williams, Bunting, Rakosi, Reznikoff), built with 11ty 3 and served from Cloudflare Workers static assets. See [README.md](README.md) for the folder layout, content conventions, and redirects.

## Working on the site

- Run `mise install` to get the Node version pinned in `mise.toml`; never edit `.node-version` or `engines.node` by hand.
- Run `npm run format` before committing; CI fails if `npm run format:check` does.
- `npm run dev` serves the site at http://localhost:8080; `npm run build` writes `_site/`. Always run a build before opening a PR.
- The default branch is `dev`. Work on a feature branch and open a PR.
- Content is Markdown with raw HTML. Markdown is **not** processed inside HTML blocks (`<figure>`, `<div>`, etc.), so use `<em>` and `<a>` there.
- Footnotes use `[^n]` references and `[^n]: …` definitions at the end of the file. Do not hand-write `<sup>` footnote markup.
- Media lives in `src/assets/images/` and `src/assets/pdfs/`. Never link to `theobjectivists.org/wp-content/…`; that WordPress site no longer exists.
- When a page URL changes, add a 301 rule to `src/_redirects` above the splat rules.
- Give every image meaningful alt text, and cite the holding archive in captions for archival items.
- The seven poets' names, dates, and URL slugs live in `src/_data/poets.json`.
