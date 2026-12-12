// The app server's earlier releases whose hashed files stay served beside the current one's
// (README.md): each is a devDependency of package.json under a name of its own,
// `h5p-mcp-app-<version>`, pinned exactly, as the current release is.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const PINNED = /^npm:@missing-elements\/h5p-mcp-app@(\d+\.\d+\.\d+)$/
const installed = createRequire(import.meta.url)

/**
 * The earlier releases package.json names, each with the `dist/` it shipped. One whose name does
 * not say the version it is pinned to is refused, and so is one so named that is not pinned exactly:
 * an update that moved the pin, or loosened it, would leave that release's files out and say nothing.
 * @returns {Array<{ version: string, dist: string }>}
 */
export function earlier() {
  /** @type {{ devDependencies?: Record<string, string> }} */
  const { devDependencies = {} } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  /** @type {Array<{ version: string, dist: string }>} */
  const releases = []
  for (const [name, pin] of Object.entries(devDependencies)) {
    const version = PINNED.exec(pin)?.[1]
    if (!version) {
      if (name.startsWith('h5p-mcp-app-')) throw new Error(`package.json pins ${name} as ${pin}: an earlier release is pinned exactly, npm:@missing-elements/h5p-mcp-app@<version>`)
      continue
    }
    if (name !== `h5p-mcp-app-${version}`) throw new Error(`package.json names ${pin} as ${name}: an earlier release is named by its version, h5p-mcp-app-${version}`)
    releases.push({ version, dist: join(dirname(installed.resolve(`${name}/package.json`)), 'dist') })
  }
  return releases
}
