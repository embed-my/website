// The form's pages share this file: none of it is needed to send a message, or a screenshot chosen.
const form = document.querySelector('form')
/** Screenshots still being made smaller: the form waits for them before it is sent. @type {Promise<void> | null} */
let shrinking = null
if (form) {
  // What the address says, mailed with the message: where the link here was pressed (?from=play),
  // and on the page after it, the answer of one click (?rating=worked).
  const said = new URLSearchParams(location.search)
  for (const field of form.querySelectorAll('input[type="hidden"]')) field.value = said.get(field.name) ?? ''
  const buttons = form.querySelectorAll('button')
  // One press, one message. The buttons are turned off only once the form has read its fields: a
  // turned-off button's own value, the answer of one click, is not sent. A page the visitor comes
  // back to takes a press again.
  let sending = false
  /** Said while a form is on its way. */
  const wait = Object.assign(document.createElement('p'), { className: 'hint wait', textContent: 'Sending. This takes a few seconds.' })
  wait.setAttribute('role', 'status')
  form.addEventListener('submit', (event) => {
    if (sending) return event.preventDefault()
    if (shrinking) {
      event.preventDefault()
      const { submitter } = event
      shrinking.then(() => form.requestSubmit(submitter instanceof HTMLButtonElement ? submitter : null))
      return
    }
    sending = true
    setTimeout(() => {
      for (const button of buttons) button.disabled = true
      // A message takes the Worker seconds to mail, in which the page would only stand still. An
      // answer of one click is answered at once, so its page says nothing meanwhile.
      if (form.querySelector('textarea')) form.after(wait)
    })
  })
  addEventListener('pageshow', () => {
    sending = false
    for (const button of buttons) button.disabled = false
    wait.remove()
  })
}

// Screenshots, chosen or pasted anywhere on the page: 3 at most, each one over 700 KB or 2000 px
// drawn again as a JPEG of 2000 px at most, a few hundred KB, so the 3 MB the Worker takes hold
// them. With a screenshot the message may be left empty.
const shots = form?.querySelector('input[type="file"]')
if (form && shots instanceof HTMLInputElement) {
  const MOST = 3
  const BYTES = 3 * 1048576
  const SIDE = 2000
  const said = document.getElementById('shots-said')
  const message = form.querySelector('textarea')
  // Without this script the Worker alone asks for a message or a screenshot.
  if (message) message.required = true
  const size = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`)
  /** @param {File} file @returns {Promise<File>} */
  const smaller = async (file) => {
    try {
      const bitmap = await createImageBitmap(file)
      const scale = Math.min(1, SIDE / Math.max(bitmap.width, bitmap.height))
      if (file.size <= 700 * 1024 && scale === 1) return file
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(bitmap.width * scale)
      canvas.height = Math.round(bitmap.height * scale)
      const pen = canvas.getContext('2d')
      // A JPEG has no transparency: what was clear is white.
      pen.fillStyle = '#fff'
      pen.fillRect(0, 0, canvas.width, canvas.height)
      pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.88))
      return blob && blob.size < file.size ? new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'screenshot'}.jpg`, { type: 'image/jpeg' }) : file
    } catch {
      return file
    }
  }
  /** The choice made last: one made before it and still being made smaller is dropped. */
  let latest = 0
  /** @param {File[]} files */
  const take = (files) => {
    const pictures = files.filter((file) => file.type.startsWith('image/'))
    const run = ++latest
    // Send, pressed while they are made smaller, waits for them: the message is not asked for meanwhile.
    if (message) message.required = pictures.length === 0
    const kept = new DataTransfer()
    shrinking = (async () => {
      let total = 0
      let left = pictures.length > MOST ? pictures.length - MOST : 0
      for (const file of pictures.slice(0, MOST)) {
        const made = await smaller(file)
        if (total + made.size > BYTES) { left++; continue }
        total += made.size
        kept.items.add(made)
      }
      if (run !== latest) return
      shots.files = kept.files
      if (message) message.required = kept.files.length === 0
      const names = [...kept.files].map((file) => `${file.name} (${size(file.size)})`)
      if (said) said.textContent = (names.length ? `To send: ${names.join(', ')}.` : '') + (left ? ` ${left} more did not fit: 3 pictures, 3 MB in all.` : '')
    })().finally(() => { if (run === latest) shrinking = null })
  }
  shots.addEventListener('change', () => take([...(shots.files ?? [])]))
  // A screenshot taken to the clipboard, pasted anywhere: added to those already chosen.
  addEventListener('paste', (event) => {
    const pasted = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'))
    if (!pasted.length) return
    event.preventDefault()
    take([...(shots.files ?? []), ...pasted])
  })
}

// The way back from a refusal is the browser's own, which keeps what was written. Only where the
// form is the page before: opened by itself, the link goes to a fresh form.
document.querySelector('[data-back]')?.addEventListener('click', (event) => {
  if (!URL.canParse(document.referrer)) return
  const before = new URL(document.referrer)
  if (before.origin !== location.origin || !['/feedback/', '/feedback/more/'].includes(before.pathname)) return
  event.preventDefault()
  history.back()
})
