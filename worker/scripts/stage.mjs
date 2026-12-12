// Gathers what the Worker reads as it runs into staged/, which wrangler.jsonc attaches as modules,
// and the pages it serves into assets/: each from the installed packages.
import { existsSync } from 'node:fs'
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { earlier } from './earlier.mjs'

const staged = fileURLToPath(new URL('../staged/', import.meta.url))
const assets = fileURLToPath(new URL('../assets/', import.meta.url))
/** Where the package's pages are served: the card asks its site for the play page at h5p/play/. */
const PAGES = 'h5p'
/** Where an installed package's file is. @param {string} specifier */
const at = (specifier) => fileURLToPath(import.meta.resolve(specifier))

const parts = dirname(at('@missing-elements/h5p-libraries/parts/index.json'))
const references = dirname(at('@missing-elements/h5p-author/references/authoring.md'))
const author = dirname(references)
const app = dirname(at('@missing-elements/h5p-mcp-app/package.json'))
const card = join(app, 'lib', 'card.html')
const pages = join(app, 'dist')

await rm(staged, { recursive: true, force: true })
await mkdir(staged, { recursive: true })
await cp(parts, join(staged, 'parts'), { recursive: true })
// The skill, served over MCP (#280): every .md file in its references/, and SKILL.md and LICENSE.
await cp(references, join(staged, 'references'), { recursive: true, filter: async (from) => from.endsWith('.md') || (await stat(from)).isDirectory() })
await cp(join(author, 'SKILL.md'), join(staged, 'SKILL.md'))
await cp(join(author, 'LICENSE'), join(staged, 'LICENSE'))
await cp(card, join(staged, 'card.html'))

// The pages as the package ships them, play/ and build/ with the assets/ they share, and what is
// this Worker's own to serve (public/).
await rm(assets, { recursive: true, force: true })
await cp(pages, join(assets, PAGES), { recursive: true })
// Beside the assets, the hashed files of the earlier releases (earlier.mjs): a page opened before
// a release asks for them after it. A name holds its file's hash, so none takes another's place.
// What keeps its name across releases, a release's notice and its licence lists, goes under
// earlier/<version>/, laid out as the release had it.
let kept = 0
for (const { version, dist } of earlier()) {
  const own = join(assets, PAGES, 'earlier', version)
  await cp(join(dist, 'NOTICE.txt'), join(own, 'NOTICE.txt'))
  for (const name of await readdir(join(dist, 'assets'))) {
    const now = join(assets, PAGES, 'assets', name)
    if (name.endsWith('.txt')) await cp(join(dist, 'assets', name), join(own, 'assets', name))
    else if (!existsSync(now)) {
      await cp(join(dist, 'assets', name), now)
      kept++
    }
  }
}
await cp(fileURLToPath(new URL('../public/', import.meta.url)), assets, { recursive: true })

const names = async (/** @type {string} */ folder, /** @type {string} */ ending) => (await readdir(join(staged, folder))).filter((name) => name.endsWith(ending))
const [libraries, types] = [await names('parts', '.h5p'), await names(join('references', 'types'), '.md')]
if (!libraries.length || !types.length) throw new Error(`Nothing to carry: ${libraries.length} parts and ${types.length} type files in ${staged}`)
let bytes = 0
for (const name of await readdir(staged, { recursive: true })) {
  const file = await stat(join(staged, name))
  if (file.isFile()) bytes += file.size
}
const served = (await readdir(join(assets, PAGES), { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile()).length
if (!(await stat(join(assets, PAGES, 'play', 'index.html'))).isFile()) throw new Error(`No play page in ${assets}`)
console.log(`Staged ${libraries.length} parts, the skill with ${types.length} type files, and the card: ${(bytes / 1048576).toFixed(1)} MB; the pages, ${served} files, to serve, ${kept} of them earlier releases' own`)
