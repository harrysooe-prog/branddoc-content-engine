// --- Titelbild: Unsplash-Bild in die Wix-Medien laden und als Beitragsbild setzen ---
const wixHeaders = () => ({
  'Content-Type': 'application/json',
  'Authorization': process.env.WIX_API_KEY,
  'wix-site-id': process.env.WIX_SITE_ID
})
const warten = ms => new Promise(r => setTimeout(r, ms))

function bildAdresse(image, imageUrl) {
  if (image?.raw) return image.raw + (image.raw.includes('?') ? '&' : '?') + 'w=1600&q=80&fm=jpg&fit=max'
  return image?.url || imageUrl || null
}

async function titelbildHochladen(adresse, slug) {
  const imp = await fetch('https://www.wixapis.com/site-media/v1/files/import', {
    method: 'POST',
    headers: wixHeaders(),
    body: JSON.stringify({ url: adresse, mimeType: 'image/jpeg', mediaType: 'IMAGE', displayName: (slug || 'titelbild') + '.jpg' })
  })
  const impText = await imp.text()
  if (!imp.ok) throw new Error('Bild-Import: ' + (impText || imp.status))
  let datei = JSON.parse(impText).file
  for (let i = 0; i < 15 && datei?.operationStatus === 'PENDING'; i++) {
    await warten(1500)
    const g = await fetch('https://www.wixapis.com/site-media/v1/files/' + encodeURIComponent(datei.id), { headers: wixHeaders() })
    if (g.ok) datei = (await g.json()).file
  }
  if (datei?.operationStatus === 'FAILED') throw new Error('Wix konnte das Bild nicht verarbeiten')
  const img = datei?.media?.image?.image || {}
  return { id: img.id || datei.id, url: img.url || datei.url, width: img.width, height: img.height }
}

// Unsplash verlangt, dass die Nutzung eines Bildes gemeldet wird
async function unsplashMelden(image) {
  if (!image?.downloadUrl || !process.env.UNSPLASH_ACCESS_KEY) return
  try { await fetch(image.downloadUrl, { headers: { Authorization: 'Client-ID ' + process.env.UNSPLASH_ACCESS_KEY } }) } catch (_) {}
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  const { title, article, seoTitle, seoDescription, seoSlug, focusKeyword, saveAsDraft, imageUrl, imageAlt, image } = req.body

  const emptyParagraph = { type: 'PARAGRAPH', nodes: [{ type: 'TEXT', textData: { text: '' } }] }

  // Build rich content nodes
  const contentNodes = []
  const allLines = article.split('\n').filter(l => l.trim())
  const firstIsH1 = allLines[0]?.trim().startsWith('# ') && !allLines[0]?.trim().startsWith('## ')
  const lines = firstIsH1 ? allLines.slice(1) : allLines

  for (const line of lines) {
    const trimmed = line.trim()
    if (trimmed.startsWith('### ')) {
      contentNodes.push(emptyParagraph)
      contentNodes.push({ type: 'HEADING', headingData: { level: 3 }, nodes: [{ type: 'TEXT', textData: { text: trimmed.slice(4) } }] })
      contentNodes.push(emptyParagraph)
    } else if (trimmed.startsWith('## ')) {
      contentNodes.push(emptyParagraph)
      contentNodes.push({ type: 'HEADING', headingData: { level: 2 }, nodes: [{ type: 'TEXT', textData: { text: trimmed.slice(3) } }] })
      contentNodes.push(emptyParagraph)
    } else if (trimmed.startsWith('# ')) {
      contentNodes.push(emptyParagraph)
      contentNodes.push({ type: 'HEADING', headingData: { level: 1 }, nodes: [{ type: 'TEXT', textData: { text: trimmed.slice(2) } }] })
      contentNodes.push(emptyParagraph)
    } else if (trimmed.startsWith('„') || trimmed.startsWith('"')) {
      contentNodes.push(emptyParagraph)
      contentNodes.push({
        type: 'BLOCKQUOTE',
        nodes: [{
          type: 'PARAGRAPH',
          nodes: [{
            type: 'TEXT',
            textData: {
              text: trimmed,
              decorations: [{ type: 'ITALIC' }]
            }
          }]
        }]
      })
      contentNodes.push(emptyParagraph)
    } else {
      contentNodes.push({ type: 'PARAGRAPH', nodes: [{ type: 'TEXT', textData: { text: trimmed } }] })
      contentNodes.push(emptyParagraph)
    }
  }

  // Bildnachweis (Unsplash-Regel)
  if (image?.author) {
    contentNodes.push(emptyParagraph, { type: 'PARAGRAPH', nodes: [{ type: 'TEXT', textData: { text: 'Titelbild: Foto von ' + image.author + ' auf Unsplash', decorations: [{ type: 'ITALIC' }] } }] })
  }

  // Fixed author bio
  contentNodes.push(
    emptyParagraph,
    { type: 'DIVIDER', dividerData: {} },
    emptyParagraph,

    // Zeile 1: Name + Titel (fett)
    {
      type: 'PARAGRAPH',
      nodes: [{
        type: 'TEXT',
        textData: {
          text: 'Hallo, ich bin Harald Sturm 👋 Ich bin Marken-Arzt – und Sparringpartner für KMU, CEOs & CMOs.',
          decorations: [{ type: 'BOLD' }]
        }
      }]
    },
    emptyParagraph,

    // Zeile 2: Bio mit teilweise fettem Text
    {
      type: 'PARAGRAPH',
      nodes: [
        { type: 'TEXT', textData: { text: 'Ich decodiere, warum starke Unternehmen unter ihrem Wert wahrgenommen werden – und begleite sie mit ' } },
        { type: 'TEXT', textData: { text: '100 % Fokus auf Marke, Kommunikation & Sales', decorations: [{ type: 'BOLD' }] } },
        { type: 'TEXT', textData: { text: ' dabei, das zu ändern. Beratend oder als Fractional CMO.' } }
      ]
    },
    emptyParagraph,

    // Zeile 3: These mit fettem Label
    {
      type: 'PARAGRAPH',
      nodes: [
        { type: 'TEXT', textData: { text: 'Meine These: ', decorations: [{ type: 'BOLD' }] } },
        { type: 'TEXT', textData: { text: 'Jedes Unternehmen ist besser als sein Marktauftritt. Wer seine Marke alle zwei Jahre neu erfindet, zahlt jedes Mal die Anlaufkosten – und erntet nie den Zinseszins.' } }
      ]
    },
    emptyParagraph,

    // Zeile 4: E-Mail als Link
    {
      type: 'PARAGRAPH',
      nodes: [{
        type: 'TEXT',
        textData: {
          text: 'branddoc@sturmerprobt.com',
          decorations: [{
            type: 'LINK',
            linkData: { link: { url: 'mailto:branddoc@sturmerprobt.com' } }
          }]
        }
      }]
    },

    // Zeile 5: Telefon als Link
    {
      type: 'PARAGRAPH',
      nodes: [{
        type: 'TEXT',
        textData: {
          text: '+43 7712 60 750',
          decorations: [{
            type: 'LINK',
            linkData: { link: { url: 'tel:+437712607500' } }
          }]
        }
      }]
    },
    emptyParagraph
  )

  const draftPayload = {
    draftPost: {
      title: title || seoTitle,
      memberId: '1df8a1bf-27b1-4c1d-bcd9-231133ed3297',
      slug: seoSlug,
      excerpt: seoDescription,
      richContent: { nodes: contentNodes },
      seoData: {
        title: seoTitle,
        description: seoDescription,
        tags: [
          { type: 'title', children: seoTitle },
          { type: 'meta', props: { name: 'description', content: seoDescription } },
          ...(focusKeyword ? [{ type: 'meta', props: { name: 'keywords', content: focusKeyword } }] : [])
        ]
      }
    }
  }

  try {
    // Titelbild übertragen – klappt das nicht, wird der Artikel trotzdem angelegt
    let hinweis = null
    const adresse = bildAdresse(image, imageUrl)
    if (adresse) {
      try {
        const tb = await titelbildHochladen(adresse, seoSlug)
        const alt = image?.alt || imageAlt || title || ''
        draftPayload.draftPost.media = { wixMedia: { image: { id: tb.id, url: tb.url, width: tb.width, height: tb.height } }, displayed: true, custom: true, altText: alt }
        draftPayload.draftPost.heroImage = { id: tb.id, url: tb.url, altText: alt }
      } catch (e) {
        hinweis = 'Titelbild konnte nicht übertragen werden (' + e.message + ')'
      }
    }

    const entwurfAnlegen = () => fetch('https://www.wixapis.com/blog/v3/draft-posts', {
      method: 'POST',
      headers: wixHeaders(),
      body: JSON.stringify(draftPayload)
    })

    let draftResponse = await entwurfAnlegen()
    if (!draftResponse.ok && draftPayload.draftPost.media) {
      // Falls Wix die Bildangaben ablehnt: ohne Bild erneut versuchen
      hinweis = 'Wix hat das Titelbild abgelehnt (' + (await draftResponse.text()).slice(0, 200) + ')'
      delete draftPayload.draftPost.media
      delete draftPayload.draftPost.heroImage
      draftResponse = await entwurfAnlegen()
    }

    const draftText = await draftResponse.text()
    let draftData = {}
    try { draftData = JSON.parse(draftText) } catch (_) {}
    await unsplashMelden(image)

    if (!draftResponse.ok) {
      return res.status(500).json({ error: 'Entwurf fehlgeschlagen', detail: draftText || `HTTP ${draftResponse.status}` })
    }

    const draftId = draftData.draftPost?.id

    if (saveAsDraft) {
      return res.json({ success: true, postId: draftId, postUrl: null, hinweis })
    }

    const publishResponse = await fetch(`https://www.wixapis.com/blog/v3/draft-posts/${draftId}/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': process.env.WIX_API_KEY,
        'wix-site-id': process.env.WIX_SITE_ID
      }
    })

    const publishText = await publishResponse.text()
    let publishData = {}
    try { publishData = JSON.parse(publishText) } catch (_) {}

    if (!publishResponse.ok) {
      return res.status(500).json({ error: 'Veröffentlichen fehlgeschlagen', detail: publishText || `HTTP ${publishResponse.status}` })
    }

    res.json({ success: true, postId: publishData.post?.id, postUrl: publishData.post?.url, hinweis })

  } catch (err) {
    res.status(500).json({ error: 'Publishing fehlgeschlagen: ' + err.message })
  }
}
