# Blood Sanity Starter

A template for generating websites with a frontend written in [Blood](https://github.com/anomalyco/blood) and content managed in [Sanity](https://www.sanity.io/). It deploys to Netlify by default and is designed to work with other providers.

> **Status: experimental.** The site renders real Sanity content (home, pages, header, footer, `en`/`it`) on Netlify functions. Caching, preview and rich text are not implemented yet. Roadmap and progress are tracked in [issue #1](https://github.com/LucaArgentieri/blood-sanity-starter/issues/1).

## Why

Today I start from two templates:

- [nuxt-starter](https://github.com/display-design-studio/nuxt-starter): Nuxt 4 frontend, tag-based CDN caching, i18n, SEO, Sanity preview, deployed on Netlify.
- [sanity-starter](https://github.com/display-design-studio/sanity-starter): Sanity Studio with localization utilities, Presentation tool and generated types. I clone it into the first one, as `studio/`.

I want the same way of working (one monorepo with CMS and frontend) with Blood instead of Nuxt, and to find out whether it makes sense. nuxt-starter is the reference, not a specification to copy line by line.

## Goals

| Feature | In nuxt-starter | Planned with Blood |
|---|---|---|
| Rendering | SSR with ISR | Blood compiled to WebAssembly, called by a serverless function |
| Data | `@nuxtjs/sanity`, typed GROQ | GROQ queries, JSON decoded into Blood `struct`s |
| CDN cache | Netlify headers, `doc:` / `collection:` tags | Same tags, headers set by the provider adapter |
| Invalidation | Signed Sanity webhook | Same webhook |
| Preview | Session cookie, drafts, `no-store` | Same flow |
| Visual editing | Stega and click-to-edit overlay | Same Sanity libraries, used from JavaScript |
| i18n | `@nuxtjs/i18n` (`en`, `it`) | Locale routing written in Blood |
| SEO | `@nuxtjs/seo` | Meta, sitemap and robots written in Blood |
| Rich text | Portable Text | Portable Text to HTML renderer, to be written |
| Hosting | Netlify | Netlify first, other providers through adapters |

## Proposed architecture

```
Visitor
   |
   v
Provider CDN -- cache hit --> response
   | miss
   v
Provider adapter (thin JavaScript)
   |- reads from Sanity
   |- passes the JSON to Blood (WASM)
   |      `- decoding, routing, templates --> status, HTML, cache tags
   `- translates the result into provider headers and responds

Sanity -- webhook --> revalidate function --> purge by tag
```

The rule: **JavaScript only does input and output** (network, headers, cookies, purge), **Blood does all the logic** (data, routing, HTML).

## Provider agnostic

Blood never knows where it is running. It returns a neutral result (status, body, cache policy, cache tags) and an adapter translates it.

An adapter is responsible for:

- running the WASM module on the provider's runtime;
- mapping the cache policy and tags to the provider's headers;
- purging by tag;
- reading environment variables and cookies.

Netlify is the default and the first adapter. Vercel and Cloudflare come next, selected with an environment variable, similar to `NUXT_CACHE_PROVIDER` in nuxt-starter. A provider counts as supported only once it has been verified on a real deployment.

## Keeping costs low

Hosting cost is a design constraint. On Netlify's credit-based plans, production deploys, function compute, bandwidth and web requests all consume credits.

- Pages are cached on the CDN for a long time, so the function runs only on a cache miss.
- Publishing in Sanity purges cache tags. It does not trigger a new deploy.
- Static assets never go through a function, and images come from the Sanity CDN.
- Commits that do not change the site do not deploy.
- Development happens on `dev`; `main` receives only approved changes and deploys to production.

## Visual editing

It needs three pieces:

| Piece | Where it runs | Role |
|---|---|---|
| Presentation tool (`sanity`) | Studio | Shows the site in an iframe and opens the matching field |
| Stega (`@sanity/client`) | Adapter, preview only | Hides the source of each value inside the string |
| Overlay (`@sanity/visual-editing`) | Browser, preview only | Makes the values clickable |

The Studio side already exists in sanity-starter. Still to verify: that the invisible stega characters survive JSON decoding and HTML rendering in Blood, and that values used for logic (slugs, enums) are cleaned first.

Public visitors get no overlay script and no stega.

## Structure

```
web/                  Blood package: contract, routing, templates, tests
adapters/shared/      runs the Blood module, used by every adapter
adapters/netlify/     default adapter
scripts/              build, local server, Studio setup
test/                 adapter tests
studio/               Sanity Studio, added per project
```

## Getting started

Needs [Blood](https://blood-lang.org) 0.0.30, `clang`, `wasm-ld` and Node.

Copy `.env.example` to `.env` and set `SANITY_STUDIO_ID` and `SANITY_STUDIO_DATASET`. The dataset must be public for now. On Netlify, set the same two variables in the site settings.

```bash
node scripts/dev.mjs      # build and serve on http://localhost:3000
sh scripts/add-studio.sh  # add the Studio from sanity-starter
```

The Studio is copied without its git history, so the original repository is never touched. Restart `dev.mjs` after changing Blood code.

## Provider contract

Blood exports one function: JSON in, JSON out (`web/contract.blood`). The adapter fetches the content from Sanity (`adapters/shared/sanity.mjs`) and flattens localized fields; Blood only routes and renders.

| Request | Response |
|---|---|
| `path`, without the locale prefix | `status` |
| `preview` | `content_type` |
| `locale` | `body` |
| `site`: logo, header and footer links, company info | |
| `found`, `document`: id, title, description, paragraphs | |
| | `cache`: `public` or `no-store` |
| | `tags`: cache tags, for example `document:<id>` |

For now the adapters send `no-store` for every response; `cache` and `tags` are mapped to provider headers together with the purge webhook.

## Verified so far

With Blood 0.0.30 on GitHub Actions (Ubuntu 24.04):

- the compiler installs, and checks and tests a package using `html`;
- it builds a WebAssembly module with no imports (about 107 KB in the first spike);
- Node calls it with JSON in and HTML out, with escaping applied;
- zero-width characters like those used by stega survive the round trip.

On Netlify:

- the build compiles Blood, after installing `clang` and `wasm-ld` without root (the build image has no `clang`);
- a Netlify Function runs the WebAssembly module.

## Known risks

- Blood is "early pre-alpha": no compatibility guarantees before 1.0. The compiler version must be pinned.
- The compiler is available for macOS 15+ on Apple Silicon and Linux (x86-64, arm64). Windows is experimental.
- The Netlify build downloads `clang` and `wasm-ld` from conda-forge, one more external dependency. Other providers' build environments are not verified; the alternative is building in GitHub Actions.
- Not measured yet: cold start on Netlify. Not verified: other providers' functions.
- Many Nuxt modules have no ready-made equivalent: they have to be written and maintained.

"Zero dependencies" is not a goal: Sanity Studio is a React project, and the adapters and visual editing use JavaScript libraries.

## When it is worth continuing

After the first phases I compare it with nuxt-starter on:

- time to create a new site;
- code to maintain, JavaScript included;
- response times with and without cache;
- number of calls to Sanity and to the provider;
- how much breaks when the compiler is upgraded.

If Blood brings no concrete advantage, this stays an experiment and client sites stay on Nuxt.
