import { describe, expect, it } from 'vitest'
import { compose, receive, SEND } from '../src/feedback.mjs'

/**
 * The feedback form's answer, asked as a browser asks it: what is mailed and to whom, what is
 * refused, and that nothing a visitor wrote can become a header of the mail.
 */

const SITE = 'https://mcp.embed-my.org'
/** The app's name is the caller's to give: the mail says it, and no other. */
const MAIL = { name: 'Some App', from: 'feedback@embed-my.org', to: 'us@mailbox.example' }

/** A form as a browser sends it from the site's own page, and what the answer mailed. */
async function sent(fields: Record<string, string>, { headers = {}, allowed = true, fails = false, uncounted = false }: { headers?: Record<string, string>, allowed?: boolean, fails?: boolean, uncounted?: boolean } = {}) {
  const body = new URLSearchParams(fields).toString()
  const mails: string[] = []
  const kept: Array<Promise<unknown>> = []
  let asked = 0
  const answer = await receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(body.length), ...headers }, body }), {
    ...MAIL,
    send: async (raw) => {
      if (fails) throw new Error('the mail service is down')
      mails.push(raw)
    },
    allowed: async () => {
      if (uncounted) throw new Error('the limit is down')
      return (asked++, allowed)
    },
    keep: (work) => { kept.push(work) }
  })
  return { status: answer.status, page: answer.headers.get('location'), mails, asked, kept }
}

/** A form with files, as a browser sends the page that asks for more, and what the answer mailed. */
async function sentWith(fields: Record<string, string>, shots: Array<{ bytes: Uint8Array<ArrayBuffer>, name?: string, type?: string }>) {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  for (const { bytes, name = 'shot.png', type = 'image/png' } of shots) form.append('shots', new File([bytes], name, { type }))
  const mails: string[] = []
  const answer = await receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE }, body: form }), { ...MAIL, send: async (raw) => { mails.push(raw) }, allowed: async () => true, keep: () => {} })
  return { status: answer.status, page: answer.headers.get('location'), mails }
}

/** A picture's first bytes, and more after them. */
const PNG = (size = 64) => Uint8Array.from({ length: size }, (_, at) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][at] ?? at % 251)
const JPEG = (size = 64) => Uint8Array.from({ length: size }, (_, at) => [0xff, 0xd8, 0xff, 0xe0][at] ?? at % 13)

/** A mail with attachments: its headers, its text and each attachment's headers and bytes. */
function parts(raw: string) {
  const [head, ...rest] = raw.split('\r\n\r\n')
  const boundary = /boundary="([^"]+)"/.exec(head)?.[1] ?? ''
  const sections = rest.join('\r\n\r\n').split(`--${boundary}`).slice(1, -1).map((section) => {
    const [own, body] = section.replace(/^\r\n/, '').split('\r\n\r\n')
    return { headers: own, bytes: Buffer.from(body.replace(/\r\n/g, ''), 'base64'), lines: body.trimEnd().split('\r\n') }
  })
  return { head, sections }
}

/** A mail's headers by name, and its text. */
function read(raw: string) {
  const [head, body] = raw.split('\r\n\r\n')
  const headers = Object.fromEntries(head.split('\r\n').map((header) => [header.slice(0, header.indexOf(':')).toLowerCase(), header.slice(header.indexOf(':') + 2)]))
  return { headers, text: Buffer.from(body, 'base64').toString('utf8'), lines: body.trimEnd().split('\r\n') }
}

describe('the feedback form', () => {
  it('mails what a visitor wrote, with their address to answer and where they came from', async () => {
    const { status, page, mails } = await sent({ asked: 'Вікторина про кругообіг води', message: 'The third question showed no picture.\r\nThe rest played 👍', email: 'teacher@school.example', from: 'play', topic: '' })
    expect([status, page]).toEqual([303, '/feedback/sent/'])
    expect(mails).toHaveLength(1)
    const { headers, text, lines } = read(mails[0])
    expect(headers).toMatchObject({
      from: 'Some App feedback <feedback@embed-my.org>',
      to: '<us@mailbox.example>',
      'reply-to': '<teacher@school.example>',
      subject: 'Feedback on Some App (play)',
      'content-type': 'text/plain; charset=utf-8'
    })
    expect(headers['message-id']).toMatch(/^<[\da-f-]{36}@embed-my\.org>$/)
    expect(headers.date).toMatch(/^\w{3}, \d{2} \w{3} \d{4} \d{2}:\d{2}:\d{2} \+0000$/)
    expect(text).toBe('Did it work: (not said)\n\nWhat they asked the chat for:\nВікторина про кругообіг води\n\nWhat happened, or what should be better:\nThe third question showed no picture.\nThe rest played 👍\n\nAnswer to: teacher@school.example\nCame from: play\n')
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(76)
  })

  it('mails an answer of one click alone, and sends the browser on to the page that asks for more', async () => {
    const { status, page, mails } = await sent({ rating: 'failed', from: 'play', topic: '' })
    expect([status, page]).toEqual([303, '/feedback/more/?rating=failed&from=play'])
    const { headers, text } = read(mails[0])
    expect(headers.subject).toBe('Feedback on Some App (play): it didn\'t work')
    expect(text).toBe('Did it work: It didn\'t work\n\nWhat they asked the chat for:\n(not said)\n\nWhat happened, or what should be better:\n(not said)\n\nAnswer to: (no address given)\nCame from: play\n')
    // A place that is not one of ours is not carried on.
    expect((await sent({ rating: 'worked', from: 'x y' })).page).toBe('/feedback/more/?rating=worked')
    expect(read((await sent({ rating: 'worked' })).mails[0]).headers.subject).toBe('Feedback on Some App: it worked')
  })

  it('mails what is said after the answer under the answer\'s subject, and sends the browser to the last page', async () => {
    const { page, mails } = await sent({ rating: 'worked', message: 'Could it make the questions harder?', from: 'play' })
    expect(page).toBe('/feedback/sent/')
    const { headers, text } = read(mails[0])
    expect(headers.subject).toBe('Feedback on Some App (play): it worked')
    expect(text).toMatch(/^Did it work: It worked\n\n[\s\S]*\nCould it make the questions harder\?\n/)
    // An answer the buttons do not give is not said, and the message is sent as it is.
    expect(read((await sent({ rating: 'great', message: 'm' })).mails[0]).text).toMatch(/^Did it work: \(not said\)\n/)
  })

  it('mails screenshots as attachments named by us, checked by their bytes, with the text before them', async () => {
    const { page, mails } = await sentWith({ rating: 'failed', message: 'The picture is missing.', from: 'play' }, [{ bytes: PNG(), name: 'Screen Shot "a".png\r\nBcc: x@y.example' }, { bytes: JPEG(300), name: 'b.jpg', type: 'image/jpeg' }])
    expect(page).toBe('/feedback/sent/')
    const { head, sections } = parts(mails[0])
    expect(head).toMatch(/\r\nContent-Type: multipart\/mixed; boundary="=_[\da-f-]{36}"$/)
    expect(head).toContain('\r\nSubject: Feedback on Some App (play): it didn\'t work\r\n')
    expect(sections.map(({ headers }) => headers)).toEqual([
      'Content-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64',
      'Content-Type: image/png\r\nContent-Disposition: attachment; filename="screenshot-1.png"\r\nContent-Transfer-Encoding: base64',
      'Content-Type: image/jpeg\r\nContent-Disposition: attachment; filename="screenshot-2.jpg"\r\nContent-Transfer-Encoding: base64'
    ])
    expect(sections[0].bytes.toString('utf8')).toContain('The picture is missing.\n\nScreenshots: 2, attached\n\nAnswer to:')
    expect([...sections[1].bytes]).toEqual([...PNG()])
    expect([...sections[2].bytes]).toEqual([...JPEG(300)])
    expect(Math.max(...sections.flatMap(({ lines }) => lines).map((line) => line.length))).toBeLessThanOrEqual(76)
  })

  it('takes a screenshot without a message, and a form whose file field was left empty as one without files', async () => {
    expect(await sentWith({ rating: 'worked' }, [{ bytes: PNG() }])).toMatchObject({ page: '/feedback/sent/', mails: [expect.stringContaining('multipart/mixed')] })
    const empty = await sentWith({ message: 'Only words.' }, [{ bytes: new Uint8Array(0), name: '', type: 'application/octet-stream' }])
    expect(empty.page).toBe('/feedback/sent/')
    expect(read(empty.mails[0]).headers['content-type']).toBe('text/plain; charset=utf-8')
  })

  it('mails nothing with a file that is no picture, more than three, or more than 3 MB of them', async () => {
    const notSent = { status: 303, page: '/feedback/failed/', mails: [] }
    // A name and a type say nothing: the bytes do.
    expect(await sentWith({ message: 'm' }, [{ bytes: new TextEncoder().encode('<script>alert(1)</script> padding'), name: 'a.png', type: 'image/png' }])).toMatchObject(notSent)
    expect(await sentWith({ message: 'm' }, [{ bytes: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, ...new Array(60).fill(0x20)]) }])).toMatchObject(notSent)
    expect(await sentWith({ message: 'm' }, [{ bytes: new TextEncoder().encode('GIF8 and then anything at all') }])).toMatchObject(notSent)
    expect(await sentWith({ message: 'm' }, [{ bytes: new TextEncoder().encode('GIF89a and the rest of a picture') }])).toMatchObject({ page: '/feedback/sent/' })
    expect(await sentWith({ message: 'm' }, [PNG(), PNG(), PNG(), PNG()].map((bytes) => ({ bytes })))).toMatchObject(notSent)
    expect(await sentWith({ message: 'm' }, [{ bytes: PNG(2 * 1048576) }, { bytes: PNG(1048576 + 1) }])).toMatchObject(notSent)
    expect(await sentWith({ message: 'm' }, [{ bytes: PNG(1048576) }, { bytes: PNG(1048576) }, { bytes: PNG(1048576) }])).toMatchObject({ page: '/feedback/sent/' })
    // Past what a form with files may weigh, it is not read on.
    expect(await sentWith({ message: 'm' }, [{ bytes: PNG(4 * 1048576) }])).toMatchObject(notSent)
  })

  it('writes nothing of the visitor into a header but an address that reads as one', async () => {
    const { mails } = await sent({ message: 'Subject: mine\r\nBcc: all@list.example', email: 'a@b.example\r\nBcc: all@list.example', from: 'play\r\nBcc: all@list.example' })
    const { headers, text } = read(mails[0])
    expect(Object.keys(headers).sort()).toEqual(['content-transfer-encoding', 'content-type', 'date', 'from', 'message-id', 'mime-version', 'subject', 'to'])
    expect(headers.subject).toBe('Feedback on Some App')
    // What was written is still read, in the text.
    expect(text).toContain('Answer to: a@b.example Bcc: all@list.example')
    expect(text).toContain('Came from: (not said)')
    // An address with a name, or two of them, is no address to answer.
    for (const email of ['Teacher <t@school.example>', 't@school.example, u@school.example', 'teacher@localhost', '.t@school.example', 't..t@school.example', 't.@school.example', `${'t'.repeat(65)}@school.example`]) expect(read(compose({ asked: '', message: 'm', email, place: '' }, { ...MAIL, id: 'id', date: new Date(0) })).headers['reply-to']).toBeUndefined()
  })

  it('takes a message of the form\'s longest, whose line ends a browser sends as two characters', async () => {
    const longest = `${'line\n'.repeat(799)}last!`
    expect(longest).toHaveLength(4000)
    expect((await sent({ message: longest.replaceAll('\n', '\r\n') })).page).toBe('/feedback/sent/')
    expect((await sent({ message: `${longest}!` })).page).toBe('/feedback/failed/')
  })

  it('mails nothing for a form with neither a message nor an answer, one a script filled, or one over the limit', async () => {
    const without: Array<Record<string, string>> = [{ message: '' }, { message: ' \r\n ' }, { asked: 'A quiz' }, { rating: 'great' }, { rating: 'worked', asked: 'x'.repeat(301) }, { message: 'm', asked: 'x'.repeat(301) }, { message: 'm', email: `${'x'.repeat(250)}@b.example` }]
    for (const fields of without) {
      expect(await sent(fields)).toMatchObject({ status: 303, page: '/feedback/failed/', mails: [], asked: 0 })
    }
    // The field no person sees, filled: answered as a person is, and not counted against the limit.
    expect(await sent({ message: 'Buy now', topic: 'offers' })).toMatchObject({ status: 303, page: '/feedback/sent/', mails: [], asked: 0 })
    expect(await sent({ message: 'm' }, { allowed: false })).toMatchObject({ page: '/feedback/failed/', mails: [], asked: 1 })
    // A service that fails, the mail's or the limit's, is a message not sent, and said so.
    expect(await sent({ message: 'm' }, { fails: true })).toMatchObject({ status: 303, page: '/feedback/failed/', mails: [] })
    expect(await sent({ message: 'm' }, { uncounted: true })).toMatchObject({ status: 303, page: '/feedback/failed/', mails: [] })
  })

  it('keeps a mail it has begun, so that it goes out when the visitor leaves before the answer', async () => {
    // The mail service is slow, and the call ends with the visitor: what is kept goes on without them.
    let out = () => {}
    const kept: Array<Promise<unknown>> = []
    const mails: string[] = []
    let answered = false
    const answer = receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded' }, body: 'message=m' }), {
      ...MAIL,
      send: (raw) => new Promise<void>((done) => { out = () => { mails.push(raw); done() } }),
      allowed: async () => true,
      keep: (work) => { kept.push(work) }
    }).finally(() => { answered = true })
    await expect.poll(() => kept.length).toBe(1)
    // Kept while the mail is still on its way, before any answer: a message waits for its mail.
    expect([mails, answered]).toEqual([[], false])
    out()
    await kept[0]
    expect(mails).toHaveLength(1)
    expect((await answer).headers.get('location')).toBe('/feedback/sent/')
    // Nothing is kept for a form that is not mailed, and a mail that fails is kept without a failure of its own.
    expect((await sent({ message: 'Buy now', topic: 'offers' })).kept).toEqual([])
    expect((await sent({ message: 'm' }, { allowed: false })).kept).toEqual([])
    const failed = await sent({ message: 'm' }, { fails: true })
    expect(failed.page).toBe('/feedback/failed/')
    await expect(Promise.all(failed.kept)).resolves.toHaveLength(1)
  })

  it('writes what the play page showed and its content type in the mail, and carries them to the page that asks for more', async () => {
    const press = { rating: 'failed', from: 'play', shown: 'error', type: 'H5P.InteractiveVideo' }
    const { mails } = await sent(press, { headers: { accept: 'application/json' } })
    expect(read(mails[0]).text).toMatch(/\nCame from: play\nIt showed: an error message\nContent type: H5P\.InteractiveVideo\n$/)
    expect(read(mails[0]).headers.subject).toBe('Feedback on Some App (play): it didn\'t work')
    // Carried on, so that what is said after the answer is mailed with them too.
    expect((await sent(press)).page).toBe('/feedback/more/?rating=failed&from=play&shown=error&type=H5P.InteractiveVideo')
    const after = await sentWith({ ...press, message: 'The video did not start.' }, [])
    expect(read(after.mails[0]).text).toMatch(/\nIt showed: an error message\nContent type: H5P\.InteractiveVideo\n$/)
    expect(read((await sent({ rating: 'worked', shown: 'activity' })).mails[0]).text).toMatch(/\nCame from: \(not said\)\nIt showed: the activity\n$/)
    // Neither is a field for words: what is not the page's own word, or no name, is left out of the mail and of the address.
    for (const odd of <Array<Record<string, string>>>[{ shown: 'ready' }, { shown: 'error\r\nBcc: x@y.example' }, { type: 'H5P.Video\r\nBcc: x@y.example' }, { type: 'A quiz on my class' }, { type: `H5P.${'x'.repeat(47)}` }, { type: '<b>' }, { type: '.H5P' }]) {
      const { page, mails } = await sent({ rating: 'worked', from: 'play', ...odd })
      expect(page, JSON.stringify(odd)).toBe('/feedback/more/?rating=worked&from=play')
      expect(read(mails[0]).text.endsWith('\nCame from: play\n'), JSON.stringify(odd)).toBe(true)
    }
  })

  it('answers the play page\'s press in JSON and at once, with the page that asks for more, and its mail kept', async () => {
    const asks = { accept: 'application/json' }
    // The mail is still on its way when the answer is given: a press is not held for it.
    let out = () => {}
    const kept: Array<Promise<unknown>> = []
    const mails: string[] = []
    const answer = await receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', ...asks }, body: 'rating=failed&from=play' }), {
      ...MAIL,
      send: (raw) => new Promise<void>((done) => { out = () => { mails.push(raw); done() } }),
      allowed: async () => true,
      keep: (work) => { kept.push(work) }
    })
    expect([answer.status, answer.headers.get('content-type'), answer.headers.get('location')]).toEqual([200, 'application/json', null])
    expect(await answer.json()).toEqual({ more: '/feedback/more/?rating=failed&from=play' })
    expect([mails.length, kept.length]).toEqual([0, 1])
    out()
    await kept[0]
    expect(read(mails[0]).headers.subject).toBe('Feedback on Some App (play): it didn\'t work')
    // A mail that fails after the answer fails no one: it is kept without a failure of its own.
    const lost = await sent({ rating: 'worked', from: 'play' }, { headers: asks, fails: true })
    expect([lost.status, lost.page]).toEqual([200, null])
    await expect(Promise.all(lost.kept)).resolves.toHaveLength(1)
    // What is not mailed is said by its status, and sent on to no page: nothing to answer, the limit, another site.
    expect(await sent({ rating: 'great' }, { headers: asks })).toMatchObject({ status: 400, page: null, mails: [], asked: 0 })
    expect(await sent({ rating: 'worked' }, { headers: asks, allowed: false })).toMatchObject({ status: 429, page: null, mails: [] })
    expect(await sent({ rating: 'worked' }, { headers: asks, uncounted: true })).toMatchObject({ status: 503, page: null, mails: [] })
    expect(await sent({ rating: 'worked' }, { headers: { ...asks, origin: 'https://other.example' } })).toMatchObject({ status: 403, mails: [] })
    // The field no person sees, filled: answered as a person is, and not mailed.
    expect(await sent({ rating: 'worked', topic: 'offers' }, { headers: asks })).toMatchObject({ status: 200, page: null, mails: [], asked: 0 })
    // A message a script sends waits for its mail, as a form's does, and names no page for more.
    const said = await sent({ message: 'm' }, { headers: asks })
    expect([said.status, said.mails.length]).toEqual([200, 1])
    expect((await sent({ message: 'm' }, { headers: asks, fails: true })).status).toBe(503)
  })

  it('sends a browser on at once after the form\'s answer of one click, to the page that asks for more, its mail kept', async () => {
    const html = { accept: 'text/html,application/xhtml+xml,*/*;q=0.8' }
    let out = () => {}
    const kept: Array<Promise<unknown>> = []
    const mails: string[] = []
    const answer = await receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded', ...html }, body: 'rating=worked&from=support' }), {
      ...MAIL,
      send: (raw) => new Promise<void>((done) => { out = () => { mails.push(raw); done() } }),
      allowed: async () => true,
      keep: (work) => { kept.push(work) }
    })
    expect([answer.status, answer.headers.get('location'), mails.length, kept.length]).toEqual([303, '/feedback/more/?rating=worked&from=support', 0, 1])
    out()
    await kept[0]
    expect(read(mails[0]).headers.subject).toBe('Feedback on Some App (support): it worked')
    // A mail that fails after the answer is the more/ page all the same, kept without a failure of its own.
    const lost = await sent({ rating: 'worked' }, { headers: html, fails: true })
    expect([lost.status, lost.page]).toEqual([303, '/feedback/more/?rating=worked'])
    await expect(Promise.all(lost.kept)).resolves.toHaveLength(1)
    // What is refused before the answer is still the page that says it was not sent.
    expect(await sent({ rating: 'worked' }, { headers: html, allowed: false })).toMatchObject({ page: '/feedback/failed/', mails: [] })
    expect(await sent({ rating: 'worked' }, { headers: html, uncounted: true })).toMatchObject({ page: '/feedback/failed/', mails: [] })
  })

  it('takes only the form on its own site, sent as a form of a form\'s size', async () => {
    const refused = async (headers: Record<string, string>) => sent({ message: 'm' }, { headers })
    expect(await refused({ origin: 'https://other.example' })).toMatchObject({ status: 403, mails: [], asked: 0 })
    expect(await refused({ origin: 'null' })).toMatchObject({ status: 403, mails: [] })
    expect(await refused({ 'content-type': 'application/json' })).toMatchObject({ status: 415, mails: [] })
    expect(await refused({ 'content-type': 'text/plain' })).toMatchObject({ status: 415, mails: [] })
    expect(await refused({ 'content-length': '70000' })).toMatchObject({ status: 413, mails: [] })
    const idle = { ...MAIL, send: async () => { throw new Error('not asked') }, allowed: async () => true, keep: () => {} }
    // With no origin named, as a script sends it.
    expect((await receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'message=m' }), idle)).status).toBe(403)
    // One that declares no length is read as far as a form's size, and no further.
    const unsized = (body: string) => receive(new Request(`${SITE}${SEND}`, { method: 'POST', headers: { origin: SITE, 'content-type': 'application/x-www-form-urlencoded' }, body }), { ...idle, send: async () => {} })
    expect((await unsized('message=m')).headers.get('location')).toBe('/feedback/sent/')
    expect((await unsized(`message=${'m'.repeat(70000)}`)).status).toBe(413)
    const got = await receive(new Request(`${SITE}${SEND}`), idle)
    expect([got.status, got.headers.get('allow')]).toEqual([405, 'POST'])
  })
})
