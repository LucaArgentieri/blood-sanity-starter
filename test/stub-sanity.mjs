// Replaces Sanity with fixed content, for tests and CI. Import it before the adapter.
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
export const asked = []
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
