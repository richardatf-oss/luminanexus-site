// The public research cards and personal notebook remain separate. Keep every
// distinct reflection verbatim when merging; never silently truncate notes.
export const NOTEBOOK_FORMAT='hidden-threads-notebook-v1';
export const MAX_IMPORT_BYTES=12_000_000;
const MAX_IDS=2000, MAX_NOTE=4000, MAX_TOTAL=1_500_000;
export const emptyNotebook=()=>({saved:[],read:[],notes:{},alternates:{}});
const validId=id=>typeof id==='string'&&/^\d{2,32}$/.test(id);
const dict=x=>x&&typeof x==='object'&&!Array.isArray(x);
const uniq=x=>[...new Set(x)];
export function validateNotebook(value){
 if(!dict(value)||!Array.isArray(value.saved)||!Array.isArray(value.read)||!dict(value.notes)||(value.alternates!==undefined&&!dict(value.alternates)))throw Error('Not a Hidden Threads notebook.');
 const ids=[...value.saved,...value.read,...Object.keys(value.notes),...Object.keys(value.alternates||{})];
 if(ids.some(id=>!validId(id)))throw Error('Notebook contains an invalid discovery ID.');
 if(new Set(ids).size>MAX_IDS||value.saved.length>MAX_IDS||value.read.length>MAX_IDS)throw Error('Notebook contains too many discovery entries; no changes made.');
 let total=0;
 const note=v=>{if(typeof v!=='string'||v.length>MAX_NOTE)throw Error('A reflection is invalid or longer than 4,000 characters; no changes made.');total+=v.length;return v};
 const notes=Object.fromEntries(Object.entries(value.notes).map(([id,v])=>[id,note(v)]));
 const alternates=Object.fromEntries(Object.entries(value.alternates||{}).map(([id,items])=>{
  if(!Array.isArray(items)||items.length>MAX_IDS)throw Error('Invalid alternate reflections.');
  return [id,uniq(items.map(note).filter(v=>v!==notes[id]))];
 }).filter(([,items])=>items.length));
 if(total>MAX_TOTAL)throw Error('Notebook is too large to merge safely; export or reduce it first.');
 return {saved:uniq(value.saved),read:uniq(value.read),notes,alternates};
}
export function importNotebook(text){
 const data=JSON.parse(text);
 if(data?.format!==NOTEBOOK_FORMAT)throw Error('Wrong notebook format.');
 return validateNotebook(data);
}
export function mergeNotebooks(local,incoming){
 const a=validateNotebook(local),b=validateNotebook(incoming);
 const notes={...b.notes,...a.notes};
 const ids=uniq([...Object.keys(a.notes),...Object.keys(b.notes),...Object.keys(a.alternates),...Object.keys(b.alternates)]);
 let addedAlternates=0;
 const alternates=Object.fromEntries(ids.map(id=>{
  const before=a.alternates[id]||[];
  const items=uniq([...before,...(b.alternates[id]||[]),...(Object.hasOwn(b.notes,id)?[b.notes[id]]:[])]).filter(v=>v!==notes[id]);
  addedAlternates+=items.filter(v=>!before.includes(v)).length;
  return [id,items];
 }).filter(([,items])=>items.length));
 return {notebook:validateNotebook({saved:uniq([...a.saved,...b.saved]),read:uniq([...a.read,...b.read]),notes,alternates}),addedAlternates};
}
export const exportNotebook=notebook=>JSON.stringify({format:NOTEBOOK_FORMAT,...validateNotebook(notebook)},null,2);
