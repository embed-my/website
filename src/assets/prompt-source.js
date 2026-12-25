// What the prompt page does with text, apart from the page, so that it can be tested where there
// is none (worker/tests/prompt.test.ts).

/**
 * The message for a chat: the instructions, then the text under their last line.
 * @param {string} instructions the prompt, which ends in "The text:"
 * @param {string} text what the visitor pasted
 * @returns {string}
 */
export const messageFor = (instructions, text) => `${instructions.trimEnd()}\n\n${text.trim()}\n`

// What a chat app's own Copy may write where the block had plain characters, which no JSON takes:
// curly quotes for the quotes, and spaces of other kinds for the indent.
const CURLY = /[\u201c\u201d\u201e]/
const SPACE = /[\u00a0\u2007\u202f\u200b\ufeff]/
// What JSON goes on with after quoted text, by what the text is: a field's name, a field's value,
// an item of a list. A curly quote ends the text it is in there alone, and anywhere else is the
// text's own, a comma after it or not: “big”, “large” and “huge”. In a list that very text reads
// as two items, since nothing tells them apart. Each is read from a place on.
const QUOTE = '["\\u201c\\u201d\\u201e]'
const AFTER = {
  name: /\s*:/y,
  value: new RegExp(`\\s*(?:\\}|$|,\\s*${QUOTE}[^"\\u201c\\u201d\\u201e\\\\]{0,80}${QUOTE}\\s*:)`, 'y'),
  item: new RegExp(`\\s*(?:\\]|$|,\\s*(?:${QUOTE}|[\\[{\\d-]|true|false|null))`, 'y')
}
// How many braces of one answer are tried as a block's first, so that no text is read for long.
const TRIES = 50

/**
 * @param {RegExp} after one of AFTER
 * @param {string} text
 * @param {number} at
 * @returns {boolean} whether the text goes on that way from there
 */
function goesOn(after, text, at) {
  after.lastIndex = at
  return after.test(text)
}

/**
 * The block that opens at a brace: to the brace that closes it, read as JSON is, so that a brace
 * inside quoted text closes nothing. `fixed` is the block with a chat app's characters made plain
 * outside quoted text alone, where they can be nothing else: what is quoted is left as written.
 * A block that never closes is closed here if only its last brackets are missing, as when a
 * visitor's selection stopped one short.
 * @param {string} text
 * @param {number} from where its `{` is
 * @returns {{ raw: string, fixed: string }}
 */
function blockFrom(text, from) {
  /** @type {string[]} */
  const open = []
  /** @type {'' | 'plain' | keyof typeof AFTER} what a plain quote opened, or what a curly one did */
  let quoted = ''
  // The last character outside quoted text that is no space: after a `:` comes a field's value.
  let last = ''
  let fixed = ''
  for (let at = from; at < text.length; at++) {
    const char = text[at]
    if (quoted) {
      if (char === '\\' && at + 1 < text.length) {
        // An escaped quote that Copy made curly is a plain one again.
        const next = text[++at]
        fixed += `\\${quoted !== 'plain' && CURLY.test(next) ? '"' : next}`
      } else if (quoted === 'plain' ? char === '"' : CURLY.test(char) && goesOn(AFTER[quoted], text, at + 1)) {
        quoted = ''
        fixed += '"'
      } else fixed += quoted !== 'plain' && char === '"' ? '\\"' : char
      continue
    }
    if (char === '"' || CURLY.test(char)) {
      quoted = char === '"' ? 'plain' : open[open.length - 1] !== '}' ? 'item' : last === ':' ? 'value' : 'name'
      fixed += '"'
      continue
    }
    const plain = SPACE.test(char) ? ' ' : char
    fixed += plain
    if (plain.trim()) last = plain
    if (char === '{' || char === '[') open.push(char === '{' ? '}' : ']')
    else if (char === '}' || char === ']') {
      open.pop()
      if (!open.length) return { raw: text.slice(from, at + 1), fixed }
    }
  }
  // It ends before it closes. Cut off inside quoted text, nothing here can tell what is missing.
  if (quoted) return { raw: text.slice(from), fixed }
  const upTo = fixed.replace(/\s*(?:```\s*)?$/, '')
  return { raw: text.slice(from), fixed: upTo + open.reverse().join('') }
}

/**
 * An activity's source is known by its two fields alone, whatever they hold: a `type` the chat
 * misnamed, as "QuestionSet", goes on to the build page, which says how it is named in words the
 * chat can act on. Read here as no quiz, the visitor would be told to start again.
 * @param {string} text
 * @returns {{ source: string } | { other: true } | null} an activity's source, written again
 *   without spaces; that it is JSON of another kind; or null for what is no JSON
 */
function jsonIn(text) {
  try {
    const value = JSON.parse(text)
    const activity = value && typeof value === 'object' && typeof value.type === 'string' && value.params && typeof value.params === 'object'
    return activity ? { source: JSON.stringify(value) } : { other: true }
  } catch {
    return null
  }
}

/**
 * The quiz's source in what a chat answered. A visitor may paste the whole answer: words around
 * the block, its fence, a second block with an example or a note. The source is the first block
 * in braces that reads as an activity, which names a `type` and holds `params`.
 * @param {string} answer
 * @returns {{ source: string } | { problem: 'empty' | 'none' } | { problem: 'broken', block: string }}
 *   `none` where nothing in it is a quiz; `broken` where one is begun and cannot be read, with
 *   the block as it was written
 */
export function answerSource(answer) {
  if (!answer.trim()) return { problem: 'empty' }
  let begun = ''
  let from = answer.indexOf('{')
  for (let tries = 0; from >= 0 && tries < TRIES; tries++) {
    const { raw, fixed } = blockFrom(answer, from)
    const read = jsonIn(raw) ?? (fixed === raw ? null : jsonIn(fixed))
    if (read && 'source' in read) return read
    // Braces in a sentence are no quiz; a block that names a content type and cannot be read is one cut off.
    if (!read && !begun && /H5P\.[A-Z]/.test(raw)) begun = raw
    from = answer.indexOf('{', from + 1)
  }
  return begun ? { problem: 'broken', block: begun } : { problem: 'none' }
}

/**
 * What to tell a visitor of the quiz a source holds, so they know the page read the right thing.
 * @param {string} source a source that answerSource read
 * @returns {{ title: string, language: string, questions: number }} its title and its language,
 *   or '' for either, and how many questions it has
 */
export function quizIn(source) {
  const { title, language, params } = JSON.parse(source)
  return {
    title: typeof title === 'string' ? title.trim() : '',
    language: typeof language === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(language) ? language : '',
    questions: Array.isArray(params.questions) ? params.questions.length : 0
  }
}

/**
 * The build page's address with a source in it, which that page builds as it opens: `#source=`
 * and the JSON's UTF-8 bytes in base64url. That page reads them so before it tries them as
 * deflate, which its own links use (`sourceFromFragment` in h5p-mcp-app). A browser sends no part
 * of an address after its `#`.
 * @param {string} build the build page's address
 * @param {string} source
 * @returns {string}
 */
export function buildLink(build, source) {
  let binary = ''
  for (const byte of new TextEncoder().encode(source)) binary += String.fromCharCode(byte)
  return `${build}#source=${btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
}

/**
 * The build page's address with a block that is no JSON, written so that a person can read it.
 * That page takes such a link too, and says where the mistake is, as a problem a chat can fix.
 * @param {string} build the build page's address
 * @param {string} block from its first brace
 * @returns {string}
 */
export const brokenLink = (build, block) => `${build}#source=${encodeURIComponent(block)}`
