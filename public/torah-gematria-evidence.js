import { normalizeWithOffsets } from './torah-corpus-integrity.js?v=20261225-1';

const VALUES=Object.fromEntries([... 'אבגדהוזחטיכלמנסעפצקרשת'].map((l,i)=>[l,[1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400][i]]));
export const GEMATRIA_WORD_METHOD='standard gematria; contiguous Hebrew letter atoms; split at spaces, maqaf and other punctuation; final forms ordinary; preserve delivered text';
export const GEMATRIA_VERSE_METHOD='standard gematria; whole delivered verse; final forms ordinary';
function value(letters){return [...letters].reduce((total,l)=>total+(VALUES[l]||0),0);}

// Letter offsets come from the same NFKD/grapheme mapping used for the
// corpus. Adjacent letters may share a grapheme (presentation ligatures).
// Any gap in their original UTF-16 spans is a boundary, not a joined word.
export function* hebrewAtoms(text){
  const {letters,offsets}=normalizeWithOffsets(text);
  for(let i=0;i<letters.length;){
    const start=offsets[i].start;
    let end=offsets[i].end,j=i+1;
    while(j<letters.length&&offsets[j].start<=end){
      end=Math.max(end,offsets[j].end);j++;
    }
    const normalized=letters.slice(i,j);
    yield {start,end,text:text.slice(start,end),normalized,value:value(normalized)};
    i=j;
  }
}
export function findGematriaEvidence(verses,target,mode,limit){
  const shown=[];
  let total=0;
  function add(v,kind,match){
    total++;
    if(shown.length<limit)shown.push({v,kind,...match});
  }
  for(const v of verses){
    if((mode==='both'||mode==='verse')&&v.gematria===target){
      add(v,'whole verse',{text:v.text,start:0,end:v.text.length,value:target});
    }
    if(mode==='both'||mode==='word'){
      for(const atom of hebrewAtoms(v.text)){
        if(atom.value===target)add(v,'word',atom);
      }
    }
  }
  return {shown,total};
}
