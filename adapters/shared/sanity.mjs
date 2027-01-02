// Fetches the content Blood needs for one request. Shared by every adapter.
// Localized fields (`{ en, it }`) are flattened here, so Blood only sees plain text.

export const locales = ['en', 'it']
export const defaultLocale = 'en'

const settings = () => {
  const env = process.env
  const projectId = env.SANITY_STUDIO_ID ?? env.SANITY_PROJECT_ID
  const dataset = env.SANITY_STUDIO_DATASET ?? env.SANITY_DATASET ?? 'production'
  if (!projectId) throw new Error('Set SANITY_STUDIO_ID (and SANITY_STUDIO_DATASET).')
  return { projectId, dataset, token: env.SANITY_TOKEN }
}

// `/it/about` -> { locale: 'it', slug: 'about' }; `/` -> { locale: 'en', slug: '' }
export function parsePath(path) {
  const parts = path.split('/').filter(Boolean)
  const locale = locales.includes(parts[0]) ? parts.shift() : defaultLocale
  return { locale, slug: parts.join('/') }
}

const prefix = (locale) => (locale === defaultLocale ? '' : `/${locale}`)

const link = `{
  "label": coalesce(label[$locale], label.en, ""),
  "page": ref.internalRef->{ "slug": coalesce(slug[$locale].current, slug.en.current, "") },
  "url": coalesce(ref.externalUrl, ref.url, "")
}`

const SITE = `{
  "header": *[_type == "header"][0]{ "logo": coalesce(logo.asset->url, ""), "nav": navigation[]${link} },
  "footer": *[_type == "footer"][0]{ "info": coalesce(companyInfo[$locale], companyInfo.en, ""), "nav": navigation[]${link} }
}`

const PAGE = `*[_type == "page" && slug[$locale].current == $slug][0]{
  _id,
  "title": coalesce(title[$locale], title.en, ""),
  "description": coalesce(description[$locale], description.en, ""),
  "blocks": coalesce(content[$locale], content.en, [])
}`

const HOME = `*[_type == "home"][0]{
  _id,
  "title": coalesce(title[$locale], title.en, ""),
  "description": "",
  "blocks": []
}`

async function query(groq, params, preview) {
  const { projectId, dataset, token } = settings()
  // Drafts need the token and the uncached API; published content uses the CDN.
  const draft = preview && Boolean(token)
  const host = draft ? 'api' : 'apicdn'
  const url = new URL(`https://${projectId}.${host}.sanity.io/v2025-01-01/data/query/${dataset}`)
  url.searchParams.set('query', groq)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(`$${key}`, JSON.stringify(value))
  if (draft) url.searchParams.set('perspective', 'drafts')
  const response = await fetch(url, draft ? { headers: { authorization: `Bearer ${token}` } } : {})
  if (!response.ok) throw new Error(`Sanity responded ${response.status}`)
  return (await response.json()).result
}

const toLink = (locale) => (item) => ({
  label: item.label,
  href: item.page ? `${prefix(locale)}/${item.page.slug}` : item.url,
})
const usable = (item) => item.label && item.href

// Portable Text to plain paragraphs. Rich text is a later phase.
const paragraphs = (blocks) =>
  blocks
    .filter((block) => block._type === 'block')
    .map((block) => block.children.map((span) => span.text).join(''))
    .filter(Boolean)

export async function loadRequest(path, { preview = false } = {}) {
  const { locale, slug } = parsePath(path)
  const [site, document] = await Promise.all([
    query(SITE, { locale }, preview),
    query(slug ? PAGE : HOME, slug ? { locale, slug } : { locale }, preview),
  ])
  const links = (items) => (items ?? []).map(toLink(locale)).filter(usable)

  return {
    path: slug ? `/${slug}` : '/',
    preview,
    locale,
    site: {
      logo_url: site.header?.logo ?? '',
      header_nav: links(site.header?.nav),
      footer_nav: links(site.footer?.nav),
      company_info: site.footer?.info ?? '',
    },
    found: Boolean(document),
    document: {
      id: document?._id ?? '',
      title: document?.title ?? '',
      description: document?.description ?? '',
      paragraphs: paragraphs(document?.blocks ?? []),
    },
  }
}
