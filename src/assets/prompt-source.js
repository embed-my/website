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
// How many braces of one answer are tried as a block's first, so that no text is read for long.
const TRIES = 50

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
  /** @type {'' | 'plain' | 'curly'} */
  let quoted = ''
  let fixed = ''
  for (let at = from; at < text.length; at++) {
    const char = text[at]
    if (quoted) {
      if (char === '\\' && at + 1 < text.length) {
        // An escaped quote that Copy made curly is a plain one again.
        const next = text[++at]
        fixed += `\\${quoted === 'curly' && CURLY.test(next) ? '"' : next}`
      } else if (quoted === 'plain' ? char === '"' : CURLY.test(char) && /^\s*(?:[,:}\]]|$)/.test(text.slice(at + 1, at + 40))) {
        // A curly quote ends the text only where JSON goes on after it: others are the text's own.
        quoted = ''
        fixed += '"'
      } else fixed += quoted === 'curly' && char === '"' ? '\\"' : char
      continue
    }
    if (char === '"' || CURLY.test(char)) {
      quoted = char === '"' ? 'plain' : 'curly'
      fixed += '"'
    } else if (char === '{' || char === '[') {
      open.push(char === '{' ? '}' : ']')
      fixed += char
    } else if (char === '}' || char === ']') {
      open.pop()
      fixed += char
      if (!open.length) return { raw: text.slice(from, at + 1), fixed }
    } else fixed += SPACE.test(char) ? ' ' : char
  }
  // It ends before it closes. Cut off inside quoted text, nothing here can tell what is missing.
  if (quoted) return { raw: text.slice(from), fixed }
  const upTo = fixed.replace(/\s*(?:```\s*)?$/, '')
  return { raw: text.slice(from), fixed: upTo + open.reverse().join('') }
}

/**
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
 * and the JSON's UTF-8 bytes in base64url, as that page reads one. A browser sends no part of an
 * address after its `#`.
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
