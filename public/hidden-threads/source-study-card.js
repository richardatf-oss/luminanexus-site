import { EVIDENCE_KIND_DESCRIPTIONS } from './study-data.js';

export const SOURCE_STUDY_CARD_SCHEMA='lumina-hidden-threads-source-card-0.1';
export const CATALOG_PATH='/hidden-threads/gems.json';
const NORMALIZATION_METHOD='Extract square Hebrew letter sequences and their attached Hebrew combining marks from the displayed label, preserve exact token text and UTF-16 offsets, then remove only Hebrew combining marks in NFD and return NFC consonantal text, preserving final letter forms. Do not transliterate ancient glyphs, Greek, Latin, or other languages; do not concatenate across punctuation or words. This is a comparison aid, not an attested source transcription or executable program.';

export async function catalogProvenance(bytes){
  // Hash the exact response bytes already needed by the reader; do not make a
  // second request. Crypto may be unavailable in insecure/limited contexts.
  let sha256=null;
  try{
    const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    sha256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  }catch{}
  return {
    relativePath:CATALOG_PATH,
    byteLength:bytes.byteLength,
    sha256,
    digestStatus:sha256?'computed':'unavailable',
    method:'SHA-256 of the exact fetched UTF-8 catalog response bytes; not a digest of the cited ancient source.',
  };
}

export function displayedHebrew(value){
  // U+05BE maqaf, U+05C0 paseq, U+05C3 sof pasuq and U+05C6 nun hafukha
  // are not combining marks, and must never be stripped to join tokens.
  const text=String(value);
  const tokenPattern=/(?:[א-ת][\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]*)+/gu;
  const markPattern=/[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/gu;
  return {
    exactDisplay:text,
    normalization:{
      method:NORMALIZATION_METHOD,
      hebrewTokens:Array.from(text.matchAll(tokenPattern),match=>({
        exact:match[0],
        normalizedConsonants:match[0].normalize('NFD').replace(markPattern,'').normalize('NFC'),
        startUTF16:match.index,
        endUTF16:match.index+match[0].length,
      })),
    },
  };
}

// Same HTTPS-only curated Markdown-link grammar as the reader. Bibliographic
// references that are not hyperlinks remain exactly in their original blocks.
export function curatedSourceLinks(markdown){
  return Array.from(markdown.matchAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/gu)).flatMap(match=>{
    try{
      const url=new URL(match[2]);
      return url.protocol==='https:'?[{label:match[1],url:url.href}]:[];
    }catch{return[]}
  });
}

function provenanceRecord(provenance){
  if(!provenance||provenance.relativePath!==CATALOG_PATH||!Number.isSafeInteger(provenance.byteLength)||provenance.byteLength<0)throw new Error('Catalog provenance is unavailable.');
  if(provenance.sha256!==null&&!/^[a-f0-9]{64}$/u.test(provenance.sha256))throw new Error('Invalid catalog digest.');
  return {
    relativePath:CATALOG_PATH,byteLength:provenance.byteLength,sha256:provenance.sha256,
    digestStatus:provenance.sha256?'computed':'unavailable',method:'SHA-256 of the exact fetched UTF-8 catalog response bytes; not a digest of the cited ancient source.'
  };
}

function baseCard(gem,provenance){
  if(!gem||typeof gem.id!=='string'||!/^\d{2,}$/u.test(gem.id)||!EVIDENCE_KIND_DESCRIPTIONS[gem.kind]||!Array.isArray(gem.blocks))throw new Error('Select a curated discovery.');
  const sourceBlocks=gem.blocks.map(block=>({heading:block.heading,bodyMarkdown:block.body,links:curatedSourceLinks(block.body)}));
  return {
    schema:SOURCE_STUDY_CARD_SCHEMA,
    collection:'The Hidden Threads of Torah',
    catalog:provenanceRecord(provenance),
    discovery:{
      id:gem.id,title:gem.title,theme:gem.theme,verseOrReferenceLabel:gem.verse,
      displayedWord:displayedHebrew(gem.word),
      abstract:gem.abstract,
      evidenceClassification:{
        label:gem.kind,description:EVIDENCE_KIND_DESCRIPTIONS[gem.kind],
        explicitClassificationNotes:sourceBlocks.filter(block=>/^classification$/iu.test(block.heading.trim())).map(block=>block.bodyMarkdown),
        limitation:'This is the curated discovery classification, not a numeric confidence score, a claim of common etymology, or independent validation of every citation. Preserve each block’s caveats.',
      },
      sourceWitnesses:{
        method:'Exact curated public research blocks and their explicit HTTPS links, as supplied in the catalog. Links were not re-fetched during export; the reference label may identify a verse, text, inscription, or topic. These blocks are research commentary, not complete ancient-source transcriptions.',
        blocks:sourceBlocks,
      },
      studyPath:'/hidden-threads.html#gem-'+gem.id,
    },
    collectionBoundary:'Only curated public research material and, when applicable, the explicit Word Lab reading choice are included. No personal reflections, bookmarks, reading history, Chavruta query or new run.',
  };
}

export function createDiscoveryStudyCard(gem,provenance){
  return {...baseCard(gem,provenance),cardType:'discovery-source-study'};
}

export function createWordLabStudyCard(gem,lab,selectedIndex,provenance){
  if(!gem||lab.id!==gem.id||!Number.isInteger(selectedIndex)||selectedIndex<0||selectedIndex>=lab.options.length)throw new Error('Select a valid Word Lab reading.');
  const comparisonReadings=lab.options.map((reading,index)=>({
    index,displayedReading:displayedHebrew(reading.he),label:reading.name,readingStatus:reading.actual,note:reading.note
  }));
  return {
    ...baseCard(gem,provenance),
    cardType:'word-lab-source-study',
    wordLab:{
      title:lab.title,label:lab.label,baseDisplay:displayedHebrew(lab.base),
      selectedIndex,selectedReading:comparisonReadings[selectedIndex],comparisonReadings,
      limitation:'The selected reading is exactly the Word Lab display choice. Its reading-status label and note distinguish attested, experimental, extracted and variant forms as presented; the consonantal comparison is not evidence of an additional historical reading.',
      studyPath:'/hidden-threads.html#lab',
    }
  };
}

export function serializeSourceStudyCard(card){return JSON.stringify(card,null,2)+'\n'}
export function formatSourceStudyCard(card){
  const {discovery:d,catalog}=card;
  const lines=[
    'THE HIDDEN THREADS OF TORAH — SOURCE STUDY CARD',card.schema,
    `Discovery ${d.id}: ${d.title}`,`Theme: ${d.theme}`,
    `Verse or reference label: ${d.verseOrReferenceLabel}`,
    `Exact displayed word: ${d.displayedWord.exactDisplay}`,
    'Hebrew-only display comparison tokens (exact → consonants, final forms preserved):',
    ...d.displayedWord.normalization.hebrewTokens.map(token=>`  ${token.exact} → ${token.normalizedConsonants} [UTF-16 ${token.startUTF16}, ${token.endUTF16})`),
    d.displayedWord.normalization.method,
    '',`Evidence classification: ${d.evidenceClassification.label}`,d.evidenceClassification.description,
    ...d.evidenceClassification.explicitClassificationNotes,d.evidenceClassification.limitation,
    '',d.abstract,
  ];
  if(card.wordLab){
    const lab=card.wordLab;
    lines.push('','WORD LAB — EXPLICIT READING CHOICE',
      `${lab.title} | Base display: ${lab.baseDisplay.exactDisplay}`,
      `Selected reading: ${lab.selectedReading.displayedReading.exactDisplay} — ${lab.selectedReading.label}`,
      `Reading status: ${lab.selectedReading.readingStatus}`,lab.selectedReading.note,
      'All comparison readings:');
    for(const reading of lab.comparisonReadings)lines.push(`  ${reading.displayedReading.exactDisplay} — ${reading.label}; ${reading.readingStatus}`,`    ${reading.note}`,...reading.displayedReading.normalization.hebrewTokens.map(token=>`    ${token.exact} → ${token.normalizedConsonants}`));
    lines.push(lab.limitation,`Word Lab page: ${lab.studyPath}`);
  }
  lines.push('','CURATED SOURCE WITNESSES',d.sourceWitnesses.method);
  for(const block of d.sourceWitnesses.blocks){
    lines.push('',`[${block.heading}]`,block.bodyMarkdown);
    for(const link of block.links)lines.push(`  Reference: ${link.label} — ${link.url}`);
  }
  lines.push('','CATALOG PROVENANCE',`Catalog: ${catalog.relativePath}`,`UTF-8 bytes: ${catalog.byteLength}`,`Catalog SHA-256: ${catalog.sha256??'unavailable in this browser'}`,catalog.method,`Discovery page: ${d.studyPath}`,card.collectionBoundary,'');
  return lines.join('\n');
}
export function studyCardDownload(card,format){
  const suffix=card.wordLab?`-lab-reading-${card.wordLab.selectedIndex+1}`:'';
  const base=`hidden-thread-${card.discovery.id}${suffix}-source-card`;
  if(format==='json')return {filename:base+'.json',mime:'application/json;charset=utf-8',text:serializeSourceStudyCard(card)};
  if(format==='text')return {filename:base+'.txt',mime:'text/plain;charset=utf-8',text:formatSourceStudyCard(card)};
  throw new RangeError('Choose JSON or text.');
}
