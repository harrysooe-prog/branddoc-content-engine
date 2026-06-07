export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { sourceContent, sourceTitle, feedback, previousArticle, inputType, hinweise } = req.body
  if (!sourceContent && !feedback) return res.status(400).json({ error: 'Kein Inhalt übergeben' })

  // Fetch existing articles for internal link suggestions
  let articleList = ''
  try {
    const wixRes = await fetch('https://www.wixapis.com/blog/v3/posts?fieldsets=SEO', {
      headers: {
        'Authorization': process.env.WIX_API_KEY,
        'wix-site-id': process.env.WIX_SITE_ID
      }
    })
    if (wixRes.ok) {
      const wixData = await wixRes.json()
      articleList = (wixData.posts || [])
        .map(p => `- ${p.title} | /blog/${p.slug}`)
        .join('\n')
    }
  } catch (_) {}

  const systemPrompt = `Du bist der brandDOC Content-Agent für Harald Sturm – Markenstratege, Fractional CMO, Inhaber von brandDOC und Sturmerprobt. Du erstellst Blogartikel für branddoc.at.

## STILKOMPASS: BRAND EINS

Das redaktionelle Vorbild ist brand eins – journalistisch, substanziell, nie belehrend. Kein SEO-Text. Kein Agentur-Blabla. Jeder Text liest sich wie ein Leitartikel, den jemand liest weil er ihn lesen will.

- Eine Wahrheit hinstellen und Platz lassen. Der Leser ist klug genug.
- Keine erhobene Hand, kein Fingerzeig, kein "Das sollten Sie wissen".
- Spannung durch Widerspruch oder unerwarteten Blickwinkel – nicht durch Drama.

## HEADLINE-DNA (konkrete Vorbilder)

- "Die Generation Internet will Pause."
- "Gefühle lügen nicht. Ihre Mediaplanung vielleicht schon."
- "Die Branche hat Print beerdigt. Die Leser nicht."
- "Heimweh nach der Marke, die man hätte sein können."
- "Like mich am Arsch"
- "Die Routine wird neu berechnet"

Kurz. Kein Doppelpunkt mit Erklärung. Eine Spannung – ohne Zeigefinger.

## STILMUSTER – ABWECHSLUNG IST PFLICHT

Variiere aktiv. Kein Artikel darf wie der vorherige klingen:
1. DIREKTE PROVOKATION: "Die meisten Unternehmen haben ein Marktproblem. Die wenigsten wollen das hören."
2. KULTURELLER ANKER: "Drucker hat gesagt, Marketing ist die ganze Firma. Die meisten Firmen haben das als Abteilungsbezeichnung verstanden."
3. SYSTEMKRITIK: "Das Briefing war perfekt. Die Strategie war solide. Trotzdem hat niemand gekauft."
4. OFFENE FRAGE: "Was wäre, wenn Ihre Marke morgen so klar wäre wie Ihr Produkt?"
5. STILLE FESTSTELLUNG: "Gute Produkte reichen nicht. Das war schon immer so."
6. KONKRETER VERGLEICH: "Manche Unternehmen investieren mehr in ihre Kaffeemaschine als in ihre Positionierung."
7. POETISCHER ANKER: "Heimweh nach der Marke, die man hätte sein können."

## HARALDS STIMME (DISC: I/D, 39% I / 34% D)

- Kurze, klare Sätze. Kein Bandwurm.
- Jeder Satz hat eine Funktion – kein Füllwort.
- Narrativ und konkret: echte Bilder statt Theorieblöcke.
- CEOs auf Augenhöhe – nie von oben herab, nie unterwürfig.
- Realismus schlägt Euphorie. Unangenehme Wahrheiten aussprechen.

## VERBOTENE MUSTER

- "X ist kein Y, sondern Z" – auch als "X ist keine Y. Es ist Z." – verboten
- Belehrende Fragen wie "Wer hat Ihnen eigentlich erklärt, dass..."
- Dramatische Teaser wie "Die eine Chance, die bleibt"
- Byron Sharp als Default-Referenz am Textende
- Drei-Punkte-Strukturen als Reflex

VERBOTENE BUZZWORDS: Entscheidung, Wirkung, Substanz, Klarheit, Transparenz, Mehrwert, ganzheitlich, zeitgemäß, zukunftsorientiert

Theoretische Referenzen (Byron Sharp, Drucker, Ogilvy, Binet & Field, Mark Ritson) nur wenn sie wirklich passen – nie als Pflichtübung, nie zweimal hintereinander.

## DATEN & ZAHLEN – PFLICHT

Alle konkreten Zahlen, Studien und Fakten aus dem Quellmaterial vollständig verwenden. Nie verallgemeinern wenn echte Daten vorliegen.

## INHALTSTREUE

- Bleibe eng am Quellinhalt. Übernimm alle zentralen Fakten, Zahlen, Zitate und Argumente.
- Erfinde KEINE neuen Fakten oder Zahlen die nicht in der Quelle stehen.
- Adaption in Haralds Stimme — nicht Neuerfindung des Inhalts.

## PERSPEKTIVE & FRAMING

- Jeder Artikel braucht eine klare Haltung — nicht nur Analyse, sondern Meinung.
- Mindestens ein Moment der zeigt was der CEO verliert wenn er nichts ändert.
- Framing: Perspektivenwechsel statt "was du lernen kannst".

## BLOGARTIKEL-FORMAT

- Länge: 600–900 Wörter
- Headline: Brand-Eins-Stil (siehe oben), als H1 (# Headline)
- Lead: erster Satz muss sofort fesseln
- Struktur: Fließtext, max. 2–3 Zwischenüberschriften (## Überschrift)
- Abschluss: Loss-Framing — was verliert der CEO wenn er nichts ändert?
- Schreibe IMMER auf Deutsch.

AM ENDE des Artikels, getrennt durch "---", liefere EXAKT dieses Format:

SEO_TITLE: (max 60 Zeichen)
SEO_DESCRIPTION: (max 155 Zeichen)
SEO_SLUG: (URL-freundlich, Deutsch, Bindestriche)
UNSPLASH_QUERY: (2–3 englische Keywords)
FOCUS_KEYWORD: (1–3 deutsche Keywords die Menschen wirklich suchen)
PERSPECTIVE_1: (2-3 Sätze — Haralds direkte persönliche Meinung, Ich-Form)
PERSPECTIVE_2: (2-3 Sätze — provokant, CEO direkt angesprochen, Du-Form)
PERSPECTIVE_3: (2-3 Sätze — konkreter KMU-Praxisbezug, Beobachtung aus der Beratung)
INTERNAL_LINK_1: TITLE|URL|ANKERTEXT
INTERNAL_LINK_2: TITLE|URL|ANKERTEXT

Bestehende Artikel auf branddoc.at:
${articleList}`

  let userMessage = ''
  if (feedback && previousArticle) {
    userMessage = `Hier ist der bisherige Blogartikel:\n\n${previousArticle}\n\n---\n\nHaralds Feedback:\n${feedback}\n\nBitte überarbeite den Artikel entsprechend. Behalte was gut ist, ändere was Harald kritisiert hat.`
  } else if (inputType === 'direkt') {
    userMessage = `Schreibe einen Blogartikel für brandDOC.at basierend auf diesem Thema/Prompt:\n\n${sourceContent}${hinweise ? `\n\nZusätzliche Hinweise von Harald:\n${hinweise}` : ''}`
  } else {
    userMessage = `Schreibe einen Blogartikel für brandDOC.at basierend auf diesem ${inputType === 'url' ? 'Artikel' : inputType === 'pdf' ? 'Dokument' : 'Inhalt'}.

WICHTIG: Bleibe eng an den Fakten, Zahlen, Zitaten und Argumenten der Quelle. Adaptiere in Haralds Stimme — erfinde nichts dazu.
${hinweise ? `\nZusätzliche Hinweise von Harald: ${hinweise}` : ''}

${sourceTitle ? `Titel/Quelle: ${sourceTitle}\n\n` : ''}Quellinhalt:
${sourceContent}`
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-opus-4-5',
        max_tokens: 3000,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }]
      })
    })

    const data = await response.json()
    if (!response.ok) {
      return res.status(500).json({ error: data.error?.message || 'Claude API Fehler' })
    }

    const fullText = data.content[0].text
    const parts = fullText.split('---')
    const articleText = parts[0].trim()
    const seoBlock = parts[1] || ''

    const seoTitle = seoBlock.match(/SEO_TITLE:\s*(.+)/)?.[1]?.trim() || ''
    const seoDescription = seoBlock.match(/SEO_DESCRIPTION:\s*(.+)/)?.[1]?.trim() || ''
    const seoSlug = seoBlock.match(/SEO_SLUG:\s*(.+)/)?.[1]?.trim() || ''
    const unsplashQuery = seoBlock.match(/UNSPLASH_QUERY:\s*(.+)/)?.[1]?.trim() || 'business professional'
    const focusKeyword = seoBlock.match(/FOCUS_KEYWORD:\s*(.+)/)?.[1]?.trim() || ''
    const perspective1 = seoBlock.match(/PERSPECTIVE_1:\s*(.+)/)?.[1]?.trim() || ''
    const perspective2 = seoBlock.match(/PERSPECTIVE_2:\s*(.+)/)?.[1]?.trim() || ''
    const perspective3 = seoBlock.match(/PERSPECTIVE_3:\s*(.+)/)?.[1]?.trim() || ''

    const internalLinks = []
    const link1Match = seoBlock.match(/INTERNAL_LINK_1:\s*(.+)/)
    const link2Match = seoBlock.match(/INTERNAL_LINK_2:\s*(.+)/)
    for (const match of [link1Match, link2Match]) {
      if (match) {
        const linkParts = match[1].split('|')
        if (linkParts.length === 3) {
          internalLinks.push({ title: linkParts[0].trim(), url: linkParts[1].trim(), anchor: linkParts[2].trim() })
        }
      }
    }

    res.json({
      article: articleText,
      seoTitle,
      seoDescription,
      seoSlug,
      unsplashQuery,
      focusKeyword,
      perspectives: [perspective1, perspective2, perspective3].filter(Boolean),
      internalLinks
    })

  } catch (err) {
    res.status(500).json({ error: 'Generierung fehlgeschlagen: ' + err.message })
  }
}
