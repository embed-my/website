import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { unstable_readConfig, unstable_startWorker } from 'wrangler'
import { createApp } from '@missing-elements/h5p-mcp-app'
import site from '../../src/_data/site.js'
import { earlier } from '../scripts/earlier.mjs'
import { FEEDBACK, OPTIONS } from '../src/options.mjs'

/**
 * The Worker as Cloudflare runs it, bundled by wrangler and asked over HTTP in the Workers runtime:
 * it must answer as the server on a computer does, word for word, and its config keep logs off.
 */

const CONFIG = resolve(import.meta.dirname, '../wrangler.jsonc')
const META = { language: 'en', license: 'U', authors: [{ name: 'Unknown', role: 'Author' }] }
const QUIZ = { ...META, type: 'H5P.TrueFalse', title: 'Boiling point', params: { question: '<p>Water boils at 100 °C at sea level.</p>', correct: 'true' } }

type Asked = (request: Request) => Promise<Response>

/** The card's own origin in Claude's form, for a connector's address (h5p-toolkit#329). */
const claude = (connector: string) => `${createHash('sha256').update(connector).digest('hex').slice(0, 32)}.claudemcpcontent.com`

/** The address the Worker sees here: wrangler's dev server hands it the route's host, over http. */
const DEV = 'http://mcp.embed-my.org/mcp'

let worker: Awaited<ReturnType<typeof unstable_startWorker>>
/** The Worker, and the server as Node runs it, each asked the same way. */
let hosted: Asked
let local: Asked
let server: Awaited<ReturnType<typeof createApp>>

/** One call of the protocol's, answered: its result, or the error it came back with. */
async function ask(asked: Asked, method: string, params: unknown = {}, url = 'https://host.example/mcp') {
  const response = await asked(new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
  }))
  const text = await response.text()
  const { result, error } = JSON.parse(text.split('\n').find((line) => line.startsWith('data: '))?.slice(6) ?? text)
  return result ?? { error }
}

beforeAll(async () => {
  // Nothing of a run is kept on disk: the form's limit would count an earlier run's messages.
  worker = await unstable_startWorker({ config: CONFIG, dev: { server: { hostname: '127.0.0.1', port: 0 }, inspector: false, logLevel: 'error', watch: false, persist: false } })
  await worker.ready
  const origin = await worker.url
  hosted = (request) => fetch(new Request(new URL(new URL(request.url).pathname, origin), request))
  server = await createApp(OPTIONS)
  local = (request) => server.fetch(request)
})

afterAll(async () => {
  await worker?.dispose()
  await server?.close()
})

describe('the app server as a Worker', () => {
  it('names itself and its tools as the server on a computer does', async () => {
    const hello = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } }
    expect(await ask(hosted, 'initialize', hello)).toEqual(await ask(local, 'initialize', hello))
    expect((await ask(hosted, 'initialize', hello)).serverInfo.title).toBe('EmbedMy Lesson')
    const { tools } = await ask(hosted, 'tools/list')
    expect(tools.map((tool: { name: string }) => tool.name)).toEqual(['h5p_types', 'h5p_play', 'h5p_edit'])
    expect(tools).toEqual((await ask(local, 'tools/list')).tools)
  })

  it('reads the pack, the type files and the brief it carries', async () => {
    // The list opens every content type's part, and carries the brief; a type with a file
    // answers from it, and one without from the fields in its part.
    for (const args of [{}, { type: 'H5P.TrueFalse' }, { type: 'H5P.Crossword' }]) {
      const answer = await ask(hosted, 'tools/call', { name: 'h5p_types', arguments: args })
      expect(answer.isError).toBeUndefined()
      expect(answer).toEqual(await ask(local, 'tools/call', { name: 'h5p_types', arguments: args }))
    }
  })

  it('checks a source, and refuses one, in the same words', async () => {
    for (const source of [QUIZ, { type: 'H5P.TrueFalse' }]) {
      const answer = await ask(hosted, 'tools/call', { name: 'h5p_play', arguments: { source } })
      expect(answer).toEqual(await ask(local, 'tools/call', { name: 'h5p_play', arguments: { source } }))
    }
    expect((await ask(hosted, 'tools/call', { name: 'h5p_play', arguments: { source: QUIZ } })).content[0].text).toContain('The activity is checked and plays in the card: H5P.TrueFalse')
  })

  it('serves the same card at the same address, so a chat keeps one', async () => {
    const { resources } = await ask(hosted, 'resources/list')
    expect(resources[0].uri).toBe(server.cardUri)
    // The same card but for Claude's origin, which each computes from the address it was asked at.
    const [one, two] = [await ask(hosted, 'resources/read', { uri: server.cardUri }), await ask(local, 'resources/read', { uri: server.cardUri })]
    expect(one.contents[0]._meta.ui.domain).toBe(claude(DEV))
    expect(two.contents[0]._meta.ui.domain).toBe(claude('https://host.example/mcp'))
    const aside = (read: { contents: Array<{ _meta: { ui: object } }> }) => read.contents.map((content) => ({ ...content, _meta: { ...content._meta, ui: { ...content._meta.ui, domain: null } } }))
    expect(aside(one)).toEqual(aside(two))
    // And an earlier card's address, for a chat that kept one from before a change (#278).
    const earlier = 'ui://h5p-play/card-df8ccbdd2aa8.html'
    expect((await ask(hosted, 'resources/read', { uri: earlier })).contents[0].text).toBe((await ask(local, 'resources/read', { uri: server.cardUri })).contents[0].text)
  })

  it('serves the h5p-author skill it carries, as the server on a computer does', async () => {
    // Skills over MCP (#280): the same entry, every file listed, and the files read the same.
    const listed = await ask(hosted, 'skills/list')
    expect(listed).toEqual(await ask(local, 'skills/list'))
    expect(listed.skills.map((skill: { uri: string }) => skill.uri)).toEqual(['skill://h5p-author/SKILL.md'])
    for (const { uri } of listed.skills[0].resources) expect(await ask(hosted, 'resources/read', { uri })).toEqual(await ask(local, 'resources/read', { uri }))
  })

  it('serves the pages, the play page its card frames among them, and keeps their hashed files in the browser', async () => {
    const at = (path: string) => hosted(new Request(`https://host.example${path}`))
    // The card frames the page at this server's own address.
    const card = (await ask(hosted, 'resources/read', { uri: server.cardUri })).contents[0]
    expect(card.text).toContain("const SITE = 'https://mcp.embed-my.org'")
    // The origin ChatGPT asks for to submit an app, under its own name; Claude's in its own form.
    expect(card._meta['openai/widgetDomain']).toBe('https://mcp.embed-my.org')
    expect(card._meta.ui.domain).toBe(claude(DEV))
    // Asked at the connector's address, the value Claude expects for it: Claude shows an error in
    // place of a card with any other (h5p-toolkit#329).
    const live = await ask(local, 'resources/read', { uri: server.cardUri }, 'https://mcp.embed-my.org/mcp')
    expect(live.contents[0]._meta.ui.domain).toBe('06a8cb4ce3aebe505de6c949d14a548d.claudemcpcontent.com')
    const page = await at('/h5p/play/')
    expect(page.status).toBe(200)
    expect(page.headers.get('content-type')).toContain('text/html')
    const html = await page.text()
    expect(html).toContain('<title>Play an H5P activity</title>')
    // Its script, in the assets the pages share, and the notice of what is under which licence.
    const script = /src="\.\.\/(assets\/[^"]+\.js)"/.exec(html)![1]
    const asset = await at(`/h5p/${script}`)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
    // A licence list there keeps its name across releases, so a browser asks for it again.
    const licences = await at('/h5p/assets/runtime-LICENSE.txt')
    expect(licences.status).toBe(200)
    expect(licences.headers.get('cache-control')).toBe('no-cache')
    expect(await (await at('/h5p/NOTICE.txt')).text()).toContain('GPL-3.0-only')
    expect((await at('/h5p/assets/missing.js')).status).toBe(404)
    // The build page beside it, as the package serves it.
    expect(await (await at('/h5p/build/')).text()).toContain('<title>Build an H5P activity</title>')
  })

  it('keeps the earlier releases\' hashed files served, so a page opened before a release plays on', async () => {
    const at = (path: string) => hosted(new Request(`https://host.example${path}`))
    const pages = join(dirname(createRequire(import.meta.url).resolve('@missing-elements/h5p-mcp-app/package.json')), 'dist')
    const now = new Set(readdirSync(join(pages, 'assets')))
    const releases = earlier()
    // The release before this one, at least: its pages are the ones still open when this one goes out.
    expect(releases.length).toBeGreaterThan(0)
    for (const { version, dist } of releases) {
      // A release's own files: under a name the current release has too is the same file, its hash in the name.
      const own = readdirSync(join(dist, 'assets')).filter((name) => !name.endsWith('.txt') && !now.has(name))
      for (const name of own) {
        const file = await at(`/h5p/assets/${name}`)
        expect(file.status, name).toBe(200)
        expect(file.headers.get('cache-control'), name).toBe('public, max-age=31536000, immutable')
        expect(Buffer.from(await file.arrayBuffer()).equals(readFileSync(join(dist, 'assets', name))), name).toBe(true)
      }
      // Its notice and licence lists, which keep their names across releases, under its version.
      expect(await (await at(`/h5p/earlier/${version}/NOTICE.txt`)).text()).toBe(readFileSync(join(dist, 'NOTICE.txt'), 'utf8'))
      expect(await (await at(`/h5p/earlier/${version}/assets/runtime-NOTICE.txt`)).text()).toBe(readFileSync(join(dist, 'assets', 'runtime-NOTICE.txt'), 'utf8'))
    }
    // The current release's stay the current release's: none gave way to an earlier one.
    expect(await (await at('/h5p/NOTICE.txt')).text()).toBe(readFileSync(join(pages, 'NOTICE.txt'), 'utf8'))
    expect(await (await at('/h5p/assets/runtime-NOTICE.txt')).text()).toBe(readFileSync(join(pages, 'assets', 'runtime-NOTICE.txt'), 'utf8'))
  })

  it('answers a browser\'s request for an icon and a crawler\'s for its rules with files, so neither reaches the server', async () => {
    const at = (path: string) => hosted(new Request(`https://host.example${path}`))
    // The server's own answer to either address would be its 404.
    const icon = await at('/favicon.ico')
    expect(icon.status).toBe(200)
    expect(icon.headers.get('content-type')).toMatch(/^image\//)
    const rules = await at('/robots.txt')
    expect(rules.status).toBe(200)
    expect(rules.headers.get('content-type')).toContain('text/plain')
    // Nothing is kept from a crawler: a page that is not to be listed says so itself.
    expect((await rules.text()).split('\n').filter((line) => /^(dis)?allow:/i.test(line))).toEqual(['Disallow:'])
  })

  it('answers the endpoint and the play page, nothing else, and no body over 1 MB', async () => {
    const at = (path: string, init?: RequestInit) => hosted(new Request(`https://host.example${path}`, init))
    expect((await at('/')).status).toBe(200)
    // What it carries is not served: the files are the Worker's own.
    for (const path of ['/card.html', '/parts/index.json', '/bundle/card.html', '/references/authoring.md']) expect((await at(path)).status).toBe(404)
    const big = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'h5p_play', arguments: { source: { pad: 'x'.repeat(1100_000) } } } })
    expect((await at('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: big })).status).toBe(413)
  })

  it('is configured to write no log of a call, with no store and one address', () => {
    const config = unstable_readConfig({ config: CONFIG })
    // The pages are served beside the code, which is given no way to read them.
    expect(config.assets).toMatchObject({ directory: expect.stringMatching(/assets$/) })
    expect(config.assets?.binding).toBeUndefined()
    expect(config.observability).toMatchObject({ enabled: false })
    expect(config.workers_dev).toBe(false)
    expect(config.preview_urls).toBe(false)
    expect(config.routes).toEqual([{ pattern: 'mcp.embed-my.org', custom_domain: true }])
    // No store is bound to it: nothing it could keep a call in.
    for (const store of ['kv_namespaces', 'r2_buckets', 'd1_databases', 'queues', 'durable_objects', 'analytics_engine_datasets', 'tail_consumers'] as const) {
      const bound = (config as unknown as Record<string, unknown>)[store]
      expect(Array.isArray(bound) ? bound : Object.values((bound ?? {}) as object).flat(), store).toHaveLength(0)
    }
  })

  it('is named in the MCP Registry by its address, its title and the release it is pinned to', () => {
    const read = (file: string) => JSON.parse(readFileSync(resolve(import.meta.dirname, file), 'utf8'))
    const entry = read('../server.json')
    expect(entry.remotes).toEqual([{ type: 'streamable-http', url: `${OPTIONS.site}/mcp` }])
    expect(entry.title).toBe(OPTIONS.title)
    // The version the server answers with, which the workflow asks it for before it publishes.
    expect(entry.version).toBe(read('../package.json').dependencies['@missing-elements/h5p-mcp-app'])
    // The registry refuses a longer one.
    expect(entry.description.length).toBeLessThanOrEqual(100)
  })
})

describe('the feedback form beside it', () => {
  const at = (path: string, init?: RequestInit) => hosted(new Request(`https://host.example${path}`, { redirect: 'manual', ...init }))
  /** The form as a browser sends it from the form's own page: the Worker here is asked at DEV's origin. */
  const send = (fields: Record<string, string>, origin = new URL(DEV).origin) => at('/feedback/send', { method: 'POST', headers: { origin, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() })

  it('serves the form, the page that asks for more after an answer, and its two answers, with their own files and no other', async () => {
    const page = await at('/feedback/')
    expect(page.status).toBe(200)
    expect(page.headers.get('content-security-policy')).toBe("default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
    const html = await page.text()
    expect(html).toContain('<form action="/feedback/send" method="post">')
    // The pages are files, so the app's name is written out in them: the same the server gives.
    expect(html).toContain(`<h1>Feedback on ${OPTIONS.title}</h1>`)
    expect(html).toContain('<button type="submit" name="rating" value="worked">')
    expect(html).toContain('<button type="submit" name="rating" value="failed">')
    const more = await (await at('/feedback/more/')).text()
    expect(more).toContain('<form action="/feedback/send" method="post" enctype="multipart/form-data">')
    expect(more).toContain('<input type="hidden" name="rating" value="">')
    expect(more).toContain('<input id="shots" name="shots" type="file"')
    for (const path of ['/feedback/', '/feedback/more/', '/feedback/sent/', '/feedback/failed/']) expect(await (await at(path)).text(), path).toMatch(new RegExp(`<title>[^<]+ · ${OPTIONS.title}</title>`))
    const named = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(([, address]) => address)
    for (const address of named.filter((address) => address.startsWith('/'))) expect((await at(address)).status, address).toBe(200)
    expect(named.filter((address) => !address.startsWith('/')).every((address) => address.startsWith(`${site.url}/`))).toBe(true)
    // A message that could not be sent is sent on to the address the site gives.
    expect(await (await at('/feedback/failed/')).text()).toContain(`href="mailto:${site.contact}"`)
  })

  it('names the form to the play page, which links it, and the address its question of one press is sent to', async () => {
    const { feedback, rating } = await (await at('/h5p/host.json')).json() as { feedback: string, rating: string }
    expect(feedback).toBe('/feedback/?from=play')
    expect((await at(new URL(feedback, 'https://host.example').pathname)).status).toBe(200)
    // The address the form sends to, whose answer to a press the next test holds, among the sends its limit counts.
    expect(rating).toBe('/feedback/send')
  })

  it('mails a message to the one mailbox the config binds, and sends the browser on', async () => {
    // The local runtime holds the mail to the binding's address, and to a mail's form.
    const answer = await send({ asked: 'A quiz', message: 'The second question had no picture.', email: 'teacher@school.example', from: 'play' })
    expect([answer.status, answer.headers.get('location')]).toEqual([303, '/feedback/sent/'])
    expect((await send({ rating: 'failed', from: 'play' })).headers.get('location')).toBe('/feedback/more/?rating=failed&from=play')
    // A screenshot alone, as the page that asks for more sends it: with no message and no answer, only a
    // screenshot the Worker has read gets it mailed. That it goes as an attachment, feedback.test.ts shows.
    const form = new FormData()
    form.append('shots', new File([Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(56).fill(7)])], 'shot.png', { type: 'image/png' }))
    const withShot = await at('/feedback/send', { method: 'POST', headers: { origin: new URL(DEV).origin }, body: form })
    expect([withShot.status, withShot.headers.get('location')]).toEqual([303, '/feedback/sent/'])
    // A press as the play page sends it: answered in JSON with the page that asks for more, which is there.
    const pressed = await at('/feedback/send', { method: 'POST', headers: { origin: new URL(DEV).origin, accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: 'rating=worked&from=play' })
    expect(pressed.status).toBe(200)
    const { more } = await pressed.json() as { more: string }
    expect(more).toBe('/feedback/more/?rating=worked&from=play')
    expect((await at(new URL(more, 'https://host.example').pathname)).status).toBe(200)
    expect((await send({ message: 'm' }, 'https://other.example')).status).toBe(403)
    expect((await at('/feedback/send')).status).toBe(405)
    // Five a minute, which the runtime here counts exactly: after the four mailed above, one more is, and no other.
    const pages: Array<string | null> = []
    for (let count = 0; count < 6; count++) pages.push((await send({ message: `Message ${count}` })).headers.get('location'))
    expect(pages).toEqual(['/feedback/sent/', ...Array(5).fill('/feedback/failed/')])
  })

  it('is bound to the site\'s own mailbox and to a limit, and to no store', () => {
    const config = unstable_readConfig({ config: CONFIG })
    expect(FEEDBACK.to).toBe(site.contact)
    expect(config.send_email).toEqual([{ name: 'MAIL', destination_address: FEEDBACK.to }])
    expect(config.ratelimits).toEqual([{ name: 'FEEDBACK_LIMIT', namespace_id: '1001', simple: { limit: 5, period: 60 } }])
  })
})
