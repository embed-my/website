// Screen reader announcements through a polite status region. VoiceOver skips a message the same as
// the last, even with the region emptied between, so a repeat ends in a no-break space, not read.
let lastAnnounced = ''
export function announce(message, region = document.querySelector('[data-status="page"]')) {
  if (message === lastAnnounced) message += ' '
  lastAnnounced = message
  region.textContent = ''
  // Cleared first so that repeating the same message is announced again.
  setTimeout(() => (region.textContent = message), 50)
}

// Color scheme toggle: two states, the system default or its opposite.
const schemeMeta = document.querySelector('meta[name="color-scheme"]')
const systemDark = matchMedia('(prefers-color-scheme: dark)')

const storeScheme = (value) => {
  try {
    value ? localStorage.setItem('color-scheme', value) : localStorage.removeItem('color-scheme')
  } catch {}
}

const systemScheme = () => (systemDark.matches ? 'dark' : 'light')
const renderedScheme = () => (schemeMeta.content === 'light dark' ? systemScheme() : schemeMeta.content)
const themeSwitches = [...document.querySelectorAll('[data-theme-toggle] input')]
const syncSwitches = () => themeSwitches.forEach((input) => (input.checked = renderedScheme() === 'dark'))

const applyScheme = (stored) => {
  schemeMeta.content = stored ?? 'light dark'
  syncSwitches()
  document.dispatchEvent(new CustomEvent('colorschemechange'))
}

for (const input of themeSwitches) {
  input.closest('[data-theme-toggle]').hidden = false
  input.addEventListener('change', () => {
    const target = input.checked ? 'dark' : 'light'
    // Switching back to what the system shows means following the system again.
    const stored = target === systemScheme() ? null : target
    storeScheme(stored)
    applyScheme(stored)
  })
}
syncSwitches()
systemDark.addEventListener('change', syncSwitches)

addEventListener('storage', (event) => {
  if (event.key === 'color-scheme') applyScheme(event.newValue)
})

// Code blocks: a bar with the language, a Copy button and, inside `.example`, Try and Reset buttons.
const languageNames = { html: 'HTML', markup: 'HTML', js: 'JavaScript', jsx: 'JSX', ts: 'TypeScript', bash: 'Shell', css: 'CSS', json: 'JSON' }

for (const pre of document.querySelectorAll('pre[class*="language-"]')) {
  const language = [...pre.classList].find((name) => name.startsWith('language-'))?.slice(9)
  const wrapper = document.createElement('div')
  wrapper.className = 'code'
  const bar = document.createElement('div')
  bar.className = 'code-bar'
  const label = document.createElement('span')
  label.className = 'code-lang'
  label.textContent = pre.dataset.label ?? languageNames[language] ?? language
  bar.append(label)

  const example = pre.closest('.example')
  if (example) {
    let heading = example
    while ((heading = heading.previousElementSibling) && !/^H[23]$/.test(heading.tagName));
    const tryButton = document.createElement('button')
    tryButton.type = 'button'
    tryButton.className = 'button button-primary'
    tryButton.dataset.tryButton = ''
    tryButton.innerHTML = '<span aria-hidden="true">▶</span> Try'
    if (heading) tryButton.setAttribute('aria-label', `Try the ${heading.textContent.trim()} example`)
    const resetButton = document.createElement('button')
    resetButton.type = 'button'
    resetButton.className = 'button'
    resetButton.dataset.resetButton = ''
    resetButton.textContent = 'Reset'
    resetButton.setAttribute('aria-label', 'Reset preview')
    bar.append(tryButton, resetButton)
  }

  if (navigator.clipboard) {
    const copy = document.createElement('button')
    copy.type = 'button'
    copy.className = 'button'
    // What it says, and for a screen reader what it copies, where the block says (data-copy-name):
    // a page of several bare Copy buttons cannot be told apart by ear.
    const state = document.createElement('span')
    state.textContent = 'Copy'
    copy.append(state)
    if (pre.dataset.copyName) {
      const name = document.createElement('span')
      name.className = 'visually-hidden'
      name.textContent = ` ${pre.dataset.copyName}`
      copy.append(name)
    }
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent)
        state.textContent = 'Copied'
        announce('Copied to clipboard')
      } catch {
        state.textContent = 'Copy failed'
        announce('Copy failed')
      }
      setTimeout(() => (state.textContent = 'Copy'), 1500)
    })
    bar.append(copy)
  }

  pre.before(wrapper)
  wrapper.append(bar, pre)
}

// Buttons that copy the text they hold (data-copy), as the connector's address on the home page:
// hidden in the markup, shown only where the clipboard can be written. What the button says is in
// its [data-copy-state], which says Copied for a moment and then what it said before.
if (navigator.clipboard) {
  for (const button of document.querySelectorAll('button[data-copy]')) {
    const state = button.querySelector('[data-copy-state]')
    const idle = state.textContent
    let timer
    button.hidden = false
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy)
        state.textContent = 'Copied'
        announce('Copied to clipboard')
      } catch {
        state.textContent = 'Copy failed'
        announce('Copy failed')
      }
      clearTimeout(timer)
      timer = setTimeout(() => (state.textContent = idle), 1500)
    })
  }
}

// Lists that drift across the page (data-ticker), as the content types on the home page do.
// site.css moves one only once it is marked "moving" here, so it never moves without the button
// that stops it: the button is hidden in the markup and shown here. It says Pause while the list
// moves and Play once it is stopped, when the list stands as one that wraps, every name in view.
// What it says is its state, so it has no aria-pressed to say it twice.
for (const ticker of document.querySelectorAll('[data-ticker]')) {
  const toggle = ticker.querySelector('[data-ticker-toggle]')
  const state = toggle.querySelector('[data-ticker-state]')
  ticker.dataset.ticker = 'moving'
  toggle.hidden = false
  toggle.addEventListener('click', () => {
    const moving = ticker.dataset.ticker !== 'moving'
    ticker.dataset.ticker = moving ? 'moving' : 'paused'
    state.textContent = moving ? 'Pause' : 'Play'
  })
}

// Scrollspy for the sidebar table of contents.
const tocLinks = [...document.querySelectorAll('.toc a[href^="#"]')]

if (tocLinks.length) {
  const markCurrent = (current) => {
    for (const link of tocLinks) {
      link === current ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')
    }
  }

  if (CSS.supports('scroll-target-group: auto')) {
    const sync = () => markCurrent(document.querySelector('.toc a:target-current'))
    let timer
    sync()
    // :target-current settles after the scroll, so read it once scrolling has paused.
    addEventListener('scroll', () => {
      clearTimeout(timer)
      timer = setTimeout(sync, 100)
    }, { passive: true })
  } else {
    const targets = tocLinks.map((link) => document.getElementById(link.hash.slice(1)))
    const update = () => {
      let index = 0
      targets.forEach((target, i) => {
        if (target && target.getBoundingClientRect().top < innerHeight * 0.3) index = i
      })
      tocLinks.forEach((link, i) => link.classList.toggle(':target-current', i === index))
      markCurrent(tocLinks[index])
    }
    const observer = new IntersectionObserver(update, { rootMargin: '0px 0px -70% 0px' })
    targets.forEach((target) => target && observer.observe(target))
  }
}

// The home page's demo. Its player, Video.js, is most of the page's script, so it is fetched only
// when the demo is first played: until then the page's own play control stands over the poster, a
// link to the recording, which this makes a button. Its press plays the video at once, inside the
// press as a browser asks, and the player takes the video over once loaded. A visitor who pressed
// it from the keyboard is then on the player. Should the player fail to load, the video gets the
// browser's controls, and that visitor is on them.
const demoPlay = document.querySelector('[data-demo-play]')
const demo = demoPlay?.parentElement.querySelector('video')

if (demoPlay && demo) {
  demoPlay.setAttribute('role', 'button')
  // A button takes Space as well as Enter; a link scrolls the page on Space.
  demoPlay.addEventListener('keydown', (event) => {
    if (event.key !== ' ') return
    event.preventDefault()
    demoPlay.click()
  })
  demoPlay.addEventListener('click', (event) => {
    event.preventDefault()
    const keyboard = demoPlay.matches(':focus-visible')
    demoPlay.hidden = true
    demo.play().catch(() => {})
    import('/assets/video-player.js').then(
      // The skin draws its controls in its shadow root: the first to take focus is the player's group.
      () => keyboard && customElements.whenDefined('video-skin').then(() => demo.closest('video-skin').shadowRoot?.querySelector('[tabindex="0"]')?.focus()),
      () => {
        demo.setAttribute('controls', '')
        if (keyboard) demo.focus()
      },
    )
  }, { once: true })
}

// On the home page the address names the section in view, so a link copied from the address bar
// opens where its reader was. It is written when scrolling pauses, over the entry that is there:
// Back still leaves the page. The first section leaves the address bare, and an address that
// names something inside the section in view is kept.
const sections = [...document.querySelectorAll('main.home > section[id]')]

if (sections.length) {
  const name = () => {
    // The last section whose top has passed a third of the window; at the page's end, the last one.
    let current = sections[0]
    for (const section of sections) if (section.getBoundingClientRect().top < innerHeight / 3) current = section
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = sections.at(-1)
    const hash = current === sections[0] ? '' : `#${current.id}`
    const named = document.getElementById(location.hash.slice(1))
    if (hash === location.hash || (named !== current && current.contains(named))) return
    // Safari takes a hundred of these in thirty seconds, and throws at the next.
    try {
      history.replaceState(history.state, '', hash || location.pathname + location.search)
    } catch {}
  }
  let timer
  addEventListener('scroll', () => {
    clearTimeout(timer)
    timer = setTimeout(name, 150)
  }, { passive: true })
}
