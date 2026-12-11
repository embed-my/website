# The EmbedMy Lesson server

The app server of [`@missing-elements/h5p-mcp-app`](https://github.com/missing-elements/h5p-toolkit/tree/main/packages/mcp-app)
as a Cloudflare Worker, at `https://mcp.embed-my.org/mcp`. It names itself EmbedMy Lesson, its card
frames the play page it serves itself, at `/h5p/play/`, and a chat with no card is sent to the
build page it serves beside it, at `/h5p/build/`. The card names `https://mcp.embed-my.org` as its own
origin, which ChatGPT asks for to submit an app ([`src/options.mjs`](src/options.mjs)); Claude's is
computed from the address it calls, the connector's. It is built from the published
packages, pinned exactly in `package.json`; a release of them moves the pin, then the Worker is
deployed again.

- **Hosted at an address of ours.** `mcp.embed-my.org` is one line of `wrangler.jsonc`, since the
  domain's zone is on the same account. The free plan gives 100,000 requests a day for the whole
  account, until midnight UTC; over it, the address answers no call until the reset. Nothing on
  another host is touched: the site stays up.
- **The server's files ride in the Worker.** `createApp()` takes what `import.meta` cannot find in a
  bundle: `version`, `card`, `references` and `libraries`. The library pack's parts, the h5p-author
  skill (its `references/`, with `SKILL.md` and `LICENSE` beside it) and the card are gathered into
  `staged/` by `scripts/stage.mjs` and carried as modules (`find_additional_modules`), which the
  Worker's file system shows under `/bundle` (`nodejs_compat`). About 15 MB, as `pnpm stage` prints, of
  the 64 MiB a Worker may be. Modules, not static assets: nothing of them is served.
- **The play page is served beside the code, as static assets.** `scripts/stage.mjs` gathers the
  package's ready-built `dist/` into `assets/h5p/`: the play page, the build page beside it (where a
  chat with no card sends the person, and the play page's "Open in the build page"), and the `assets/` they share. With them goes what is in `public/`: its `_headers`
  keeps the hashed files in the browser. Cloudflare answers a request for an asset before the
  Worker is asked, free of the plan's request count, and the Worker has no binding to read them.
  So the card and its page are one release, deployed together.
- **A file for the domain's check goes in `public/`.** At submission ChatGPT asks for a token at
  `/.well-known/openai-apps-challenge`: put it at `public/.well-known/openai-apps-challenge`, as
  plain text, and deploy.
- **It writes no log of a call and has nowhere to keep one.** `observability.enabled` is `false`,
  which switches off Workers Logs; no store is bound to it, and the form's message is mailed on: the
  Worker keeps no copy; it has one address, no `workers.dev`
  name and no preview addresses. What Cloudflare counts for any Worker, the requests, their
  statuses, the CPU time, is outside that setting: the privacy page says so.
- **The feedback form is its own pages and one address.** `public/feedback/` holds the form and its
  two answers; `POST /feedback/send` reaches the Worker, which checks the message and mails it
  ([`src/feedback.mjs`](src/feedback.mjs)), then sends the browser on to `sent/` or `failed/`. The
  mail goes through the domain's Email Routing, from `feedback@embed-my.org` to the one mailbox
  `wrangler.jsonc` binds, which has to be a verified destination address of the account. A field no
  person sees stops a script that fills every field, and a limit of about five a minute for
  one Cloudflare location, which counts loosely, keeps the mailbox from a flood. `public/h5p/host.json` names the form to the
  play page, which links it once the pinned h5p-mcp-app is a release that reads that file
  (h5p-toolkit#390).
- **Tested in the Workers runtime.** `tests/worker.test.ts` has wrangler bundle the Worker and start
  it on this computer, and holds each answer to the server's on Node with the same options, word for
  word, and the config to its logs off, no store and one address.
- **The free plan's CPU.** 10 ms a request, with leeway for an overrun now and then; a check took 14
  to 22 ms a call on a laptop in the local runtime (2026-11-24). If it does not hold: Workers Paid,
  $5 a month, with a cap under Billing → Spend Management.

## Deploy

No token of the account is in this repository or in GitHub: someone signed in deploys it.

```sh
cd worker
pnpm install
pnpm exec wrangler login --use-keyring   # once per computer; the token stays in the Keychain
pnpm exec wrangler email routing addresses list   # the feedback form's mailbox must be listed, and verified
pnpm test                                # the Worker in the Workers runtime, against the server on Node
pnpm run deploy                          # gathers staged/ and assets/, then uploads the Worker h5p-mcp (plain pnpm deploy is pnpm's own command)
curl https://mcp.embed-my.org/           # one line of text answers
curl -I https://mcp.embed-my.org/h5p/play/   # the play page: 200, text/html
curl -I https://mcp.embed-my.org/feedback/   # the feedback form: 200; then send one message from it
```

Metrics: Dashboard → Workers & Pages → h5p-mcp. "Exceeded CPU Time Limits" under Invocation
Statuses means a call needed more than the free plan's 10 ms. `pnpm exec wrangler tail` shows calls
as they come and stores nothing. `pnpm exec wrangler rollback` goes back to the previous version.
