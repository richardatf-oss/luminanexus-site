import { hebrewAtoms } from './torah-gematria-evidence.js?v=20261225-1';

export const ROOT_METHOD='Curated root families and normalized whole Hebrew letter atoms; tentative one-affix stripping; Sefaria consonant lookup is separate dictionary evidence';
const prefixes=['ו','ה','ב','כ','ל','מ','ש','ת','י','נ'];
const suffixes=['ימ','ות','המ','נו','תי'];
export function rootQuery(raw){
  const query=String(raw??'').trim(),atoms=[...hebrewAtoms(query)];
  // No silent joining of separate words, punctuation, or mixed alphabets.
  if(atoms.length!==1||atoms[0].start!==0||atoms[0].end!==query.length||
    !/^[\u05D0-\u05EA][\u05D0-\u05EA\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]*$/u.test(query.normalize('NFKD')))return null;
  return {query,normalized:atoms[0].normalized};
}
export function rootCandidates(norm){
  const candidates=new Set([norm]);
  for(const p of prefixes)if(norm.startsWith(p)&&norm.length-p.length>=2)candidates.add(norm.slice(p.length));
  for(const s of suffixes)if(norm.endsWith(s)&&norm.length-s.length>=2)candidates.add(norm.slice(0,-s.length));
  return [...candidates];
}
export function corpusRootEvidence(verses,norm,limit=20){
  const candidates=rootCandidates(norm),wanted=new Set(candidates.filter(c=>c.length===3)),matched=new Set(),hits=[];
  let total=0;
  for(const v of verses)for(const atom of hebrewAtoms(v.text)){
    if(wanted.has(atom.normalized))matched.add(atom.normalized);
    if(atom.normalized!==norm)continue;
    total++;
    if(hits.length<limit)hits.push({v,...atom});
  }
  return {candidates,matched:[...matched],hits,total};
}
