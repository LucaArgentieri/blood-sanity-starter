// Local development: builds the site, then serves it without any provider.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { loadSite } from '../adapters/shared/blood.mjs'

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))
execFileSync('sh', [root('scripts/build.sh')], { stdio: 'inherit' })
const handle = loadSite(readFileSync(root('build/site.wasm')))

const port = Number(process.env.PORT ?? 3000)
createServer((request, response) => {
  try {
    const { pathname } = new URL(request.url, 'http://localhost')
    const result = handle({ path: pathname, preview: false })
    response.writeHead(result.status, { 'content-type': result.content_type, 'cache-control': 'no-store' })
    response.end(result.body)
  }
  catch (error) {
    console.error(error)
    response.writeHead(500).end('Internal error')
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
