import fetch from 'node-fetch'
import * as cheerio from 'cheerio'

// Manche Seiten liefern Bots eine Login-Wand statt des Artikels.
// Dann lieber ein klarer Hinweis als ein Artikel ueber eine Anmeldeseite.
const WALLED = [
  { match: /(^|\.)linkedin\.com$/i, name: 'LinkedIn' },
  { match: /(^|\.)facebook\.com$/i, name: 'Facebook' },
  { match: /(^|\.)instagram\.com$/i, name: 'Instagram' },
  { match: /(^|\.)x\.com$/i, name: 'X' },
  { match: /(^|\.)twitter\.com$/i, name: 'X' },
  { match: /(^|\.)medium\.com$/i, name: 'Medium' }
]

const WALL_HINTS = [
  'sign in to continue', 'anmelden, um fortzufahren', 'jetzt anmelden oder registrieren',
  'join linkedin', 'bei linkedin anmelden', 'authwall', 'please enable javascript',
  'javascript is not available', 'log in to continue', 'melde dich an', 'weiter zum inhalt anmelden'
]

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'de-AT,de;q=0.9,en;q=0.8',
  'Cache-Control': 'no-cache'
}

function hostOf(url) {
  try { return new URL(url).hostname } catch { return '' }
}

// Absaetze mit echten Umbruechen einsammeln.
// cheerio .text() klebt Bloecke ohne Leerzeichen zusammen ("HeadlineErster Absatz").
function collectBlocks($, root) {
  const out = []
  root.find('h1, h2, h3, h4, p, li, blockquote, figcaption, pre').each((_, el) => {
    const t = $(el).text().replace(/\s+/g, ' ').trim()
    if (!t) return
    const tag = el.tagName ? el.tagName.toLowerCase() : ''
    if (tag === 'li') out.push('- ' + t)
    else if (tag.startsWith('h')) out.push('\n' + t)
    else out.push(t)
  })
  return out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim()
}

// LinkedIn-Artikel und viele CMS legen den Volltext als JSON-LD ab.
function fromJsonLd($) {
  let best = ''
  $('script[type="application/ld+json"]').each((_, el) => {
    let raw = $(el).contents().text()
    if (!raw) return
    let parsed
    try { parsed = JSON.parse(raw) } catch { return }
    const queue = Array.isArray(parsed) ? [...parsed] : [parsed]
    while (queue.length) {
      const node = queue.shift()
      if (!node || typeof node !== 'object') continue
      if (Array.isArray(node['@graph'])) queue.push(...node['@graph'])
      const body = node.articleBody || node.text
      if (typeof body === 'string' && body.length > best.length) best = body
    }
  })
  return best.replace(/\s*\n\s*/g, '\n').trim()
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { url } = req.body
  if (!url || typeof url !== 'string') return res.status(400).json({ error: 'URL fehlt' })

  const host = hostOf(url)
  const walled = WALLED.find(w => w.match.test(host))

  try {
    const response = await fetch(url, {
      headers: BROWSER_HEADERS,
      redirect: 'follow',
      timeout: 15000
    })

    if (!response.ok) {
      if (walled) {
        return res.status(422).json({
          error: `${walled.name} gibt den Text nicht heraus (Anmeldeschranke). Bitte den Beitrag oeffnen, den Text markieren, kopieren und im Tab "Direkt schreiben" einfuegen. Ein Screenshot im Tab "Fotos / Screenshots" geht genauso.`
        })
      }
      return res.status(422).json({ error: `Die Seite hat mit Status ${response.status} geantwortet. Bitte den Link pruefen.` })
    }

    const html = (await response.text()).slice(0, 3_000_000)
    const $ = cheerio.load(html)

    const pageTitle =
      ($('meta[property="og:title"]').attr('content') || '').trim() ||
      $('title').first().text().trim() ||
      $('h1').first().text().trim() ||
      ''

    // 1) JSON-LD Volltext, 2) semantischer Container, 3) body
    let content = fromJsonLd($)

    // Stoerendes raus, bevor extrahiert wird
    $('script, style, noscript, iframe, svg, nav, footer, header, aside, form, button, .ad, .ads, .advertisement, .cookie, .newsletter, [role="navigation"], [role="banner"], [aria-hidden="true"]').remove()

    if (content.length < 400) {
      const containers = ['article', '[itemprop="articleBody"]', 'main', '.article-body', '.post-content', '.entry-content', '#main-content']
      for (const sel of containers) {
        const node = $(sel).first()
        if (!node.length) continue
        const t = collectBlocks($, node)
        if (t.length > content.length) content = t
      }
    }

    // Letzte Reserve: og:description / meta description (nur wenn substanziell)
    if (content.length < 400) {
      const meta = ($('meta[property="og:description"]').attr('content') || $('meta[name="description"]').attr('content') || '').trim()
      if (meta.length > content.length) content = meta
    }

    if (content.length < 400) {
      const t = collectBlocks($, $('body'))
      if (t.length > content.length) content = t
    }

    const cleaned = content.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 30000)
    const lower = (cleaned + ' ' + pageTitle).toLowerCase()
    const looksWalled = WALL_HINTS.some(h => lower.includes(h))

    if (looksWalled || cleaned.length < 400) {
      if (walled) {
        return res.status(422).json({
          error: `${walled.name} gibt den Text nicht heraus (Anmeldeschranke). Bitte den Beitrag oeffnen, den Text markieren, kopieren und im Tab "Direkt schreiben" einfuegen. Ein Screenshot im Tab "Fotos / Screenshots" geht genauso.`
        })
      }
      return res.status(422).json({
        error: 'Von dieser Seite liess sich kein brauchbarer Artikeltext lesen (zu wenig Text oder Inhalt erst nach Anmeldung sichtbar). Bitte den Text kopieren und im Tab "Direkt schreiben" einfuegen.'
      })
    }

    res.json({ title: pageTitle, content: cleaned, url: response.url || url })

  } catch (err) {
    if (walled) {
      return res.status(422).json({
        error: `${walled.name} gibt den Text nicht heraus (Anmeldeschranke). Bitte den Beitrag oeffnen, den Text markieren, kopieren und im Tab "Direkt schreiben" einfuegen.`
      })
    }
    res.status(500).json({ error: 'URL konnte nicht geladen werden: ' + err.message })
  }
}
