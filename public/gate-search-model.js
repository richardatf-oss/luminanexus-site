// Search only the two displayed letter identities. Niqqud and final forms are
// display spellings, not extra gate identities. The Atlas itself is unordered.
const finalForms = Object.freeze({"ך":"כ","ם":"מ","ן":"נ","ף":"פ","ץ":"צ"});
export function gateMatchesQuery(letterPair, query) {
  const term=String(query??"").trim().toLocaleLowerCase();
  if(!term)return true;
  if (/^[א-ת\u0591-\u05c7\s·,\-]+$/u.test(term)) {
    const normalized=Array.from(term.normalize("NFD").replace(/[\u0591-\u05c7\s·,\-]/gu,""), c=>finalForms[c]||c);
    if(normalized.length===1)return letterPair.some(([glyph])=>glyph===normalized[0]);
    if(normalized.length!==2 || normalized[0]===normalized[1])return false;
    return normalized.every(glyph=>letterPair.some(([actual])=>actual===glyph));
  }
  return letterPair.some(([,name])=>name.toLocaleLowerCase().includes(term));
}

export function gateKeyboardIndex(index,count,columns,key,rtl=false) {
  if(index<0||index>=count||!Number.isInteger(columns)||columns<1)return null;
  let next;
  switch(key){
    case "ArrowLeft": next=index+(rtl?1:-1);break;
    case "ArrowRight":next=index+(rtl?-1:1);break;
    case "ArrowUp":next=index-columns;break;
    case "ArrowDown":next=index+columns;break;
    case "Home":next=0;break;
    case "End":next=count-1;break;
    default:return null;
  }
  return Math.max(0,Math.min(count-1,next));
}
