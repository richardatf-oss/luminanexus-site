// Stable canonical pair identities are independent of display direction,
// alphabetic font and corpus/projection. Only distinct canonical letters qualify.
export const GATE_ALPHABET=Object.freeze([...'אבגדהוזחטיכלמנסעפצקרשת']);
export const PINNED_GATE_DATASETS=Object.freeze(['Torah-qere','Torah-ketiv','Tanakh-qere','Tanakh-ketiv']);

export function canonicalGateIdentity(first,second){
  const a=GATE_ALPHABET.indexOf(first),b=GATE_ALPHABET.indexOf(second);
  if(a<0||b<0||a===b)return null;
  const left=Math.min(a,b),right=Math.max(a,b);
  const index=left*(43-left)/2+(right-left-1);
  return Object.freeze({id:`gate-${left+1}-${right+1}`,ivritPairId:`${GATE_ALPHABET[left]}-${GATE_ALPHABET[right]}`,ivritIndex:index,atlasNumber:index+1,left:GATE_ALPHABET[left],right:GATE_ALPHABET[right]});
}

export function parseCanonicalGateId(id){
  if(typeof id!=='string'||id.length>10)return null;
  const match=/^gate-([1-9]|1\d|2[0-2])-([1-9]|1\d|2[0-2])$/u.exec(id);
  if(!match)return null;
  const identity=canonicalGateIdentity(GATE_ALPHABET[Number(match[1])-1],GATE_ALPHABET[Number(match[2])-1]);
  // Backwards, diagonal and noncanonical aliases are deliberately rejected.
  return identity?.id===id?identity:null;
}

export function readGateLink(search,{withDataset=false}={}){
  const params=new URLSearchParams(search),ids=params.getAll('gate');
  if(!ids.length)return {status:'none'};
  const identity=ids.length===1?parseCanonicalGateId(ids[0]):null;
  if(!identity)return {status:'invalid'};
  if(!withDataset)return {status:'valid',identity};
  const datasets=params.getAll('gateDataset');
  const dataset=datasets.length===0?'Torah-qere':datasets[0];
  if(datasets.length>1||!PINNED_GATE_DATASETS.includes(dataset))return {status:'invalid'};
  return {status:'valid',identity,dataset};
}

export function gateAtlasHref(first,second){
  const identity=canonicalGateIdentity(first,second);
  if(!identity)return null;
  return '/231-gates.html?'+new URLSearchParams({gate:identity.id})+'#gate-comparison';
}
export function gateAuditHref(first,second,dataset){
  const identity=canonicalGateIdentity(first,second);
  if(!identity||!PINNED_GATE_DATASETS.includes(dataset))return null;
  return '/torah-engine.html?'+new URLSearchParams({gate:identity.id,gateDataset:dataset})+'#gates';
}
