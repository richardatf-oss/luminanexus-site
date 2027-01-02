// Klein's published dictionary stays on Sefaria. Only the returned headwords
// are used to construct references; definition HTML is never rendered or saved.
export const KLEIN_HOME = 'https://www.sefaria.org/Klein_Dictionary';
const HEBREW_WORD = /^(?:[א-ת][\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]*)+$/u;
const ACCENTS = /[\u0591-\u05AF\u05BD]/gu;
const MARKS = /[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/gu;
const HEADWORD = /^[*]?[א-ת\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7\u05F3\u05F4◌־–\- ()ᴵᵛᴵⱽˣᶦⁱ⁰¹²³⁴⁵⁶⁷⁸⁹IVX0-9]+$/u;
export function normalizeKleinQuery(value) {
  if(typeof value !== 'string' || value.length > 100) return null;
  const cleaned=value.trim().normalize('NFKD').replace(ACCENTS,'');
  return cleaned.length <= 80 && HEBREW_WORD.test(cleaned) ? cleaned : null;
}
export function kleinLookupHref(value) {
  const query=normalizeKleinQuery(value);
  return query ? '/sources.html?klein='+encodeURIComponent(query)+'#klein-dictionary' : null;
}
export function kleinEntryHref(headword) {
  // Keep the exact publisher headword, including homograph numbers and meteg.
  if(typeof headword !== 'string' || headword.length > 120 || !HEADWORD.test(headword) || !/[א-ת]/u.test(headword))return null;
  return 'https://www.sefaria.org/'+encodeURIComponent('Klein_Dictionary,_'+headword.replace(/ /gu,'_'));
}
const baseOf = value => value.normalize('NFD').replace(MARKS,'').replace(/[^א-ת]/gu,'');
const readingOf = value => value.normalize('NFD').replace(ACCENTS,'').replace(/[^א-ת\u05B0-\u05BC\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/gu,'');
export function classifyKleinEntries(payload,rawQuery){
  const query=normalizeKleinQuery(rawQuery);
  if(!query||!Array.isArray(payload))throw new Error('Invalid dictionary response');
  const pointed=/[\u05B0-\u05BC\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/u.test(query);
  const results=[],seen=new Set();
  for(const entry of payload){
    if(!entry||entry.parent_lexicon!=='Klein Dictionary')continue;
    const headword=entry.headword, href=kleinEntryHref(headword);
    if(!href||seen.has(href))continue;
    seen.add(href);
    let kind='related';
    if(baseOf(headword)===baseOf(query)){
      kind=!pointed?'letters':readingOf(headword)===readingOf(query)?'exact':'variant';
    }
    results.push({headword,href,kind});
  }
  const order={exact:0,letters:0,variant:1,related:2};
  results.sort((a,b)=>order[a.kind]-order[b.kind]);
  return {pointed,entries:results.slice(0,40),truncated:results.length>40};
}
export function kleinWords(value){
  if(typeof value!=='string')return [];
  const words=Array.from(value.matchAll(/[א-ת][א-ת\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]*/gu),m=>normalizeKleinQuery(m[0])).filter(Boolean);
  return [...new Set(words)].slice(0,8);
}
export async function lookupKlein(rawQuery,{signal,fetcher=fetch}={}){
  const query=normalizeKleinQuery(rawQuery);
  if(!query)throw new Error('Enter one Hebrew word.');
  const response=await fetcher('https://www.sefaria.org/api/words/'+encodeURIComponent(query)+'?never_split=1&always_consonants=0',{
    signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}
  });
  if(!response.ok)throw new Error('Dictionary service unavailable');
  return classifyKleinEntries(await response.json(),query);
}

// Same-origin site endpoint, so even browsers that block direct cross-origin
// traffic can read the vetted dictionary metadata via the existing host.
export async function lookupKleinViaSite(rawQuery,{signal,fetcher=fetch}={}){
  const query=normalizeKleinQuery(rawQuery);
  if(!query)throw new Error('Enter one Hebrew word.');
  const response=await fetcher('/.netlify/functions/klein?word='+encodeURIComponent(query),{
    signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}
  });
  if(!response.ok)throw new Error('Dictionary service unavailable');
  const result=await response.json();
  if(!Array.isArray(result?.headwords)||result.headwords.length>40||typeof result.truncated!=='boolean')throw new Error('Invalid dictionary response');
  const data=classifyKleinEntries(result.headwords.map(headword=>({headword,parent_lexicon:'Klein Dictionary'})),query);
  return {...data,truncated:result.truncated||data.truncated};
}
