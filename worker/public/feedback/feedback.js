// The form's page and its two answers share this file: none of it is needed to send a message.
const form = document.querySelector('form')
if (form) {
  // Where the link here was pressed, as the address says (?from=play): mailed with the message.
  form.elements.namedItem('from').value = new URLSearchParams(location.search).get('from') ?? ''
  const send = form.querySelector('button')
  // One press, one message. A page the visitor comes back to takes a press again.
  form.addEventListener('submit', () => { send.disabled = true })
  addEventListener('pageshow', () => { send.disabled = false })
}

// The way back from a refusal is the browser's own, which keeps what was written. Only where the
// form is the page before: opened by itself, the link goes to a fresh form.
document.querySelector('[data-back]')?.addEventListener('click', (event) => {
  if (!URL.canParse(document.referrer)) return
  const before = new URL(document.referrer)
  if (before.origin !== location.origin || before.pathname !== '/feedback/') return
  event.preventDefault()
  history.back()
})
