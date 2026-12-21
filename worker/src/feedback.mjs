import { Buffer } from 'node:buffer'

/**
 * The feedback form's answer: a visitor's message, and the screenshots they add, checked and mailed
 * to the project's mailbox. Nothing of it is kept here or logged; the form and its answers are
 * pages in `public/feedback/`. The play page's question under an activity, "Did it work?", sends
 * its one press here too (`public/h5p/host.json` names this address to it).
 */

/** Where the form's page sends, and the pages that answer it: `more/` after an answer of one click, which asks for more. */
export const SEND = '/feedback/send'
const SENT = '/feedback/sent/'
const MORE = '/feedback/more/'
const FAILED = '/feedback/failed/'
/** The form's answers of one click, whether it worked, in the mail's words. */
const RATINGS = { worked: 'It worked', failed: 'It didn\'t work' }

/** The longest of each field, the form's own `maxlength`. */
const LONGEST = { asked: 300, message: 4000, email: 254 }
/** The most a form may weigh: its fields at their longest, in the writing a form encodes largest. */
const BODY = 65536
/**
 * The screenshots a message may bring: 3, of 3 MB in all, as the form's page says. Writing them
 * into the mail takes about 5 ms of CPU for 3 MB, half of the 10 ms a free Worker has; the page
 * makes a large one smaller before it is sent. A form with them weighs their bytes besides.
 */
const SHOTS = { most: 3, bytes: 3 * 1048576 }
const WITH_SHOTS = SHOTS.bytes + BODY
/** A picture by its first bytes, never by the name or type the browser gives it: its type and a file name's ending. */
const PICTURES = [
  { type: 'image/png', ending: 'png', starts: (/** @type {Uint8Array} */ b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, at) => b[at] === byte) },
  { type: 'image/jpeg', ending: 'jpg', starts: (/** @type {Uint8Array} */ b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { type: 'image/gif', ending: 'gif', starts: (/** @type {Uint8Array} */ b) => /^GIF8[79]a$/.test(String.fromCharCode(...b.subarray(0, 6))) },
  { type: 'image/webp', ending: 'webp', starts: (/** @type {Uint8Array} */ b) => String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP' }
]
/** An address as mail writes one, safe as a header's value: a name of 64 at most, its dots between words. */
const ADDRESS = /^(?=[^@]{1,64}@)[\w!#$%&'*+/=?^`{|}~-]+(?:\.[\w!#$%&'*+/=?^`{|}~-]+)*@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)+$/i
/** Where the link to the form was pressed, as its pages name themselves: `play`, `support`. */
const PLACE = /^[a-z\d-]{1,20}$/
/** What the play page showed when its question was answered, as it says it and in the mail's words. */
const SHOWN = { activity: 'the activity', error: 'an error message' }
/** A content type as H5P names one, `H5P.InteractiveVideo`: the play page sends one of its own pack alone. */
const KIND = /^[A-Za-z][A-Za-z\d.]{0,49}$/

/** A field as one line. @param {string} value */
const line = (value) => value.replace(/\p{Cc}+/gu, ' ').trim()
/** A field of several lines: a form sends each line end as two characters, counted here as one. @param {string} value */
const lines = (value) => value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim()

/** Bytes as base64 in lines of 76 characters, the longest a line of mail may be. @param {Uint8Array} bytes */
function base64(bytes) {
  const text = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
  const out = []
  for (let at = 0; at < text.length; at += 76) out.push(text.slice(at, at + 76))
  return out
}

/** Whether it worked, as the form's buttons say it, or '' for none of them. @param {string} value @returns {keyof typeof RATINGS | ''} */
const rated = (value) => (Object.hasOwn(RATINGS, value) ? /** @type {keyof typeof RATINGS} */ (value) : '')

/**
 * The message as mail, plain text in UTF-8. Its headers hold our own words and one thing of the
 * visitor's, their address to answer, and that only where it reads as an address. An answer of one
 * click and the more said after it share a subject, so a mailbox shows them together. Screenshots
 * go with the text as attachments, named by us: nothing of the names they had is written. What the
 * play page showed, and the content type, are written where its press or the form after it says them.
 * @param {{ rating?: keyof typeof RATINGS | '', asked: string, message: string, email: string, place: string, shown?: keyof typeof SHOWN | '', kind?: string, shots?: Array<{ type: string, ending: string, bytes: Uint8Array }> }} fields
 * @param {{ name: string, from: string, to: string, id: string, date: Date }} envelope `name` is the app's, in our own words.
 * @returns {string}
 */
export function compose({ rating = '', asked, message, email, place, shown = '', kind = '', shots = [] }, { name, from, to, id, date }) {
  const text = [
    `Did it work: ${rating ? RATINGS[rating] : '(not said)'}`,
    '',
    'What they asked the chat for:',
    asked || '(not said)',
    '',
    'What happened, or what should be better:',
    message || '(not said)',
    '',
    ...(shots.length ? [`Screenshots: ${shots.length}, attached`, ''] : []),
    `Answer to: ${email || '(no address given)'}`,
    `Came from: ${place || '(not said)'}`,
    ...(shown ? [`It showed: ${SHOWN[shown]}`] : []),
    ...(kind ? [`Content type: ${kind}`] : []),
    ''
  ].join('\n')
  // The text alone, or the text and the screenshots, each a part between lines no base64 can hold.
  const boundary = `=_${id}`
  const body = shots.length
    ? [
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        ...base64(Buffer.from(text, 'utf8')),
        ...shots.flatMap((shot, index) => [
          `--${boundary}`,
          `Content-Type: ${shot.type}`,
          `Content-Disposition: attachment; filename="screenshot-${index + 1}.${shot.ending}"`,
          'Content-Transfer-Encoding: base64',
          '',
          ...base64(shot.bytes)
        ]),
        `--${boundary}--`,
        ''
      ]
    : [
        'Content-Type: text/plain; charset=utf-8',
        'Content-Transfer-Encoding: base64',
        '',
        ...base64(Buffer.from(text, 'utf8')),
        ''
      ]
  return [
    `From: ${name} feedback <${from}>`,
    `To: <${to}>`,
    ...(ADDRESS.test(email) ? [`Reply-To: <${email}>`] : []),
    `Subject: Feedback on ${name}${place ? ` (${place})` : ''}${rating ? `: ${RATINGS[rating].toLowerCase()}` : ''}`,
    `Message-ID: <${id}@${from.split('@')[1]}>`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    'MIME-Version: 1.0',
    ...body
  ].join('\r\n')
}

/**
 * A form's body, or null for one over the most it may weigh: by the length it declares, and by
 * what arrives, which is read no further than that.
 * @param {Request} request
 * @param {number} most
 */
async function read(request, most) {
  if (!(Number(request.headers.get('content-length') ?? 0) <= most)) return null
  const reader = request.body?.getReader()
  const parts = []
  let size = 0
  if (reader) {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.byteLength
      if (size > most) return reader.cancel().then(() => null)
      parts.push(part.value)
    }
  }
  return Buffer.concat(parts)
}

/** @param {number} status @param {string} words @param {Record<string, string>} [headers] */
const said = (status, words, headers) => new Response(`${words}\n`, { status, headers: { 'content-type': 'text/plain; charset=utf-8', ...headers } })
/** The page a browser is sent on to, which it asks for anew: a reload there sends nothing again. @param {string} page */
const on = (page) => new Response(null, { status: 303, headers: { location: page } })

/**
 * @param {Request} request
 * @param {{ name: string, from: string, to: string, send: (raw: string) => Promise<unknown>, allowed: () => Promise<boolean>, keep: (work: Promise<unknown>) => void }} mail
 *   `name` is the app's, `send` mails a message as written out, `allowed` says whether one more may go out now,
 *   and `keep` lets work go on after the visitor has left.
 * @returns {Promise<Response>}
 */
export async function receive(request, mail) {
  if (request.method !== 'POST') return said(405, 'The feedback form is sent with POST', { allow: 'POST' })
  // A browser names the site a form is sent from: only the form on this one is taken.
  if (request.headers.get('origin') !== new URL(request.url).origin) return said(403, 'Not the form on this site')
  const type = request.headers.get('content-type') ?? ''
  // The page that asks for more sends its form with files, as a browser sends one with screenshots.
  const withFiles = /^multipart\/form-data\b/i.test(type)
  if (!withFiles && !/^application\/x-www-form-urlencoded\b/i.test(type)) return said(415, 'Not a form')
  // A page's own script, the play page's question of one press, asks for its answer as JSON: it is
  // told how it went, where a browser's form is sent on to a page that says it.
  const scripted = /\bapplication\/json\b/i.test(request.headers.get('accept') ?? '')
  /** Not mailed. @param {number} status @param {string} words */
  const refused = (status, words) => (scripted ? said(status, words) : on(FAILED))
  const body = await read(request, withFiles ? WITH_SHOTS : BODY)
  // Screenshots too large for the page to have made smaller, where it runs no script, are said as
  // any message not sent is; only a script makes a form without files too long.
  if (body === null) return withFiles ? refused(413, 'The form is too long') : said(413, 'The form is too long')
  /** @type {URLSearchParams | FormData} */
  let fields
  try {
    fields = withFiles ? await new Response(body, { headers: { 'content-type': type } }).formData() : new URLSearchParams(body.toString('utf8'))
  } catch {
    return said(400, 'Not a form')
  }
  const field = (/** @type {string} */ name) => {
    const value = fields.get(name)
    return typeof value === 'string' ? value : ''
  }

  // The field no person sees, filled: a script's work. It is answered as a person is, and nothing is mailed.
  if (field('topic')) return scripted ? Response.json({}) : on(SENT)
  const [asked, message, email] = [line(field('asked')), lines(field('message')), line(field('email'))]
  const rating = rated(field('rating'))
  const place = PLACE.test(field('from')) ? field('from') : ''
  // What the play page showed and its content type, of the press or carried by the form after it: a few known words, and a name.
  const shown = /** @type {keyof typeof SHOWN | ''} */ (Object.hasOwn(SHOWN, field('shown')) ? field('shown') : '')
  const kind = KIND.test(field('type')) ? field('type') : ''
  // The files a form brings, less the empty one a file field sends when none was chosen: each a
  // picture by its bytes, and no more of them, or of their bytes, than the page says.
  const files = fields instanceof FormData ? fields.getAll('shots').filter((value) => typeof value !== 'string' && value.size > 0) : []
  if (files.length > SHOTS.most || files.reduce((sum, file) => sum + (typeof file === 'string' ? 0 : file.size), 0) > SHOTS.bytes) return refused(413, 'Too many screenshots, or too large')
  const shots = []
  for (const file of files) {
    if (typeof file === 'string') continue
    const bytes = new Uint8Array(await file.arrayBuffer())
    const picture = PICTURES.find(({ starts }) => bytes.length >= 12 && starts(bytes))
    if (!picture) return refused(415, 'Not a picture')
    shots.push({ type: picture.type, ending: picture.ending, bytes })
  }
  // A message, a screenshot or an answer of one click alone: one of them is the feedback.
  if (!(message || shots.length || rating) || message.length > LONGEST.message || asked.length > LONGEST.asked || email.length > LONGEST.email) return refused(400, 'Nothing to send, or a field too long')
  // To `wrangler tail` only, as logs are off, and the service's own words: nothing of the message.
  const unsent = (/** @type {unknown} */ error) => console.error('Feedback could not be mailed:', error instanceof Error ? error.message : error)
  // An answer of one click, the form's or the play page's press, is answered at once, its mail kept:
  // no one is held the seconds a mail takes. A message waits for its mail, and its page says how it went.
  const waits = Boolean(message || shots.length)
  try {
    if (!(await mail.allowed())) return refused(429, 'Too many at once: try again in a minute')
    const mailed = mail.send(compose({ rating, asked, message, email, place, shown, kind, shots }, { name: mail.name, from: mail.from, to: mail.to, id: crypto.randomUUID(), date: new Date() }))
    // The mail service takes seconds, 2 to 15 as measured, and a visitor who leaves meanwhile ends
    // this call. The one mail tried so went out all the same; kept, none depends on that.
    mail.keep(mailed.catch(waits ? () => {} : unsent))
    if (waits) await mailed
  } catch (error) {
    unsent(error)
    return refused(503, 'Not mailed')
  }
  // An answer of one click is sent on to the page that asks for more, which says it with that
  // answer and what came with it; a script is told that page, to link it.
  const next = message || shots.length ? SENT : `${MORE}?${new URLSearchParams({ rating, ...(place && { from: place }), ...(shown && { shown }), ...(kind && { type: kind }) })}`
  return scripted ? Response.json(next === SENT ? {} : { more: next }) : on(next)
}
