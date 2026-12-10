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
    }
  })
  return { status: answer.status, page: answer.headers.get('location'), mails, asked }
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
    expect(text).toBe('What they asked the chat for:\nВікторина про кругообіг води\n\nWhat happened, or what should be better:\nThe third question showed no picture.\nThe rest played 👍\n\nAnswer to: teacher@school.example\nCame from: play\n')
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(76)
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

  it('mails nothing for a form with no message, one a script filled, or one over the limit', async () => {
    const without: Array<Record<string, string>> = [{ message: '' }, { message: ' \r\n ' }, { asked: 'A quiz' }, { message: 'm', asked: 'x'.repeat(301) }, { message: 'm', email: `${'x'.repeat(250)}@b.example` }]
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

  it('takes only the form on its own site, sent as a form of a form\'s size', async () => {
    const refused = async (headers: Record<string, string>) => sent({ message: 'm' }, { headers })
    expect(await refused({ origin: 'https://other.example' })).toMatchObject({ status: 403, mails: [], asked: 0 })
    expect(await refused({ origin: 'null' })).toMatchObject({ status: 403, mails: [] })
    expect(await refused({ 'content-type': 'application/json' })).toMatchObject({ status: 415, mails: [] })
    expect(await refused({ 'content-type': 'multipart/form-data; boundary=x' })).toMatchObject({ status: 415, mails: [] })
    expect(await refused({ 'content-length': '70000' })).toMatchObject({ status: 413, mails: [] })
    const idle = { ...MAIL, send: async () => { throw new Error('not asked') }, allowed: async () => true }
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
