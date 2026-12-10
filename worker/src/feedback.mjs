import { Buffer } from 'node:buffer'

/**
 * The feedback form's answer: a visitor's message, checked and mailed to the project's mailbox.
 * Nothing of it is kept here or logged; the form and its two answers are pages in `public/feedback/`.
 */

/** Where the form's page sends, and the pages that answer it. */
export const SEND = '/feedback/send'
const SENT = '/feedback/sent/'
const FAILED = '/feedback/failed/'

/** The longest of each field, the form's own `maxlength`. */
const LONGEST = { asked: 300, message: 4000, email: 254 }
/** The most a form may weigh: its fields at their longest, in the writing a form encodes largest. */
const BODY = 65536
/** An address as mail writes one, safe as a header's value: a name of 64 at most, its dots between words. */
const ADDRESS = /^(?=[^@]{1,64}@)[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i
/** Where the link to the form was pressed, as its pages name themselves: `play`, `support`. */
const PLACE = /^[a-z\d-]{1,20}$/

/** A field as one line. @param {string} value */
const line = (value) => value.replace(/\p{Cc}+/gu, ' ').trim()
/** A field of several lines: a form sends each line end as two characters, counted here as one. @param {string} value */
const lines = (value) => value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim()

/**
 * The message as mail, plain text in UTF-8. Its headers hold our own words and one thing of the
 * visitor's, their address to answer, and that only where it reads as an address.
 * @param {{ asked: string, message: string, email: string, place: string }} fields
 * @param {{ name: string, from: string, to: string, id: string, date: Date }} envelope `name` is the app's, in our own words.
 * @returns {string}
 */
export function compose({ asked, message, email, place }, { name, from, to, id, date }) {
  const text = [
    'What they asked the chat for:',
    asked || '(not said)',
    '',
    'What happened, or what should be better:',
    message,
    '',
    `Answer to: ${email || '(no address given)'}`,
    `Came from: ${place || '(not said)'}`,
    ''
  ].join('\n')
  return [
    `From: ${name} feedback <${from}>`,
    `To: <${to}>`,
    ...(ADDRESS.test(email) ? [`Reply-To: <${email}>`] : []),
    `Subject: Feedback on ${name}${place ? ` (${place})` : ''}`,
    `Message-ID: <${id}@${from.split('@')[1]}>`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    '',
    // A line of mail is 76 characters at most.
    ...(Buffer.from(text, 'utf8').toString('base64').match(/.{1,76}/g) ?? []),
    ''
  ].join('\r\n')
}

/**
 * A form's body, or null for one over the most a form may weigh: by the length it declares, and
 * by what arrives, which is read no further than that.
 * @param {Request} request
 */
async function read(request) {
  if (!(Number(request.headers.get('content-length') ?? 0) <= BODY)) return null
  const reader = request.body?.getReader()
  const parts = []
  let size = 0
  if (reader) {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.byteLength
      if (size > BODY) return reader.cancel().then(() => null)
      parts.push(part.value)
    }
  }
  return Buffer.concat(parts).toString('utf8')
}

/** @param {number} status @param {string} words @param {Record<string, string>} [headers] */
const said = (status, words, headers) => new Response(`${words}\n`, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } })
/** The page a browser is sent on to, which it asks for anew: a reload there sends nothing again. @param {string} page */
const on = (page) => new Response(null, { status: 303, headers: { location: page } })

/**
 * @param {Request} request
 * @param {{ name: string, from: string, to: string, send: (raw: string) => Promise<unknown>, allowed: () => Promise<boolean> }} mail
 *   `name` is the app's, `send` mails a message as written out, and `allowed` says whether one more may go out now.
 * @returns {Promise<Response>}
 */
export async function receive(request, mail) {
  if (request.method !== 'POST') return said(405, 'The feedback form is sent with POST', { allow: 'POST' })
  // A browser names the site a form is sent from: only the form on this one is taken.
  if (request.headers.get('origin') !== new URL(request.url).origin) return said(403, 'Not the form on this site')
  if (!/^application\/x-www-form-urlencoded\b/i.test(request.headers.get('content-type') ?? '')) return said(415, 'Not a form')
  const body = await read(request)
  if (body === null) return said(413, 'The form is too long')
  const fields = new URLSearchParams(body)
  const field = (/** @type {string} */ name) => fields.get(name) ?? ''

  // The field no person sees, filled: a script's work. It is answered as a person is, and nothing is mailed.
  if (field('topic')) return on(SENT)
  const [asked, message, email] = [line(field('asked')), lines(field('message')), line(field('email'))]
  if (!message || message.length > LONGEST.message || asked.length > LONGEST.asked || email.length > LONGEST.email) return on(FAILED)
  try {
    if (!(await mail.allowed())) return on(FAILED)
    await mail.send(compose({ asked, message, email, place: PLACE.test(field('from')) ? field('from') : '' }, { name: mail.name, from: mail.from, to: mail.to, id: crypto.randomUUID(), date: new Date() }))
  } catch (error) {
    // To `wrangler tail` only, as logs are off, and the service's own words: nothing of the message.
    console.error('Feedback could not be mailed:', error instanceof Error ? error.message : error)
    return on(FAILED)
  }
  return on(SENT)
}
