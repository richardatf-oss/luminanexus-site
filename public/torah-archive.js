// Browser archive safety, not source authentication. Existing records are
// never replaced by an imported record, even when their IDs collide.
export const ARCHIVE_FORMAT='lumina-torah-engine-archive-v1';
export const ARCHIVE_MAX_BYTES=5*1024*1024;
export const ARCHIVE_MAX_ROWS=2000;
const TYPES=new Set(['text search','gematria','gate','els','root']);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const short=(x,n)=>typeof x==='string'&&x.length>0&&x.length<=n;
const idOk=x=>short(x,200)&&!/[\u0000-\u001f]/u.test(x);
const optionalText=(x,n)=>x===undefined||x===null||(typeof x==='string'&&x.length<=n);
function boundedJson(x,depth=0){
  if(depth>24)throw Error('Record is nested too deeply.');
  if(x===undefined||x===null||typeof x==='boolean')return;
  if(typeof x==='number'&&Number.isFinite(x))return;
  if(typeof x==='string'&&x.length<=100000)return;
  if(Array.isArray(x)){if(x.length>10000)throw Error('Record array is too large.');for(const value of x)boundedJson(value,depth+1);return;}
  if(plain(x)){
    for(const key of Object.keys(x)){
      if(key==='__proto__'||key==='constructor'||key==='prototype'||key.length>300)throw Error('Unsupported record key.');
      boundedJson(x[key],depth+1);
    }
    return;
  }
  throw Error('Unsupported or oversized record value.');
}
export function validateArchiveRow(row){
  if(!plain(row)||!idOk(row.id)||!TYPES.has(row.type)||!short(row.created,80)||!Number.isFinite(Date.parse(row.created)))throw Error('Expected a known finding type, string ID and valid creation date.');
  if(!optionalText(row.query,10000)||!optionalText(row.scope,10000)||!optionalText(row.method,10000))throw Error('Invalid query, scope or method.');
  if(!plain(row.result))throw Error('Expected a result object.');
  if(!optionalText(row.result.ref,300)||!optionalText(row.result.text,100000))throw Error('Invalid citation or quotation.');
  if(row.source!==undefined&&row.source!==null&&(!plain(row.source)||!optionalText(row.source.title,1000)))throw Error('Invalid source metadata.');
  if(row.experimentId!==undefined&&!idOk(row.experimentId))throw Error('Invalid experiment ID.');
  if(row.comparisonCount!==undefined&&(!Number.isSafeInteger(row.comparisonCount)||row.comparisonCount<1||row.comparisonCount>200))throw Error('Invalid comparison count.');
  if(row.result.adjustedP!==undefined&&(typeof row.result.adjustedP!=='number'||row.result.adjustedP<0||row.result.adjustedP>1))throw Error('Invalid adjusted p-value.');
  if(row.archiveImport!==undefined&&(!plain(row.archiveImport)||!idOk(row.archiveImport.originId)||typeof row.archiveImport.conflict!=='boolean'))throw Error('Invalid import metadata.');
  boundedJson(row);
  return row;
}
export function isArchiveRow(row){try{validateArchiveRow(row);return true;}catch{return false;}}
export function parseArchive(text){
  const data=JSON.parse(text);
  // Older versions accepted a bare entries array. Continue supporting it.
  if(!Array.isArray(data)&&(!plain(data)||data.format!==ARCHIVE_FORMAT))throw Error('Unsupported archive format.');
  const rows=Array.isArray(data)?data:data.entries;
  if(!Array.isArray(rows)||rows.length>ARCHIVE_MAX_ROWS)throw Error('Expected an entries array of at most 2,000 records.');
  rows.forEach((row,i)=>{try{validateArchiveRow(row);}catch(e){throw Error('Record '+(i+1)+': '+e.message);}});
  return rows;
}
function canonical(x){
  if(Array.isArray(x))return '['+x.map(v=>canonical(v===undefined?null:v)).join(',')+']';
  if(plain(x))return '{'+Object.keys(x).filter(k=>x[k]!==undefined).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  return JSON.stringify(x);
}
const origin=row=>row.archiveImport?.originId||row.id;
const signature=row=>{const {id,archiveImport,...contents}=row;return canonical(contents);};
export function planArchiveImport(existing,incoming,newId=()=>crypto.randomUUID()){
  // All incoming records were parsed and validated before opening the write
  // transaction. Recheck here for callers of the pure planner.
  incoming.forEach(validateArchiveRow);
  const ids=new Set(existing.map(row=>row.id)),byOrigin=new Map();
  const remember=row=>{
    if(!isArchiveRow(row))return;
    const key=origin(row),values=byOrigin.get(key)||new Set();
    values.add(signature(row));byOrigin.set(key,values);
  };
  existing.forEach(remember);
  const additions=[];let duplicates=0,conflicts=0;
  for(const row of incoming){
    const key=origin(row),sig=signature(row),previous=byOrigin.get(key);
    if(previous?.has(sig)){duplicates++;continue;}
    const collision=ids.has(row.id)||ids.has(key)||Boolean(previous?.size);
    let id=row.id;
    if(collision){
      conflicts++;
      for(let i=0;i<20;i++){id=newId();if(idOk(id)&&!ids.has(id))break;}
      if(!idOk(id)||ids.has(id))throw Error('Could not allocate a conflict copy ID.');
    }
    const added={...row,id,archiveImport:{originId:key,conflict:collision||Boolean(row.archiveImport?.conflict)}};
    ids.add(id);remember(added);additions.push(added);
  }
  return {additions,duplicates,conflicts};
}
