// Run after scripts/build.sh, from the repository root.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const { default: netlify } = await import('../adapters/netlify/functions/site.mjs')
const get = (path) => netlify(new Request(`https://example.com${path}`))

test('home page', async () => {
  const response = await get('/')
  assert.equal(response.status, 200)
  assert.match(await response.text(), /<h1>Blood Sanity Starter<\/h1>/)
})

test('unknown path', async () => {
  assert.equal((await get('/missing')).status, 404)
})
