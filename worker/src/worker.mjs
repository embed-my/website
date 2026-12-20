import { readFileSync } from 'node:fs'
import { createApp } from '@missing-elements/h5p-mcp-app'
import mcp from '@missing-elements/h5p-mcp-app/package.json' with { type: 'json' }
import { EmailMessage } from 'cloudflare:email'
import { receive, SEND } from './feedback.mjs'
import { FEEDBACK, OPTIONS } from './options.mjs'

/**
 * The app server of `@missing-elements/h5p-mcp-app` as a Worker: its files ride in under `/bundle`,
 * and its pages are served beside it as static assets, which never reach this code. Beside it, the
 * feedback form's one address, which mails what a visitor wrote (`feedback.mjs`).
 */

/** Where a Worker's modules are files. */
const CARRIED = '/bundle'

/** @type {ReturnType<typeof createApp> | undefined} */
let app

export default {
  /**
   * @param {Request} request
   * @param {{ MAIL: { send(message: EmailMessage): Promise<unknown> }, FEEDBACK_LIMIT: { limit(options: { key: string }): Promise<{ success: boolean }> } }} env
   * @param {{ waitUntil(work: Promise<unknown>): void }} ctx
   * @returns {Promise<Response>}
   */
  async fetch(request, env, ctx) {
    // The form's message, before the server is started: it needs none of what the server carries.
    if (new URL(request.url).pathname === SEND) {
      return receive(request, {
        ...FEEDBACK,
        name: OPTIONS.title,
        send: (raw) => env.MAIL.send(new EmailMessage(FEEDBACK.from, FEEDBACK.to, raw)),
        // One count for every sender: it is the mailbox that is kept from a flood.
        allowed: async () => (await env.FEEDBACK_LIMIT.limit({ key: 'feedback' })).success,
        // A call ends when its visitor leaves; what is kept goes on for half a minute after.
        keep: (work) => ctx.waitUntil(work)
      })
    }
    let server
    try {
      // Started by the first call and kept while the Worker lives. One that failed to start is
      // started again by the next call.
      app ??= createApp({
        ...OPTIONS,
        version: mcp.version,
        card: readFileSync(`${CARRIED}/card.html`, 'utf8'),
        libraries: `${CARRIED}/parts`,
        references: `${CARRIED}/references`
      })
      server = await app
    } catch (error) {
      app = undefined
      // The cause goes to `wrangler tail` only, as logs are off; it holds no request's content.
      console.error('The server could not start:', error)
      // Said plainly and with nothing of the failure in it: it is the Worker's, not the caller's.
      return new Response('The server could not start\n', { status: 500, headers: { 'content-type': 'text/plain; charset=utf-8' } })
    }
    return server.fetch(request)
  }
}
