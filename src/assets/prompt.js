// The prompt page (/prompt/): a text goes to a chat with the instructions, as one message, and
// the chat's answer goes to the build page in a link. Neither is sent or kept by this page.
import { answerSource, brokenLink, buildLink, messageFor, quizIn } from './prompt-source.js'

const page = document.querySelector('[data-prompt]')
const lesson = page.querySelector('#lesson')
const example = page.querySelector('#lesson-example')
const count = page.querySelector('#count')
const instructions = page.querySelector('#instructions')
const copy = page.querySelector('#copy-message')
const copyState = page.querySelector('#copy-state')
const answer = page.querySelector('#answer')
const build = page.querySelector('#build-quiz')
const answerState = page.querySelector('#answer-state')
const quizLink = page.querySelector('#quiz-link')
const retry = page.querySelector('#answer-retry')
const where = page.querySelector('#answer-where')

// A message longer than this is said to be long. No one number holds for Microsoft 365 Copilot:
// its own pages and its users name limits from 2,000 to 18,000 characters (read 2026-12-23).
const LONG = 8000
const counted = new Intl.NumberFormat('en')

/** How a step stands on the rail, and in its heading's name: done, wrong, or neither. */
function mark(element, state) {
  const step = element.closest('.step')
  if (state) step.dataset.state = state
  else delete step.dataset.state
  step.querySelector('[data-step-state]').textContent = { done: ', done', error: ', needs a look' }[state] ?? ''
}

/**
 * What a step says of the last press or paste, in a line a screen reader reads out. The same
 * words are not written twice, as each key in the box would; a press says them `again`.
 */
function say(line, words, wrong = false, again = false) {
  const parts = [words].flat()
  const text = parts.map((part) => (typeof part === 'string' ? part : part.textContent)).join('')
  const state = wrong ? 'error' : 'ok'
  if (line.textContent === text && line.dataset.state === state) {
    if (!again || !text) return
    // Emptied first, and written a moment later, so that it is read out once more.
    line.textContent = ''
    setTimeout(() => line.replaceChildren(...parts), 50)
    return
  }
  line.dataset.state = state
  line.replaceChildren(...parts)
}

// Step 1. The text, and how many questions: the number is written into the instructions shown.
function lessonChanged() {
  mark(lesson, lesson.value.trim() ? 'done' : '')
  // A message copied before is no longer the one the fields make.
  mark(copy, '')
  say(copyState, '')
}
lesson.addEventListener('input', lessonChanged)
example.addEventListener('click', () => {
  // A text the visitor wrote is theirs: the example goes into an empty box alone.
  if (lesson.value.trim() && !window.confirm('Replace your text with the example?')) return
  lesson.value = page.querySelector('#lesson-example-text').content.textContent.trim()
  lessonChanged()
  lesson.focus()
})
count.addEventListener('change', () => {
  for (const number of instructions.querySelectorAll('[data-prompt-count]')) number.textContent = count.value
  mark(copy, '')
  say(copyState, '')
})

// Step 2. The whole message is copied. Where the browser refuses, the instructions are there to copy by hand.
copy.addEventListener('click', async () => {
  const given = lesson.value.trim()
  if (!given) {
    // The instructions alone are what a chat has made an agent of, in place of a quiz (website#83).
    mark(copy, '')
    say(copyState, 'Step 1 is empty. Paste your text there first, then press this button again.', true, true)
    lesson.focus()
    return
  }
  const message = messageFor(instructions.textContent, given)
  try {
    await navigator.clipboard.writeText(message)
  } catch {
    mark(copy, 'error')
    say(copyState, 'Your browser did not let the page copy. Open “See the instructions” below, select and copy them, and add your text at their end.', true, true)
    return
  }
  mark(copy, 'done')
  const long = message.length > LONG ? ' Some chats cut off a message this long: if yours does, use a shorter text.' : ''
  say(copyState, `Copied, ${counted.format(message.length)} characters.${long} Paste it into a new chat and send it as it is. The chat answers with a block of code: copy that, and come back to step 3.`, false, true)
})

// Step 3. The answer is read as it is pasted, and a link to the build page carries what it holds.
const PROBLEMS = {
  empty: 'Paste the chat’s answer into the box first.',
  none: 'There is no quiz in this text. If the chat built an assistant, or asked you something, start a new chat and paste the message from step 2 again.',
  broken: 'The answer cannot be read: it stops in the middle, or has a mistake in it. Ask the chat for it again with the sentence below, and paste its new answer here.'
}

/** Reads the answer in the box; `open` is a press of the button, which opens the quiz it holds. */
function readAnswer(open) {
  const read = answerSource(answer.value)
  quizLink.hidden = true
  retry.hidden = true
  if ('problem' in read) {
    // An empty box is said to be empty only to a press: emptied by hand, it is as the page began.
    const silent = read.problem === 'empty' && !open
    mark(answer, read.problem === 'empty' ? '' : 'error')
    if (silent) answer.removeAttribute('aria-invalid')
    else answer.setAttribute('aria-invalid', 'true')
    say(answerState, silent ? '' : PROBLEMS[read.problem], true, open)
    if (read.problem === 'broken') {
      where.href = brokenLink(page.dataset.build, read.block)
      retry.hidden = false
    }
    // Back in the box, a screen reader reads its name, that it is wrong, and why.
    if (open) answer.focus()
    return
  }
  answer.removeAttribute('aria-invalid')
  const { title, language, questions } = quizIn(read.source)
  // The title may be in another language than the page: said as that language is spoken.
  const name = document.createElement('span')
  name.textContent = title ? `“${title}”` : 'a quiz'
  if (title && language) name.lang = language
  const size = questions ? `, ${questions} ${questions === 1 ? 'question' : 'questions'}` : ''
  const link = buildLink(page.dataset.build, read.source)
  mark(answer, 'done')
  quizLink.href = link
  if (!open) return say(answerState, ['Found ', name, `${size}. Press “Build my quiz”.`])
  say(answerState, ['Opening ', name, ' in a new tab. If no tab opened, use the link below.'], false, true)
  quizLink.hidden = false
  try {
    // Inside the press, as a browser asks of a new tab. It tells no one whether a tab opened.
    window.open(link, '_blank', 'noopener')
  } catch {
    // An address too long for this browser: the link under the line is the way left.
  }
}

build.addEventListener('click', () => readAnswer(true))
answer.addEventListener('input', () => readAnswer(false))
