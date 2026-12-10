# embed-my.org

The site of Embed My, at <https://embed-my.org>: a hub for apps that make and play H5P activities
with no H5P server, built on Missing Elements' open-source [player and tools](https://github.com/missing-elements/h5p-toolkit).
The first app is **EmbedMy Lesson**, a connector (an MCP server) for chat apps: a chat adds
`https://mcp.embed-my.org/mcp` in its settings, with no sign-in. Its card has played in ChatGPT,
Claude and Grok (first seen 2026-11-25). This repository holds its pages and, in [`worker/`](worker/),
its server.

## What it serves

| Path | What it is | Source |
| --- | --- | --- |
| `/` | The apps and the player they are built on | [src/index.njk](src/index.njk); the lists are in [src/_data/site.js](src/_data/site.js) |
| `/h5p/play/` | Where the play page was: a link someone kept is sent on to the server's page, `https://mcp.embed-my.org/h5p/play/`, with what it carried. No page links to it | [src/h5p/play/](src/h5p/play/) |
| `/privacy/`, `/terms/`, `/support/` | The privacy policy, the terms and the support page of the site and of EmbedMy Lesson, which OpenAI's listing asks for. Not legal advice: a lawyer is to confirm the policy and the terms before the app is submitted | [src/privacy/](src/privacy/), [src/terms/](src/terms/), [src/support/](src/support/) |

The play page EmbedMy Lesson's card frames is the server's own, from `@missing-elements/h5p-mcp-app`:
[worker/](worker/) serves it at `https://mcp.embed-my.org/h5p/play/`. The build page its "Open in
the build page" links to is missing-elements.github.io's, where the guides, the h5p-author skill and
its bundles are too.

## Develop

Needs Node 22.12 or later and pnpm.

```bash
pnpm install
pnpm dev        # Eleventy's server, http://localhost:8080
pnpm build      # Eleventy writes _site/
```

## How it is built and deployed

- **Eleventy** writes the pages from `src/` into `_site/`, with `public/CNAME`, which keeps the
  custom domain. They ship no framework: their one script is the theme toggle
  ([src/assets/site.js](src/assets/site.js)).
- A push to `main` deploys through [deploy.yml](.github/workflows/deploy.yml); a pull request is
  built by it too.
- **The server** in `worker/` is deployed by hand: [worker/README.md](worker/README.md).

## What it pins

The server runs published releases, pinned exactly in `worker/package.json`:
`@missing-elements/h5p-mcp-app`, `h5p-author` and `h5p-libraries`. To move a pin, change its
version, run `pnpm install` and `pnpm test` in `worker/`, and commit the lockfile with it.
Dependabot takes a new `@missing-elements` release the day it comes out, where it holds other
packages back three days ([.github/dependabot.yml](.github/dependabot.yml)).

## Licence

MIT. The H5P runtime the server's play page loads is GPL-3.0 and each H5P library keeps its own
licence; their texts are served beside them, as the page's `NOTICE.txt` lists. The content types'
icons on the home page are their libraries' own, each under its library's licence
([src/assets/types/NOTICE.txt](src/assets/types/NOTICE.txt)). H5P is a registered trademark of H5P Group AS;
Embed My is not affiliated with H5P Group.
