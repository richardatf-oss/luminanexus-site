export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed.' }),
    }
  }

  try {
    const ref = event.queryStringParameters && event.queryStringParameters.ref

    if (!ref) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Missing ref parameter.' }),
      }
    }

    const encodedRef = encodeURIComponent(ref)
    const url = `https://www.sefaria.org/api/v3/texts/${encodedRef}?version=source&version=translation&return_format=text_only`

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    })

    const responseText = await response.text()
    let data = {}

    try {
      data = JSON.parse(responseText)
    } catch {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Sefaria returned an unreadable response.' }),
      }
    }

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: data.error || `Sefaria request failed with status ${response.status}.`,
        }),
      }
    }

    const versions = data.versions || []
    const hebrewVersion = versions.find((item) => item.language === 'he')
    const englishVersion = versions.find((item) => item.language === 'en')
    const edition = (version) => version ? {
      title: typeof version.versionTitle === 'string' ? version.versionTitle : null,
      source: typeof version.versionSource === 'string' ? version.versionSource : null,
      license: typeof version.license === 'string' ? version.license : null,
    } : null

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=3600',
      },
      body: JSON.stringify({
        ref: data.ref || ref,
        returnedRef: typeof data.ref === 'string' ? data.ref : null,
        warnings: Array.isArray(data.warnings) ? data.warnings : null,
        heEdition: edition(hebrewVersion),
        enEdition: edition(englishVersion),
        he: hebrewVersion ? hebrewVersion.text : '',
        en: englishVersion ? englishVersion.text : '',
        sections: data.sections || [],
        toSections: data.toSections || [],
        url: `https://www.sefaria.org/${encodeURIComponent(ref.replaceAll(' ', '.'))}`,
      }),
    }
  } catch (error) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: error.message || 'Unexpected Sefaria error.',
      }),
    }
  }
}
