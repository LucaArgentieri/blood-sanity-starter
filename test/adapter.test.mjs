// Run after scripts/build.sh, from the repository root. Sanity is replaced by a stub.
import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.SANITY_STUDIO_ID = 'test'
process.env.SANITY_STUDIO_DATASET = 'production'

const site = {
  header: { logo: '', nav: [{ label: 'Hello <World>', page: { slug: 'hello-world' }, url: '' }] },
  footer: { info: 'Acme & Co', nav: [] },
}
const documents = {
  home: { _id: 'home', title: 'Home', description: '', blocks: [] },
  page: {
    _id: 'page-1',
    title: 'Hello World',
    description: 'About',
    blocks: [{ _type: 'block', children: [{ text: 'Hel' }, { text: 'lo' }] }],
  },
}
const asked = []
globalThis.fetch = async (url) => {
  const query = new URL(url).searchParams
  const groq = query.get('query')
  asked.push({ host: new URL(url).host, locale: query.get('$locale'), slug: query.get('$slug') })
  const result = groq.includes('"header"')
    ? site
    : groq.includes('_type == "home"')
      ? documents.home
      : query.get('$slug') === '"hello-world"' ? documents.page : null
  return Response.json({ result })
}

const { default: netlify } = await import('../adapters/netlify/functions/site.mjs')
const get = (path) => netlify(new Request(`https://example.com${path}`))

test('home page comes from the home document', async () => {
  const response = await get('/')
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /<h1>Home<\/h1>/)
  assert.match(html, /<a href="\/hello-world">Hello &lt;World&gt;<\/a>/)
  assert.match(html, /Acme &amp; Co/)
})

test('a page is found by slug and rendered from its blocks', async () => {
  const response = await get('/hello-world')
  assert.equal(response.status, 200)
  assert.match(await response.text(), /<p>Hello<\/p>/)
})

test('the locale prefix selects the language', async () => {
  await get('/it/hello-world')
  assert.equal(asked.at(-1).locale, '"it"')
  assert.equal(asked.at(-1).slug, '"hello-world"')
})

test('published content uses the CDN', async () => {
  await get('/')
  assert.ok(asked.every((call) => call.host.includes('apicdn')))
})

test('unknown path', async () => {
  assert.equal((await get('/missing')).status, 404)
})

test('Sanity failing is a 502, not a crash', async () => {
  const fetchBefore = globalThis.fetch
  globalThis.fetch = async () => new Response('boom', { status: 500 })
  try {
    assert.equal((await get('/')).status, 502)
  }
  finally {
    globalThis.fetch = fetchBefore
  }
})
