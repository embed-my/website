# embed-my.org

**EmbedMy Lesson** makes interactive H5P activities in an AI chat. Describe a lesson in ChatGPT,
Claude or Grok, and the reply plays a quiz, an interactive video or another of 55 H5P content
types, with a `.h5p` file to download for Moodle or any other H5P site. It also changes an
`.h5p` file you attach. It is free, has no sign-in, and keeps nothing.

- **In ChatGPT:** add it from [its page there](https://chatgpt.com/plugins/plugin_asdk_app_6b169c1925188191a988533a39b4f51e),
  which lists it since 2026-12-10.
- **In another chat app:** add it as a connector (an MCP server) by its address,
  `https://mcp.embed-my.org/mcp`.
- **See it first:** <https://embed-my.org> has a demo and requests to copy.

This repository holds the site of Embed My, at <https://embed-my.org>, and, in [`worker/`](worker/),
the app's server. Both are built on Missing Elements' open-source
[H5P Toolkit](https://github.com/missing-elements/h5p-toolkit). The app's card has played in
ChatGPT, Claude and Grok (first seen 2026-11-25).

## What it serves

| Path | What it is | Source |
| --- | --- | --- |
| `/` | EmbedMy Lesson's landing page: what it makes, how to add it, and the toolkit it is built on | [src/index.njk](src/index.njk); the lists are in [src/_data/site.js](src/_data/site.js) |
| `/h5p/play/` | Where the play page was: a link someone kept is sent on to the server's page, `https://mcp.embed-my.org/h5p/play/`, with what it carried. No page links to it | [src/h5p/play/](src/h5p/play/) |
| `/prompt/` | For a chat that takes no connector, or one a person may not add a connector to: a text goes to the chat with instructions, as one message to copy, and the chat's answer goes to the build page in a link. Quizzes only. The example source it shows the chat is checked against the pinned app by the Worker's tests | [src/prompt/](src/prompt/), [src/_data/prompt.js](src/_data/prompt.js), [src/assets/prompt.js](src/assets/prompt.js) |
| `/translate-h5p/`, `/add-questions-to-h5p/` | How to change an `.h5p` file a person has, for the two changes people look for: the request to copy, the steps in the chat, and what stops it. The steps and the limits are the pinned app's and are shared by both pages | [src/translate-h5p/](src/translate-h5p/), [src/add-questions-to-h5p/](src/add-questions-to-h5p/), [src/_includes/change-steps.njk](src/_includes/change-steps.njk), [src/_includes/change-limits.njk](src/_includes/change-limits.njk) |
| `/privacy/`, `/terms/`, `/support/` | The privacy policy, the terms and the support page of the site and of EmbedMy Lesson, which OpenAI's listing asks for. Not legal advice: a lawyer is to confirm the policy and the terms before the app is submitted | [src/privacy/](src/privacy/), [src/terms/](src/terms/), [src/support/](src/support/) |

The play page EmbedMy Lesson's card frames is the server's own, from `@missing-elements/h5p-mcp-app`:
[worker/](worker/) serves it at `https://mcp.embed-my.org/h5p/play/`. The build page beside it, at
`https://mcp.embed-my.org/h5p/build/`, is the server's own too: a chat with no card sends the person
there, and the play page's "Open in the build page" opens it.

## Develop

Needs Node 22.12 or later and pnpm.

```bash
pnpm install
pnpm dev        # Eleventy's server, http://localhost:8080
pnpm build      # Eleventy writes _site/
```

## How it is built and deployed

- **Eleventy** writes the pages from `src/` into `_site/`, with `public/CNAME`, which keeps the
  custom domain. They ship no framework: one script of their own
  ([src/assets/site.js](src/assets/site.js): the theme switch, the copy buttons and the button
  that stops the moving list), on the prompt page its own beside it, and on the home page
  Video.js for the demo, bundled at build ([eleventy.config.js](eleventy.config.js)).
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
