const TORAH_REFERENCE = /\b(Genesis|Exodus|Leviticus|Numbers|Deuteronomy)\s+(\d+):(\d+)(?:\s*[-–—]\s*(?:(\d+):)?(\d+))?\b/i;

export function selectedTorahReference(question) {
  const match = String(question || '').match(TORAH_REFERENCE);
  if (!match) return '';
  const book = match[1][0].toUpperCase() + match[1].slice(1).toLowerCase();
  const end = match[5] ? `-${match[4] && match[4] !== match[2] ? `${match[4]}:` : ''}${match[5]}` : '';
  return `${book} ${match[2]}:${match[3]}${end}`;
}

function textLines(value) {
  return (Array.isArray(value) ? value.flat(Infinity) : [value])
    .filter(item => typeof item === 'string')
    .map(item => item.replace(/<[^>]*>/g, '').trim());
}

export async function loadStudyPassage(reference, { fetcher = fetch } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetcher(`https://www.sefaria.org/api/v3/texts/${encodeURIComponent(reference)}?version=source&version=translation&return_format=text_only`, {
      signal: controller.signal, headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw Error('The selected passage is unavailable.');
    const data = await response.json();
    if (selectedTorahReference(data?.ref) !== reference || !Array.isArray(data?.versions)) {
      throw Error('The source did not match the selected passage.');
    }
    const he = textLines(data.versions.find(version => version.language === 'he')?.text);
    const en = textLines(data.versions.find(version => version.language === 'en')?.text);
    if (![...he, ...en].some(line => line.length)) throw Error('The selected passage is empty.');
    if (he.join('\n').length + en.join('\n').length > 24000) throw Error('Choose a shorter passage for this study question.');
    return { reference, he, en };
  } finally { clearTimeout(timeout); }
}

export function checkHebrewWordField(answer, evidence) {
  const normalize = text => text.normalize('NFD').replace(/[\u0591-\u05af\u05bd]/g, '').replace(/\s+/g, ' ').trim();
  const source = normalize((evidence?.he || []).join(' '));
  return answer.replace(/(^|\n)((?:\*\*)?Hebrew word(?: \(optional\))?(?::\*\*|\*\*:|:)[ \t]*)([^\n]*)/gi,
    (field, prefix, heading, text) => {
      const words = text.match(/[\u0591-\u05f4]+(?:[ \t]+[\u0591-\u05f4]+)*/gu) || [];
      if (!words.length) return field;
      const exact = source && words.every(word => {
        const index = source.indexOf(normalize(word));
        return index >= 0 && !/[\u0590-\u05ff]/u.test(source[index - 1] || '') &&
          !/[\u0590-\u05ff]/u.test(source[index + normalize(word).length] || '');
      });
      return exact ? field : `${prefix}${heading}Choose a word directly from the linked Hebrew passage.`;
    });
}
