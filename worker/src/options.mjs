/**
 * EmbedMy Lesson's own choices for the app server: its name, the play page it serves itself, the
 * build page on missing-elements.github.io, which the h5p-author skill sends people to as well, and
 * the card's own origin, which ChatGPT asks for to submit an app.
 * The Worker and its test start the server with the same.
 */
export const OPTIONS = {
  title: 'EmbedMy Lesson',
  site: 'https://mcp.embed-my.org',
  build: 'https://missing-elements.github.io/h5p/build/',
  domain: 'https://mcp.embed-my.org'
}

/**
 * The feedback form's mail: from an address of the site's domain, which Cloudflare's Email Routing
 * sends for, to the mailbox the site gives as its contact. `wrangler.jsonc` binds that one address.
 */
export const FEEDBACK = {
  from: 'feedback@embed-my.org',
  to: 'alekswebnet@proton.me'
}
