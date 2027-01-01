# Blood Sanity Starter

Template per generare siti con frontend scritto in [Blood](https://github.com/anomalyco/blood) e contenuti gestiti da [Sanity](https://www.sanity.io/), pubblicati su Netlify.

> **Stato: sperimentale, in fase di studio.** Il repo contiene solo questo documento: l'architettura qui sotto è un'ipotesi da verificare. La roadmap e i progressi sono nelle [issue](https://github.com/LucaArgentieri/blood-sanity-starter/issues).

## Perché

Oggi parto da due template:

- [nuxt-starter](https://github.com/display-design-studio/nuxt-starter): frontend Nuxt 4, cache CDN a tag, i18n, SEO, preview di Sanity, deploy su Netlify.
- [sanity-starter](https://github.com/display-design-studio/sanity-starter): Sanity Studio con utilità di localizzazione, presentation tool e tipi generati. Lo clono dentro il primo, in `studio/`.

Voglio lo stesso modo di lavorare (un monorepo con CMS e frontend) con Blood al posto di Nuxt, e capire se ha senso.

## Obiettivi

Lo starter deve arrivare a offrire, come quello Nuxt:

| Funzione | Come la fa nuxt-starter | Ipotesi con Blood |
|---|---|---|
| Rendering | SSR con ISR | Blood compilato in WebAssembly, chiamato da una Netlify Function |
| Dati | `@nuxtjs/sanity` e GROQ tipizzato | Query GROQ e decodifica JSON in `struct` Blood |
| Cache CDN | Header Netlify e tag `doc:` / `collection:` | Stesso schema di tag e header |
| Invalidazione | Webhook Sanity firmato | Stesso webhook |
| Preview | Cookie di sessione, bozze, `no-store` | Stesso flusso |
| Visual editing | Overlay con stega | Da valutare: dipende dalle librerie JavaScript di Sanity |
| i18n | `@nuxtjs/i18n` (`en`, `it`) | Routing per lingua scritto in Blood |
| SEO | `@nuxtjs/seo` | Meta, sitemap e robots scritti in Blood |
| Testo ricco | Portable Text | Da scrivere: un renderer Portable Text → HTML |

## Architettura proposta

```
Visitatore
   │
   ▼
CDN Netlify ── cache hit ──▶ risposta
   │ miss
   ▼
Netlify Function (JavaScript, sottile)
   ├─ legge da Sanity (fetch)
   ├─ passa il JSON a Blood (WASM)
   │        └─ decodifica, routing, template ──▶ HTML + tag di cache
   └─ imposta gli header e risponde

Sanity ── webhook ──▶ Function di revalidate ──▶ purge dei tag
```

La regola: **JavaScript fa solo input e output** (rete, header, cookie, purge), **Blood fa tutta la logica** (dati, routing, HTML).

Netlify Functions non esegue Blood direttamente, per questo serve lo strato JavaScript. "Zero dipendenze" quindi non è un obiettivo di questo starter: Sanity Studio è comunque un progetto React.

## Struttura prevista

```
web/                  pacchetto Blood (query, tipi, template, routing)
netlify/functions/    adattatore JavaScript
studio/               Sanity Studio, clonato da sanity-starter
netlify.toml
```

Lo Studio si aggiunge come in nuxt-starter:

```bash
git clone https://github.com/display-design-studio/sanity-starter.git studio
rm -rf studio/.git
```

## Rischi noti

- Blood è in "early pre-alpha": nessuna compatibilità garantita prima della 1.0. La versione del compilatore va fissata.
- Compilatore disponibile per macOS 15+ su Apple Silicon e Linux (x86-64, arm64). Windows è sperimentale.
- Non è verificato che Blood si possa installare nell'ambiente di build di Netlify. L'alternativa è compilare in GitHub Actions.
- Non è verificato che un modulo WASM prodotto da Blood funzioni bene in una Netlify Function (dimensione, avvio a freddo, passaggio dei dati).
- Mancano gli equivalenti pronti di molti moduli Nuxt: vanno scritti e mantenuti.

## Quando ha senso continuare

Dopo le prime fasi lo confronto con nuxt-starter su:

- tempo per creare un sito nuovo;
- codice da mantenere, JavaScript compreso;
- tempi di risposta con e senza cache;
- numero di chiamate a Sanity e a Netlify;
- quanto si rompe aggiornando il compilatore.

Se Blood non porta un vantaggio concreto, il progetto resta un esperimento e i siti dei clienti restano su Nuxt.
