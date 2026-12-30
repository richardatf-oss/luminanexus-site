import { BOOKS } from "../../../public/torah-corpus-integrity.js";
import { MAM_EXPECTED_COUNTS } from "../../../public/torah-corpus-mam-manifest.js";

const canonicalBooks = new Map(BOOKS.map(({name}) => [name.toLowerCase(), name]));
for (const name of [...canonicalBooks.values()]) {
  if (/^I{1,2} /.test(name)) {
    canonicalBooks.set(name.replace(/^II /, '2 ').replace(/^I /, '1 ').toLowerCase(), name);
  }
}
canonicalBooks.set('psalm', 'Psalms');
const bookPattern = [...canonicalBooks.keys()].sort((a,b)=>b.length-a.length).join('|');
const TANAKH_REFERENCE = new RegExp(`\\b(${bookPattern})\\s+(\\d+):(\\d+)(?:\\s*[-–—]\\s*(?:(\\d+):)?(\\d+))?\\b`, 'i');

export function selectedTorahReference(question) {
  const match = String(question || '').match(TANAKH_REFERENCE);
  if (!match) return '';
  const book = canonicalBooks.get(match[1].toLowerCase());
  const end = match[5] ? `-${match[4] && match[4] !== match[2] ? `${match[4]}:` : ''}${match[5]}` : '';
  return `${book} ${match[2]}:${match[3]}${end}`;
}

// Use the existing pinned Sefaria/Masoretic chapter structure, not the
// provider's returned array length, to calculate the requested verse slots.
export function passageShape(reference) {
  const match = /^(.+) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/u.exec(reference);
  const counts = match && MAM_EXPECTED_COUNTS[match[1]];
  if (!counts) throw Error('Invalid biblical passage.');
  const [,book,chapter,verse,lastChapter,lastVerse] = match;
  const start = [Number(chapter), Number(verse)];
  const end = [Number(lastChapter || chapter), Number(lastVerse || verse)];
  const valid = ([c,v]) => Number.isSafeInteger(c) && Number.isSafeInteger(v) &&
    c >= 1 && c <= counts.length && v >= 1 && v <= counts[c-1];
  if (!valid(start) || !valid(end) || end[0] < start[0] ||
      (end[0] === start[0] && end[1] < start[1])) throw Error('Invalid biblical passage.');
  const chapters=[], verseRefs=[];
  for (let c=start[0]; c<=end[0]; c++) {
    const first=c===start[0]?start[1]:1, last=c===end[0]?end[1]:counts[c-1];
    chapters.push(last-first+1);
    for(let v=first;v<=last;v++) verseRefs.push(`${book} ${c}:${v}`);
  }
  return {book,start,end,chapters,verseRefs};
}

function cleanLine(value) {
  const text = (value || '').replace(/<[^>]*>/g, '')
    .replace(/&(?:nbsp|thinsp|ensp|emsp|#160|#xA0);/gi, ' ').trim();
  // A blank, dash-only omission, or punctuation-only placeholder is not text.
  return /[\p{L}\p{N}]/u.test(text) ? text : '';
}

function languageSlots(versions, language, shape) {
  const matching = versions.filter(version => version?.language === language);
  if (!matching.length) return Array(shape.verseRefs.length).fill('');
  if (matching.length !== 1) throw Error('The source returned ambiguous language editions.');
  const value=matching[0].text;
  function chapterSlots(data,count) {
    const slots=typeof data==='string' && count===1 ? [data] : data;
    if (!Array.isArray(slots) || slots.length!==count ||
        slots.some(slot=>slot!==null&&typeof slot!=='string')) {
      throw Error('The source returned incomplete or unexpected verse slots.');
    }
    return slots.map(cleanLine);
  }
  if (shape.chapters.length===1) return chapterSlots(value,shape.chapters[0]);
  if (!Array.isArray(value) || value.length!==shape.chapters.length) {
    throw Error('The source returned incomplete or unexpected chapter slots.');
  }
  return value.flatMap((chapter,i)=>chapterSlots(chapter,shape.chapters[i]));
}

export function validateStudyPassage(data, reference) {
  const shape=passageShape(reference);
  const coordinate=(actual,expected)=>Array.isArray(actual)&&actual.length===2&&
    actual.every((part,i)=>String(part)===String(expected[i]));
  if (data?.ref!==reference || data?.indexTitle!==shape.book ||
      !coordinate(data.sections,shape.start) || !coordinate(data.toSections,shape.end) ||
      data.isSpanning!==(shape.chapters.length>1) || !Array.isArray(data.versions) ||
      !Array.isArray(data.warnings) || data.warnings.length) {
    throw Error('The source did not confirm the exact selected passage.');
  }
  const he=languageSlots(data.versions,'he',shape), en=languageSlots(data.versions,'en',shape);
  if (![...he,...en].some(line=>line.length)) throw Error('The selected passage is empty.');
  if (he.join('\n').length + en.join('\n').length > 24000) throw Error('Choose a shorter passage for this study question.');
  return {reference,verseRefs:shape.verseRefs,he,en,missing:{
    he:shape.verseRefs.filter((_,i)=>!he[i]),
    en:shape.verseRefs.filter((_,i)=>!en[i]),
  }};
}

export async function loadStudyPassage(reference, { fetcher = fetch } = {}) {
  passageShape(reference); // Reject impossible references before network access.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetcher(`https://www.sefaria.org/api/v3/texts/${encodeURIComponent(reference)}?version=source&version=translation&return_format=text_only`, {
      signal: controller.signal, headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw Error('The selected passage is unavailable.');
    return validateStudyPassage(await response.json(), reference);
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
