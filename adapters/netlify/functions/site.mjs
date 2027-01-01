// Netlify adapter: translates between Netlify and the Blood module.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadSite } from '../../shared/blood.mjs'

const started = performance.now()
const handle = loadSite(readFileSync(join(process.cwd(), 'build/site.wasm')))
const loadMs = performance.now() - started

export default async (request) => {
  const before = performance.now()
  const result = handle({ path: new URL(request.url).pathname, preview: false })

  return new Response(result.body, {
    status: result.status,
    headers: {
      'content-type': result.content_type,
      // CDN caching and tags are mapped in Phase 4, together with the purge webhook.
      'cache-control': 'no-store',
      'server-timing': `load;dur=${loadMs.toFixed(2)}, render;dur=${(performance.now() - before).toFixed(2)}`,
    },
  })
}

export const config = { path: '/*', preferStatic: true }
