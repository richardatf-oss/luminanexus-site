// Exact, short, single-chapter passages exposed by the guided reader.
// This checks provider identity/coordinates and display shape, not
// scholarly textual fidelity or correctness of the translation.
export function validateReaderResponse(data,requested){
  const match=/\s(\d+):(\d+)(?:-(\d+))?$/u.exec(requested);
  if(!match||data?.returnedRef!==requested)throw Error('The provider returned a different or missing reference.');
  const [,chapter,start,last]=match,end=last||start,expected=+end-+start+1;
  const coordinate=(value,verse)=>Array.isArray(value)&&value.length===2&&String(value[0])===chapter&&String(value[1])===verse;
  if(!coordinate(data.sections,start)||!coordinate(data.toSections,end))throw Error('The provider returned unexpected reference coordinates.');
  if(!Array.isArray(data.warnings)||data.warnings.length)throw Error('The provider returned a source warning or did not confirm warning status.');
  return expected;
}
export function reusableReaderLicense(license){
  if(typeof license!=='string')return false;
  const value=license.trim().toUpperCase().replace(/\s+/g,'-');
  return /^(?:PUBLIC-DOMAIN|CC0(?:-1\.0)?|CC-BY(?:-NC)?(?:-SA)?(?:-\d\.\d)?)$/u.test(value);
}
export function safeSourceUrl(value){
  try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:null;}catch{return null;}
}
export function readerLanguageEvidence(value,edition,expected,clean){
  if(value===undefined||value===null||value==='')return {status:'missing',segments:[]};
  const slots=Array.isArray(value)?value:expected===1&&typeof value==='string'?[value]:[];
  if(slots.length!==expected||!slots.every(v=>v===null||typeof v==='string'))return {status:'shape',segments:[]};
  if(!reusableReaderLicense(edition?.license))return {status:'license',segments:[]};
  const segments=slots.map((slot,index)=>{const text=clean(slot||'');return {text:text||`[Missing segment ${index+1}]`,missing:!text};});
  if(segments.every(s=>s.missing))return {status:'missing',segments:[]};
  return {status:segments.some(s=>s.missing)?'partial':'ready',segments};
}

// Number each source slot by the actual requested reference, never its position
// in the displayed excerpt. Caller first verifies provider ref and coordinates.
export function readerSegmentReferences(requested){
  const match=/^(.+\s)(\d+):(\d+)(?:-(\d+))?$/u.exec(requested);
  if(!match)return [];
  const [,prefix,chapter,start,last]=match,end=Number(last||start),first=Number(start);
  if(!Number.isSafeInteger(first)||!Number.isSafeInteger(end)||first<1||end<first||end-first>100)return [];
  return Array.from({length:end-first+1},(_,index)=>prefix+chapter+':'+(first+index));
}
