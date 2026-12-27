# The EmbedMy Lesson server

The app server of [`@missing-elements/h5p-mcp-app`](https://github.com/missing-elements/h5p-toolkit/tree/main/packages/mcp-app)
as a Cloudflare Worker, at `https://mcp.embed-my.org/mcp`. It names itself EmbedMy Lesson, its card
frames the play page it serves itself, at `/h5p/play/`, and a chat with no card is sent to the
build page it serves beside it, at `/h5p/build/`. The card names `https://mcp.embed-my.org` as its own
origin, which ChatGPT asks for to submit an app ([`src/options.mjs`](src/options.mjs)); Claude's is
computed from the address it calls, the connector's. It is built from the published
packages, pinned exactly in `package.json`; a release of them moves the pin, then the Worker is
deployed again ([A release of the packages](#a-release-of-the-packages)).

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
- **An earlier release's files stay served.** A page opened before a release asks for its own
  release's files after it: a library's part, a script, its Service Worker. Each is named by its
  hash, so `scripts/stage.mjs` puts the earlier releases' files beside the current one's and none
  takes another's place: 66 files for 0.5.5, 0.5.6, 0.6.1, 0.7.0, 0.7.1, 0.7.2, 0.8.0, 0.8.1, 0.8.2, 0.9.0, 0.10.0, 0.11.0 and 0.11.1 beside 0.12.0, of the 20,000 a free Worker may serve; 0.6.0's are all in 0.6.1. An earlier
  release is a devDependency named by its version, `h5p-mcp-app-0.5.5`, pinned exactly
  ([`scripts/earlier.mjs`](scripts/earlier.mjs)). Its notice and licence lists, which keep their
  names, are served under `/h5p/earlier/<version>/`. One may be taken out once no tab opened under
  it can be open still: a month is plenty.
- **What no file answers reaches the Worker, and is counted.** A request for an address with no
  file under it is handed to the Worker, whose 404 is one of the day's 100,000. So the two
  addresses asked of any site are files in `public/`: `favicon.ico`, the site's logo at 16, 32 and
  48 pixels, and `robots.txt`, which keeps nothing from a crawler. The play page asks for
  files only, so the page costs none of the count when a saved chat is opened again.
- **A file for the domain's check goes in `public/`.** At submission ChatGPT asks for a token at
  `/.well-known/openai-apps-challenge`: put it at `public/.well-known/openai-apps-challenge`, as
  plain text, and deploy.
- **It writes no log of a call and has nowhere to keep one.** `observability.enabled` is `false`,
  which switches off Workers Logs; no store is bound to it, and the form's message is mailed on: the
  Worker keeps no copy; it has one address, no `workers.dev`
  name and no preview addresses. What Cloudflare counts for any Worker, the requests, their
  statuses, the CPU time, is outside that setting: the privacy page says so.
- **The feedback form is its own pages and one address.** `public/feedback/` holds the form, whose
  two buttons answer whether it worked with one click, the page after that answer, `more/`, which
  asks for a message and carries the answer along, and the two answers, `sent/` and `failed/`;
  `POST /feedback/send` reaches the Worker, which checks what came and mails it
  ([`src/feedback.mjs`](src/feedback.mjs)), the answer and the message after it under one subject,
  then sends the browser on to `more/`, `sent/` or `failed/`. `more/` takes screenshots too, chosen
  or pasted: 3 of 3 MB in all, each a picture by its first bytes, attached to the mail under a name
  of ours. Writing 3 MB into a mail takes about 5 ms of CPU, half of a free Worker's 10 ms, so the
  page draws a large one again as a JPEG of 2000 px at most before it is sent. The
  mail goes through the domain's Email Routing, from `feedback@embed-my.org` to the one mailbox
  `wrangler.jsonc` binds, which has to be a verified destination address of the account. Handing a
  mail over took 2 to 15 s (eight sends, 2026-12-20), and a call ends when its visitor leaves. The
  one tried so, left after a second and before the Worker kept anything, was mailed all the same:
  no mail is known to have been lost this way. The Worker keeps a mail it has begun (`waitUntil`)
  so that none depends on it. An answer of one click is answered at once, its mail kept: the
  browser is on `more/` in a moment, not seconds. A message waits for its mail, and `more/` says it
  is sending meanwhile. A field no
  person sees stops a script that fills every field, and a limit of about five a minute for
  one Cloudflare location, which counts loosely, keeps the mailbox from a flood. `public/h5p/host.json` names the form to the
  play page, which reads that file and links the form (h5p-toolkit#390), and names `/feedback/send`
  as `rating`: the play page then asks "Did it work?" under an activity and sends the press there
  itself (h5p-toolkit#455, from 0.9.0). From 0.10.0 the press sends two more
  fields (h5p-toolkit#479): `shown`, `activity` or `error`, and `type`, the content type's name,
  as `H5P.InteractiveVideo`. The mail writes them as the lines `It showed:` and `Content type:`,
  and the address of `more/` carries them as `shown` and `type`, so that a message written there
  is mailed with them. Any other `shown` is left out, and so is a `type` that is not a name of
  50 letters, digits and dots at most, a letter first. The play page sends a type only where its pack has it,
  never a name from a person's file: its test holds that, not this Worker. Such a press asks for JSON, and is
  answered at once, as the form's is, with the page that asks for more. What is refused before
  that answer is said to it by its status, 400, 429 or 503, and it is sent on to no page. A mail
  of one click that fails after the answer, the form's or the press's, is seen in `wrangler tail`
  alone: its visitor has been thanked already.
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

## A release of the packages

With the pin moved in `package.json`, here from 0.12.0 to the next:

```sh
pnpm add -D --save-exact h5p-mcp-app-0.12.0@npm:@missing-elements/h5p-mcp-app@0.12.0 # the release it replaces, kept among the earlier ones
pnpm test                                # each earlier release's files are held to be served still
```

Then deploy, as above. A name that does not say the version it is pinned to stops the stage, so an
update that moves an earlier release's pin does not pass unseen.

## The entry in the MCP Registry

[`server.json`](server.json) is how the [official MCP Registry](https://registry.modelcontextprotocol.io)
lists the server, as `io.github.embed-my/h5p-lesson`: its address, title, a description of 100
characters at most, and the version it answers with. Other lists of connectors are built from the
registry. A published version cannot be changed, so each release is published once, after its
deploy: move `version` with the pin (the test holds them equal), deploy, then

```sh
gh workflow run publish-mcp.yml --ref main   # asks the live server its version first, and stops if it is not the entry's
```

The workflow, [`publish-mcp.yml`](../.github/workflows/publish-mcp.yml), keeps no secret: the
registry takes GitHub's token for the run as proof that the name is this organization's.

Metrics: Dashboard → Workers & Pages → h5p-mcp. "Exceeded CPU Time Limits" under Invocation
Statuses means a call needed more than the free plan's 10 ms. `pnpm exec wrangler tail` shows calls
as they come and stores nothing. `pnpm exec wrangler rollback` goes back to the previous version.
