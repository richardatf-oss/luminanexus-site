import { MAM_EXPECTED_COUNTS, MAM_NATIVE_ABSENT, MAM_PIN } from './torah-corpus-mam-manifest.js';
// Torah Engine corpus contract v3. Pure helpers; no DOM or network dependencies.
export const CORPUS_SCHEMA = "te-corpus-v4";
export const MAM_TITLE = "Miqra according to the Masorah";
export const MAM_VERSION = "hebrew|" + MAM_TITLE;
export const NORMALIZATION = "NFKD per grapheme; Hebrew base letters only; final forms folded; accents/vowels/punctuation omitted; no ketiv/qere substitution; provider spacing entities decoded, explicit parashah markers omitted";
const FINALS = { ך:"כ", ם:"מ", ן:"נ", ף:"פ", ץ:"צ" };
const LETTER = /^[א-ת]$/u;
export function exactVersion(version) {
  const m = /^hebrew\|([^|]+)$/u.exec(version);
  if (!m || !m[1].trim() || m[1] !== m[1].trim()) throw Error("Choose an exact Hebrew edition title.");
  return m[1];
}
export function corpusKey(scope, version) {
  exactVersion(version);
  if (!["Torah","Tanakh"].includes(scope)) throw Error("Unknown corpus scope.");
  return CORPUS_SCHEMA + "::" + scope + "::" + version;
}
export function canonBook(name) {
  if (/^(I|II) (Samuel|Kings|Chronicles)$/.test(name)) return name.replace(/^(I|II) /,"");
  if (["Ezra","Nehemiah"].includes(name)) return "Ezra–Nehemiah";
  if (["Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi"].includes(name)) return "The Twelve";
  return name;
}
export function validateShape(payload, book) {
  const rows=Array.isArray(payload)?payload:[payload];
  const matching=rows.filter(row=>row?.title===book.name && row?.book===book.name);
  if (matching.length!==1) throw Error("Shape response has wrong or ambiguous book: "+book.name);
  const row=matching[0];
  if (row.length!==book.n || !Array.isArray(row.chapters) || row.chapters.length!==book.n || !row.chapters.every(n=>Number.isSafeInteger(n)&&n>0)) throw Error("Shape chapter/verse manifest mismatch: "+book.name);
  return row.chapters.slice();
}
export function validatePinnedShape(payload,book,version) {
  const shape=validateShape(payload,book);
  if(exactVersion(version)===MAM_TITLE){
    const pinned=MAM_EXPECTED_COUNTS[book.name];
    if(!pinned||pinned.length!==shape.length||pinned.some((n,i)=>n!==shape[i]))
      throw Error("Live provider shape differs from pinned MAM-simple v tsef source: "+book.name);
  }
  return shape;
}
export function normalizeWithOffsets(text) {
  const raw=String(text);
  const offsets=[],letters=[];
  // Preserve UTF-16 half-open offsets into original delivered text, including combining marks.
  const segmented=new Intl.Segmenter("he",{granularity:"grapheme"}).segment(raw);
  for(const {segment,index} of segmented) {
    for(const ch of segment.normalize("NFKD")) {
      const folded=FINALS[ch]||ch;
      if(LETTER.test(folded)) {letters.push(folded);offsets.push({start:index,end:index+segment.length});}
    }
  }
  return {letters:letters.join(""),offsets};
}
export function findSpans(text,query) {
  const mapped=normalizeWithOffsets(text),needle=normalizeWithOffsets(query).letters;
  if(!needle)return [];
  const hits=[];
  for(let pos=mapped.letters.indexOf(needle);pos>=0;pos=mapped.letters.indexOf(needle,pos+1)){
    const start=mapped.offsets[pos].start,end=mapped.offsets[pos+needle.length-1].end;
    hits.push({letterStart:pos,letterEnd:pos+needle.length,start,end,text:text.slice(start,end)});
  }
  return hits;
}
export function editionCitation(ref,title) {
  const path=ref.replaceAll(" ","_").replaceAll(":",".");
  const u=new URL("https://www.sefaria.org/"+encodeURIComponent(path));
  if(title)u.searchParams.set("vhe","hebrew|"+title.replaceAll(" ","_"));
  u.searchParams.set("lang","he");
  return u.toString();
}
export async function contentHash(value) {
  const bytes=new TextEncoder().encode(JSON.stringify(value));
  const hash=await crypto.subtle.digest("SHA-256",bytes);
  return [...new Uint8Array(hash)].map(n=>n.toString(16).padStart(2,"0")).join("");
}
// Only decode explicitly observed spacing entities. Retain the exact provider
// string separately for hashing and audit. Parashah markers are editorial,
// not letters of the verse; reject other entities or tagged markup.
export function decodeProviderText(raw,ref){
  const decoded=raw.replaceAll("&thinsp;","\u2009").replaceAll("&nbsp;","\u00a0").replace(/\{[פס]\}/gu,"");
  if(/<[^>]*>|&(?:[#a-zA-Z0-9]+);|[{}]/u.test(decoded))throw Error("Unexpected markup in text_only verse: "+ref);
  return decoded;
}
export function validateChapter(payload,{book,chapter,version,expected,dataset,retrievedAt,requestUrl,shapeUrl}) {
  const title=exactVersion(version),ref=book.name+" "+chapter;
  if(!Number.isSafeInteger(expected)||expected<=0)throw Error("Missing expected verse count: "+ref);
  const exactChapterPart=parts=>Array.isArray(parts)&&parts.length===1&&(parts[0]===chapter||parts[0]===String(chapter));
  if(payload?.indexTitle!==book.name || payload?.ref!==ref ||
     !exactChapterPart(payload.sections)||!exactChapterPart(payload.toSections)||
     (payload.sectionRef!==undefined&&payload.sectionRef!==ref)||payload.isSpanning===true)
    throw Error("Returned reference does not identify the requested whole chapter: "+ref);
  if(payload.warnings?.length)throw Error("Provider reported version or text warning: "+ref);
  if(!Array.isArray(payload.versions)||payload.versions.length!==1)throw Error("Expected exactly one source version: "+ref);
  const v=payload.versions[0];
  if(v.language!=="he"||v.versionTitle!==title)throw Error("Returned edition/language does not match request: "+ref);
  if(typeof v.versionSource!=="string"||!v.versionSource.trim()||typeof v.license!=="string"||!v.license.trim()||/unknown|unverified|copyright/i.test(v.license))
    throw Error("Edition source or usable license metadata missing: "+ref);
  if(title===MAM_TITLE&&!/^CC[- ]BY[- ]SA(?:\s|$|[-/])/i.test(v.license))throw Error("Unexpected MAM license metadata: "+ref);
  if(!Array.isArray(v.text)||v.text.length!==expected||!v.text.every(x=>typeof x==="string"||x===null))
    throw Error("Expected "+expected+" verse slots; received different count or nesting: "+ref);
  const source={provider:"Sefaria",title,source:v.versionSource,language:"he",license:v.license,ref,retrievedAt,requestUrl,shapeUrl,format:"text_only",normalization:NORMALIZATION,canonBook:canonBook(book.name),versification:"Sefaria chapter/verse scheme"};
  const verses=[],missingSegments=[],declaredAbsent=[];
  v.text.forEach((raw,i)=>{
    const verse=i+1,verseRef=ref+":"+verse;
    const display=typeof raw==="string"?decodeProviderText(raw,verseRef):"";
    const letters=normalizeWithOffsets(display).letters;
    const known=title===MAM_TITLE&&MAM_NATIVE_ABSENT.includes(verseRef);
    if(known){
      if(letters || ![null,"","—"].includes(raw))throw Error("Live verse differs from pinned native-absent slot: "+verseRef);
      declaredAbsent.push(verse);return;
    }
    if(!letters){missingSegments.push(verse);return;}
    verses.push({id:dataset+"|"+book.name+"|"+chapter+"|"+verse,dataset,book:book.name,chapter,verse,ref:verseRef,text:display,rawText:raw,letters,source:{...source,ref:verseRef,url:editionCitation(verseRef,title)}});
  });
  return {verses,missingSegments,declaredAbsent,meta:{...source,pinnedStructureCommit:title===MAM_TITLE?MAM_PIN:null},expected,rawSlots:v.text.slice()};
}
export async function chapterHash(result) {
  return contentHash({book:result.meta.ref,edition:result.meta.title,source:result.meta.source,license:result.meta.license,rawSlots:result.rawSlots});
}
export async function manifestHash(chapters) {
  // Canonical ordering is set by the caller; mutable timestamps are intentionally excluded.
  return contentHash(chapters.map(c=>[c.book,c.chapter,c.expected,c.hash,c.missingSegments,c.declaredAbsent||[]]));
}

export const BOOKS = [
  {name:'Genesis',n:50,part:'Torah'},{name:'Exodus',n:40,part:'Torah'},{name:'Leviticus',n:27,part:'Torah'},{name:'Numbers',n:36,part:'Torah'},{name:'Deuteronomy',n:34,part:'Torah'},
  {name:'Joshua',n:24,part:'Neviim'},{name:'Judges',n:21,part:'Neviim'},{name:'I Samuel',n:31,part:'Neviim'},{name:'II Samuel',n:24,part:'Neviim'},{name:'I Kings',n:22,part:'Neviim'},{name:'II Kings',n:25,part:'Neviim'},{name:'Isaiah',n:66,part:'Neviim'},{name:'Jeremiah',n:52,part:'Neviim'},{name:'Ezekiel',n:48,part:'Neviim'},
  {name:'Hosea',n:14,part:'Neviim'},{name:'Joel',n:4,part:'Neviim'},{name:'Amos',n:9,part:'Neviim'},{name:'Obadiah',n:1,part:'Neviim'},{name:'Jonah',n:4,part:'Neviim'},{name:'Micah',n:7,part:'Neviim'},{name:'Nahum',n:3,part:'Neviim'},{name:'Habakkuk',n:3,part:'Neviim'},{name:'Zephaniah',n:3,part:'Neviim'},{name:'Haggai',n:2,part:'Neviim'},{name:'Zechariah',n:14,part:'Neviim'},{name:'Malachi',n:3,part:'Neviim'},
  {name:'Psalms',n:150,part:'Ketuvim'},{name:'Proverbs',n:31,part:'Ketuvim'},{name:'Job',n:42,part:'Ketuvim'},{name:'Song of Songs',n:8,part:'Ketuvim'},{name:'Ruth',n:4,part:'Ketuvim'},{name:'Lamentations',n:5,part:'Ketuvim'},{name:'Ecclesiastes',n:12,part:'Ketuvim'},{name:'Esther',n:10,part:'Ketuvim'},{name:'Daniel',n:12,part:'Ketuvim'},{name:'Ezra',n:10,part:'Ketuvim'},{name:'Nehemiah',n:13,part:'Ketuvim'},{name:'I Chronicles',n:29,part:'Ketuvim'},{name:'II Chronicles',n:36,part:'Ketuvim'}
];
export const TORAH_BOOKS = BOOKS.slice(0,5);
