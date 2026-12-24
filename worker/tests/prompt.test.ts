import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '@missing-elements/h5p-mcp-app'
import prompt from '../../src/_data/prompt.js'
import { answerSource, brokenLink, buildLink, messageFor, quizIn } from '../../src/assets/prompt-source.js'
import site from '../../src/_data/site.js'
import { OPTIONS } from '../src/options.mjs'

/**
 * The site's prompt page (/prompt/) tells a chat that takes no connector how to write a quiz's
 * source. The example it shows the chat is held to the app this Worker pins: a release that
 * renames a field fails here, before a person's chat writes a quiz the build page refuses. The
 * rules it gives in words are held to that example by the names they use. What a chat makes of
 * their sentences is checked by nothing here: that takes a chat.
 */

let server: Awaited<ReturnType<typeof createApp>>

/** Whether the pinned app takes a source, as a chat with the connector would learn it. */
async function taken(source: unknown): Promise<{ wrong: boolean, text: string }> {
  const response = await server.fetch(new Request('https://host.example/mcp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'h5p_play', arguments: { source } } })
  }))
  // The answer is the event that holds a result, whatever the server sends before it.
  const text = await response.text()
  const answers = text.includes('data: ') ? text.split('\n').filter((line) => line.startsWith('data: ')).map((line) => JSON.parse(line.slice(6))) : [JSON.parse(text)]
  const { result } = answers.find((answer) => answer.result) ?? { result: { isError: true, content: [{ text }] } }
  return { wrong: Boolean(result.isError), text: result.content[0].text }
}

/** The example the message shows a chat: the one block of JSON in it. */
function example(): { title: string, params: { questions: Array<{ library: string }> } } {
  const blocks = [...prompt.quiz.matchAll(/```json\n([\s\S]*?)\n```/g)]
  expect(blocks).toHaveLength(1)
  return JSON.parse(blocks[0]![1]!)
}

beforeAll(async () => {
  server = await createApp(OPTIONS)
})

afterAll(async () => {
  await server?.close()
})

describe('the prompt page’s message for a chat', () => {
  it('shows a quiz the pinned app takes, in one block of JSON, and ends where the text goes', async () => {
    const shown = example()
    const answer = await taken(shown)
    expect(answer.text).toContain('H5P.QuestionSet')
    expect(answer.wrong).toBe(false)
    // The app does refuse a source: one with the example's first field misnamed.
    const { type, ...rest } = shown as unknown as Record<string, unknown>
    expect((await taken({ kind: type, ...rest })).wrong).toBe(true)
    // The two kinds of question it names are the two its example shows.
    expect(shown.params.questions.map((question) => question.library)).toEqual(['H5P.MultiChoice', 'H5P.TrueFalse'])
    expect(prompt.quiz.endsWith('The text:')).toBe(true)
    // The number of questions is written in once, and the page offers the one it starts with.
    expect(prompt.quiz.split('{count}')).toHaveLength(2)
    expect(prompt.counts).toContain(prompt.count)
  })

  it('names in its rules what its example shows, so that a field renamed in one is renamed in both', () => {
    const rules = prompt.quiz.split('Rules of the shape')[1]!
    const shown = prompt.quiz.split('```')[1]!
    const named = [...rules.matchAll(/"([^"]+)"/g)].map((match) => match[1]!)
    // What the example has no place for: a second language, the other truth, an answer not to write.
    const beside = ['de', 'false', 'all of the above']
    expect(named).toEqual(expect.arrayContaining(['passPercentage', 'H5P.TrueFalse', ...beside]))
    expect(named.filter((name) => !beside.includes(name) && !shown.includes(`"${name}"`))).toEqual([])
  })

  it('puts the text under the instructions, as one message', () => {
    expect(messageFor('Do this.\n\nThe text:\n', '  Plants make their own food.\n\n')).toBe('Do this.\n\nThe text:\n\nPlants make their own food.\n')
  })
})

describe('the prompt page’s reading of a chat’s answer', () => {
  // Braces, the text's own curly quotes and a no-break space, all inside what is quoted.
  const quiz = { type: 'H5P.TrueFalse', title: 'Über „Wasser“', language: 'de', license: 'U', authors: [{ name: 'Unknown', role: 'Author' }], params: { question: 'Wasser siedet bei 100\u00a0°C. {x}? } {', correct: 'true' } }
  const written = JSON.stringify(quiz, null, 2)
  const source = JSON.stringify(quiz)
  /** As a chat app's Copy may write a block: curly quotes for the plain ones, no-break spaces for the indent. */
  const asCopied = (block: string): string => block
    .replace(/"(?=\s*[,:}\]]|$)/gm, '\u201d')
    .replace(/"/g, '\u201c')
    .replace(/^ +/gm, (indent) => '\u00a0'.repeat(indent.length))
  const copied = asCopied(written)

  it.each([
    ['the block alone', written],
    ['the whole answer, with its fence and the words around it', `Here is your quiz:\n\n\`\`\`json\n${written}\n\`\`\`\n\nCopy it into the builder.`],
    ['words with braces before it', `Use {count} items. Here:\n\`\`\`json\n${written}\n\`\`\``],
    ['a note with braces after it', `\`\`\`json\n${written}\n\`\`\`\nNote: fields in {braces} are required.`],
    ['a closing brace in a sentence after it', `${written}\nIf it breaks, fix the } at the end.`],
    ['an example of another kind before it', `An answer looks like {"a":1}.\n${written}`],
    ['a second block after it', `${written}\nChanges: {"title":"new"}`],
    ['half a block in the words before it', `I set {type, "params as asked.\n${written}`],
    ['a list that holds it', `[${written}]`],
    ['Windows line ends and a byte-order mark', `\ufeff${written.replace(/\n/g, '\r\n')}`],
    ['a selection one brace short', written.slice(0, -1)],
    ['one brace short, with the fence that follows', `\`\`\`json\n${written.slice(0, -1)}\n\`\`\`\n`],
    ['a chat app’s Copy: curly quotes and no-break spaces', copied]
  ])('takes the quiz from %s', (_, answer) => {
    expect(answerSource(answer)).toEqual({ source })
  })

  it('is given an answer that Copy really rewrote', () => {
    expect(copied).not.toContain('"')
    expect(copied).toContain('\u201cÜber „Wasser“\u201d')
  })

  it('leaves the text’s own curly quotes to the text where Copy made every quote curly, a comma or a colon after them or not', () => {
    const said = {
      type: 'H5P.MultiChoice',
      title: 'Words “alike”, and not',
      params: {
        question: 'Are “big”, “large” and “huge” alike? She said “yes”: all three. And „groß“, „riesig“?',
        answers: [{ text: 'Yes, “all”', correct: true }, { text: '“No”, none', correct: false }],
        words: ['“one”, two', 'three “four”', '“five”: 6, true']
      }
    }
    const block = asCopied(JSON.stringify(said, null, 2))
    expect(block).not.toContain('"')
    expect(answerSource(block)).toEqual({ source: JSON.stringify(said) })
    // On one line too, as a chat writes a short one.
    expect(answerSource(asCopied(JSON.stringify(said)))).toEqual({ source: JSON.stringify(said) })
    // In a list alone nothing tells one text with two quoted words from two texts: read as two.
    expect(answerSource(asCopied('{"type":"H5P.X","params":{"words":["“a”, “b”"]}}'))).toEqual({ source: '{"type":"H5P.X","params":{"words":["“a","b”"]}}' })
  })

  it('passes on a quiz whose type is misnamed: the build page says how it is named, which this page cannot', async () => {
    const misnamed = { ...example(), type: 'QuestionSet' }
    expect(answerSource(JSON.stringify(misnamed))).toEqual({ source: JSON.stringify(misnamed) })
    const answer = await taken(misnamed)
    expect(answer.wrong).toBe(true)
    expect(answer.text).toContain('"H5P.QuestionSet"')
  })

  it.each([
    ['nothing', '  \n', 'empty'],
    ['words alone', 'I have drafted H5P Quiz Creator, an agent that turns texts into quizzes.', 'none'],
    ['words with braces', 'Use {count} items.', 'none'],
    ['JSON of another kind', '{"a":1}', 'none'],
    ['an empty object', '{}', 'none'],
    ['a list of something else', '[{"type":"x"}]', 'none']
  ])('finds no quiz in %s', (_, answer, problem) => {
    expect(answerSource(answer)).toEqual({ problem })
  })

  it('says a quiz is begun and cannot be read, and keeps the block for the build page to say where', () => {
    // Cut off inside quoted text: nothing can tell what is missing.
    const cut = written.slice(0, 60)
    expect(answerSource(`Here:\n${cut}`)).toEqual({ problem: 'broken', block: cut })
    expect(answerSource('{ "type": "H5P.TrueFalse", "params": {}, }')).toMatchObject({ problem: 'broken' })
    // Curly quotes inside plain ones are the text's own: the block is not made into another.
    expect(answerSource('{"type":"H5P.X","params":{"a":"x\u201c, \u201dy":"z"}}')).toMatchObject({ problem: 'broken' })
    // The build page reads such a link as text a person can read: its `{` first, percent-encoded.
    const link = brokenLink(site.app.build, cut)
    expect(link.startsWith(`${site.app.build}#source=%7B`)).toBe(true)
    expect(decodeURIComponent(link.split('#source=')[1]!)).toBe(cut)
  })

  it('does not read for long what is no answer at all', () => {
    const started = performance.now()
    expect(answerSource('{'.repeat(200_000))).toEqual({ problem: 'none' })
    expect(performance.now() - started).toBeLessThan(2000)
  })

  it('tells the visitor which quiz it read: its title, its language, and how many questions', () => {
    expect(quizIn(JSON.stringify(example()))).toEqual({ title: 'Rivers of Europe', language: 'en', questions: 2 })
    // One activity that is no set of questions; a source with no title and a language that is no tag.
    expect(quizIn(source)).toEqual({ title: 'Über „Wasser“', language: 'de', questions: 0 })
    expect(quizIn('{"type":"H5P.X","language":"German","params":{"questions":"none"}}')).toEqual({ title: '', language: '', questions: 0 })
  })

  it('makes a link the build page reads: the source’s UTF-8 bytes in base64url, after the #', async () => {
    const link = buildLink(site.app.build, source)
    const [address, fragment] = link.split('#source=')
    expect(address).toBe(site.app.build)
    expect(fragment).toMatch(/^[A-Za-z0-9_-]+$/)
    // Decoded strictly, as a browser's atob does: Node's own reading would forgive a wrong letter.
    const base64 = fragment!.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (char) => char.charCodeAt(0))
    const decoded = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    expect(decoded).toEqual(quiz)
    expect((await taken(decoded)).wrong).toBe(false)
  })
})
