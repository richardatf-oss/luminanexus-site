import { ELS_MODEL, elsPlan, scanElsHypothesis } from './torah-els.js?v=20261225-3';
import { ARCHIVE_FORMAT, ARCHIVE_MAX_BYTES, parseArchive, planArchiveImport, isArchiveRow } from './torah-archive.js?v=20261225-2';
import { rootQuery, corpusRootEvidence, ROOT_METHOD } from './torah-root-evidence.js?v=20261225-1';
import { families } from './root-explorer-data.js';
import { CORPUS_SCHEMA, MAM_VERSION, BOOKS, TORAH_BOOKS, corpusKey, canonBook, validatePinnedShape, validateChapter, chapterHash, manifestHash, editionCitation, findSpans } from './torah-corpus-integrity.js?v=20261225-1';
import { findGematriaEvidence, GEMATRIA_WORD_METHOD, GEMATRIA_VERSE_METHOD } from './torah-gematria-evidence.js?v=20261225-1';
import { MAM_GATE_AUDIT } from './torah-mam-gates-audit.js';
import { readGateLink, gateAtlasHref } from './gate-links.js';

const LETTERS = [...'אבגדהוזחטיכלמנסעפצקרשת'];
let pendingLinkedGate=null, firstGateRender=true;
const FINALS = { ך:'כ',ם:'מ',ן:'נ',ף:'פ',ץ:'צ' };
const GEMATRIA = Object.fromEntries([...LETTERS].map((l,i)=>[l,[1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400][i]]));
Object.entries(FINALS).forEach(([f,l])=>GEMATRIA[f]=GEMATRIA[l]);
const IDB_NAME='luminanexus-torah-engine', IDB_VERSION=1;
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const stripMarks=s=>String(s??'').normalize('NFKD').replace(/[\u0591-\u05C7]/g,'');
export const normalizeHebrew=s=>stripMarks(s).replace(/[ךםןףץ]/g,l=>FINALS[l]).replace(/[^אבגדהוזחטיכלמנסעפצקרשת]/g,'');
let db, activeVerses=[], activeDataset='', activeEdition='', activeCoverage=null, stopRequested=false, datasetLoadTicket=0;

function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(IDB_NAME,IDB_VERSION);req.onupgradeneeded=()=>{const d=req.result;const verses=d.createObjectStore('verses',{keyPath:'id'});verses.createIndex('dataset','dataset',{unique:false});d.createObjectStore('chapters',{keyPath:'id'});d.createObjectStore('archive',{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function store(name,mode='readonly'){return db.transaction(name,mode).objectStore(name);}
function request(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function loadDataset(dataset){const ticket=++datasetLoadTicket;const tx=db.transaction(['verses','chapters'],'readonly'),versesRequest=tx.objectStore('verses').index('dataset').getAll(dataset),coverageRequest=tx.objectStore('chapters').get(`coverage|${dataset}`);const [verses,coverage]=await Promise.all([request(versesRequest),request(coverageRequest)]);if(ticket!==datasetLoadTicket)return;activeDataset=dataset;activeVerses=verses;activeCoverage=coverage;activeVerses.sort((a,b)=>a.order-b.order);updateCoverage();renderGates();}
function updateCoverage(){const label=$('coverage-label'),status=$('index-status'),gate=$('gate-index-label');const n=activeVerses.length,mark=activeCoverage?.complete?'provider structure reconciled; scholarly review pending':activeCoverage?'partial index':'cached verses; coverage not verified';label.textContent=n?`${n.toLocaleString()} indexed verses · ${mark}`:'No verses indexed';status.textContent=n?`${n.toLocaleString()} verses · ${mark}`:'No index loaded';gate.textContent=n?`${n.toLocaleString()} verses · ${mark}`:'Waiting for index';}
function selectedVersion(){const choice=$('edition').value;return choice==='custom'?`hebrew|${$('custom-edition').value.trim()}`:choice;}
async function fetchJson(url){
  const res=await fetch(url,{headers:{Accept:'application/json'}});
  if(!res.ok)throw Error('Sefaria returned HTTP '+res.status);
  return res.json();
}
async function fetchChapter(book,chapter,version,scope,expected,shapeUrl){
  const ref=book.name+' '+chapter;
  const url='https://www.sefaria.org/api/v3/texts/'+encodeURIComponent(ref)+'?version='+encodeURIComponent(version)+'&fill_in_missing_segments=0&return_format=text_only';
  const payload=await fetchJson(url);
  const result=validateChapter(payload,{book,chapter,version,expected,dataset:datasetKey(scope,version),retrievedAt:new Date().toISOString(),requestUrl:url,shapeUrl});
  const hash=await chapterHash(result);
  result.hash=hash;
  result.verses=result.verses.map(v=>({...v,order:bookOrder(v.book)*100000+chapter*1000+v.verse,gematria:gematria(v.letters),source:{...v.source,chapterHash:hash}}));
  return result;
}
function datasetKey(scope,version){return corpusKey(scope,version);}
function bookOrder(name){return BOOKS.findIndex(b=>b.name===name);}
function gematria(text){return [...String(text)].reduce((sum,l)=>sum+(GEMATRIA[l]||0),0);}
async function setChapterState(dataset,book,chapter,value){await request(store('chapters','readwrite').put({id:`${dataset}|${book}|${chapter}`,dataset,book,chapter,...value}));}
async function clearDataset(dataset,coverage){
  const tx=db.transaction(['verses','chapters'],'readwrite');
  const vs=tx.objectStore('verses'),chapters=tx.objectStore('chapters');
  // Invalidate coverage before any new rows are written; purge prior generation.
  chapters.put(coverage);
  const cursor=vs.index('dataset').openCursor(IDBKeyRange.only(dataset));
  cursor.onsuccess=()=>{const c=cursor.result;if(c){c.delete();c.continue();}};
  // Remove stale chapter records but retain the freshly invalidated coverage record.
  const cc=chapters.openCursor();
  cc.onsuccess=()=>{const c=cc.result;if(c){if(c.value.dataset===dataset&&c.key!==coverage.id)c.delete();c.continue();}};
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Reset aborted'));});
}
async function indexScope(){
  if(!db||$('build-index').disabled)return;
  const scope=$('scope').value==='torah'?'Torah':'Tanakh',version=selectedVersion();
  let dataset;
  try{dataset=datasetKey(scope,version);}catch(e){$('index-status').textContent=e.message;return;}
  stopRequested=false;++datasetLoadTicket;cancelEls('Index rebuilding; run the experiment again when it is ready.');cancelRoot('Index rebuilding; analyze the word again when it is ready.');
  for(const id of ['build-index','scope','edition','custom-edition'])$(id).disabled=true;
  $('stop-index').disabled=false;$('index-progress').value=0;
  const books=scope==='Torah'?TORAH_BOOKS:BOOKS,total=books.reduce((sum,b)=>sum+b.n,0);
  const coverage={id:'coverage|'+dataset,dataset,schema:CORPUS_SCHEMA,scope,version,total,canonBooks:[...new Set(books.map(b=>canonBook(b.name)))],providerBooks:books.map(b=>b.name),attempted:0,complete:false,failures:[],manifest:[],updated:new Date().toISOString()};
  let done=0;
  try{
    activeDataset=dataset;activeEdition=version;activeVerses=[];activeCoverage=coverage;updateCoverage();renderGates();
    await clearDataset(dataset,coverage);
    for(const book of books){
      if(stopRequested)break;
      const shapeUrl='https://www.sefaria.org/api/shape/'+encodeURIComponent(book.name);
      let expected;
      try{expected=validatePinnedShape(await fetchJson(shapeUrl),book,version);}
      catch(err){
        coverage.failures.push(book.name+': '+err.message);
        coverage.manifest.push({book:book.name,shapeUrl,error:err.message});
        done+=book.n;$('index-progress').value=done/total;continue;
      }
      for(let chapter=1;chapter<=book.n;chapter++){
        if(stopRequested)break;
        const label=book.name+' '+chapter;
        $('progress-label').textContent=label+' · '+(done+1)+' of '+total;
        try{
          const result=await fetchChapter(book,chapter,version,scope,expected[chapter-1],shapeUrl);
          const chapterState={id:dataset+'|'+book.name+'|'+chapter,dataset,book:book.name,chapter,expected:result.expected,actual:result.verses.length,complete:result.missingSegments.length===0,missingSegments:result.missingSegments,declaredAbsent:result.declaredAbsent,version:result.meta,hash:result.hash};
          const tx=db.transaction(['verses','chapters'],'readwrite');
          for(const v of result.verses)tx.objectStore('verses').put(v);
          tx.objectStore('chapters').put(chapterState);
          await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Chapter write aborted'));});
          coverage.manifest.push(chapterState);
          if(result.missingSegments.length)coverage.failures.push(label+': missing verse slots '+result.missingSegments.join(', '));
        }catch(err){
          coverage.failures.push(label+': '+err.message);
          coverage.manifest.push({book:book.name,chapter,expected:expected[chapter-1],error:err.message});
          await setChapterState(dataset,book.name,chapter,{complete:false,error:err.message});
        }
        done++;$('index-progress').value=done/total;
      }
    }
    coverage.attempted=done;
    coverage.complete=done===total&&coverage.failures.length===0&&!stopRequested&&coverage.manifest.length===total&&coverage.manifest.every(c=>c.complete);
    coverage.expectedVerses=coverage.manifest.reduce((sum,c)=>sum+(c.expected||0),0);
    coverage.indexedVerses=coverage.manifest.reduce((sum,c)=>sum+(c.actual||0),0);
    coverage.declaredAbsent=coverage.manifest.reduce((sum,c)=>sum+(c.declaredAbsent?.length||0),0);
    // Only fully reconciled manifests get a corpus hash. Never claim scholarly review.
    if(coverage.complete)coverage.hash=await manifestHash(coverage.manifest);
    coverage.updated=new Date().toISOString();
    await request(store('chapters','readwrite').put(coverage));
    await loadDataset(dataset);
    $('progress-label').textContent=coverage.complete?'Provider structure reconciled · '+total+' chapters (scholarly review pending)':stopRequested?'Paused · '+done+' of '+total+' chapters attempted':'Partial · '+coverage.failures.length+' source/shape gap(s)';
    if(coverage.failures.length)showNotice($('text-results'),'Corpus remains partial.\n'+coverage.failures.slice(0,12).join('\n'));
  }catch(err){
    coverage.complete=false;coverage.failures.push(err.message);
    try{await request(store('chapters','readwrite').put(coverage));await loadDataset(dataset);}catch{}
    $('progress-label').textContent='Index interrupted: '+err.message;
  }finally{
    for(const id of ['build-index','scope','edition','custom-edition'])$(id).disabled=false;
    $('stop-index').disabled=true;
  }
}
function exportManifest(){
  if(!activeCoverage){$('progress-label').textContent='No manifest is available; build an index first.';return;}
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(activeCoverage,null,2)],{type:'application/json'}));
  a.href=url;a.download='torah-corpus-manifest.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function showNotice(target,text,kind='warning'){target.replaceChildren(el('p',kind==='warning'?'te-warning':'te-muted',text));}
function citeLink(ref,source){const a=el('a','te-citation',ref);a.href=editionCitation(ref,source?.title);a.target='_blank';a.rel='noopener noreferrer';return a;}
function sourceLabel(v){const s=v.source||{};const node=el('div','te-meta');const bits=[s.title,s.language?`language: ${s.language}`:'',s.license?`license: ${s.license}`:'',s.source?`source: ${s.source}`:'',s.chapterHash?`chapter SHA-256: ${s.chapterHash}`:''].filter(Boolean);node.textContent=`Edition: ${bits.join(' · ')||'edition metadata unavailable'}`;return node;}
function renderVerseResult(v,query,ref){
  const spans=ref?[]:findSpans(v.text,query),findingScope=v.dataset,corpusHash=activeCoverage?.hash||null;
  const method=ref?'Direct verse reference':'Normalized consonant search; final forms folded; vowels, marks and boundaries omitted';
  const card=el('article','te-result'),head=el('div');head.append(citeLink(v.ref,v.source));card.append(head);
  const heb=el('div','te-hebrew',v.text);heb.lang='he';heb.dir='rtl';card.append(heb,sourceLabel(v));
  if(spans.length){
    const detail=el('div','te-meta');detail.append(el('p','','Normalized consonant matches (exact delivered-text quotation; zero-based UTF-16, end exclusive; may cross word boundaries):'));
    for(const span of spans){
      const row=el('p','','['+span.start+', '+span.end+') · '),mark=el('mark','te-hebrew',span.text);mark.dir='rtl';mark.lang='he';row.append(mark);detail.append(row);
    }
    card.append(detail);
  }
  const actions=el('div','te-result-actions'),save=el('button','','Save text search finding');save.type='button';
  save.addEventListener('click',()=>saveArchive({type:'text search',query,result:{ref:v.ref,text:v.text,spans},source:v.source,scope:findingScope,corpusHash,method}));
  const chav=el('button','','Discuss with Chavruta');chav.type='button';
  chav.addEventListener('click',()=>fillChavruta(`Text search: ${v.ref}\n${v.text}\nMethod: ${method}\n\nWhat does the passage itself support? What alternative explanations should we consider?`));
  actions.append(save,chav);card.append(actions);return card;
}
function parseRef(query){const s=query.trim().replace(/\s+/g,' ');const m=s.match(/^(.+?)\s+(\d+)(?::|\.)(\d+)(?:[-–](\d+))?$/);if(!m)return null;return {book:m[1],chapter:+m[2],start:+m[3],end:+(m[4]||m[3])};}
function searchText(event){
  event?.preventDefault();const query=$('text-query').value.trim(),out=$('text-results');
  if(!query){showNotice(out,'Enter Hebrew text, a verse reference, or a positive gematria value.','muted');return;}
  if(!activeVerses.length){showNotice(out,'Build an index before searching.');return;}
  if(/^\d+$/.test(query)){renderGematriaResults(out,+query,'both',100);return;}
  const ref=parseRef(query),q=normalizeHebrew(query);
  const hits=ref?activeVerses.filter(v=>v.book.toLowerCase()===ref.book.toLowerCase()&&v.chapter===ref.chapter&&v.verse>=ref.start&&v.verse<=ref.end):q?activeVerses.filter(v=>v.letters.includes(q)):[];
  out.replaceChildren();
  if(!hits.length){showNotice(out,'No match in the currently indexed verses. Confirm the selected scope and edition, then try a direct citation or another spelling.','muted');return;}
  out.append(el('p','te-match-count',`${hits.length.toLocaleString()} matching verse(s)${hits.length>300?' · showing first 300':''}`));
  hits.slice(0,300).forEach(v=>out.append(renderVerseResult(v,query,ref)));
}

function updateGateCounts(){const counts=Object.fromEntries(LETTERS.map(a=>[a,Object.fromEntries(LETTERS.map(b=>[b,0]))]));for(const v of activeVerses){const s=v.letters;for(let i=0;i<s.length-1;i++){const a=s[i],b=s[i+1];if(counts[a]?.[b]!==undefined)counts[a][b]++;}}return counts;}
function colorFor(value,max){const t=max?Math.log1p(value)/Math.log1p(max):0;const hue=212-190*t,light=97-44*t;return `hsl(${hue} 68% ${light}%)`;}
function renderGates(){const wheel=$('gate-wheel'),heat=$('gate-heatmap');if(!wheel||!heat)return;if(!firstGateRender)$('gate-link-notice').textContent='';firstGateRender=false;wheel.replaceChildren();heat.replaceChildren();$('gate-detail').replaceChildren(el('span','','Select a gate to see its directional counts.'));const chosen=$('gate-dataset').value,offline=MAM_GATE_AUDIT[chosen],provenance=$('gate-provenance');if(offline){const x=offline.stats;$('gate-index-label').textContent=`${x.verses.toLocaleString()} verses · pinned audit`;provenance.textContent=`${x.scope} · ${x.projection} · ${x.eligible_transitions.toLocaleString()} eligible within-atom transitions; no crossings of spaces, maqaf, punctuation, or verse boundaries. Final forms folded. Independent recount passed.`;}else{updateCoverage();provenance.textContent='Browser corpus: adjacent normalized letters within each verse, including across word boundaries. Partial datasets are labelled; counts are not directly comparable with the within-atom audit.';}if(!offline&&!activeVerses.length){wheel.append(el('p','te-muted','Build an index to calculate frequencies.'));heat.append(el('p','te-muted','No indexed data.'));return;}const counts=offline?Object.fromEntries(LETTERS.map((a,i)=>[a,Object.fromEntries(LETTERS.map((b,j)=>[b,offline.counts[i][j]]))])):updateGateCounts(),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 460 460');svg.setAttribute('role','group');svg.setAttribute('aria-label','231 unordered Hebrew letter pair gates; line width shows combined adjacent-pair frequency.');const points=LETTERS.map((l,i)=>{const a=(Math.PI*2*i/LETTERS.length)-Math.PI/2;return {l,x:230+190*Math.cos(a),y:230+190*Math.sin(a)};});let max=1;for(let i=0;i<22;i++)for(let j=i+1;j<22;j++)max=Math.max(max,counts[LETTERS[i]][LETTERS[j]]+counts[LETTERS[j]][LETTERS[i]]);const colorMode=$('gate-color-mode').value;
  for(let i=0;i<22;i++)for(let j=i+1;j<22;j++){const a=LETTERS[i],b=LETTERS[j],forward=counts[a][b],reverse=counts[b][a],total=forward+reverse,p1=points[i],p2=points[j],line=document.createElementNS(svg.namespaceURI,'line');line.setAttribute('x1',p1.x);line.setAttribute('y1',p1.y);line.setAttribute('x2',p2.x);line.setAttribute('y2',p2.y);line.setAttribute('class','te-edge');line.dataset.gatePair=a+b;line.setAttribute('stroke-width',String(.5+3.4*Math.log1p(total)/Math.log1p(max)));line.setAttribute('stroke-opacity',String(.13+.68*Math.log1p(total)/Math.log1p(max)));if(colorMode==='direction'){const balance=(forward-reverse)/Math.max(1,total);line.style.stroke=balance>.08?'#2763a4':balance<-.08?'#a24375':'#66805a';}line.setAttribute('tabindex','0');line.setAttribute('role','button');line.setAttribute('aria-label',`${a} to ${b}: ${forward}; ${b} to ${a}: ${reverse}; combined ${total}`);line.addEventListener('click',()=>{$('gate-link-notice').textContent='';selectGate(a,b,forward,reverse,line);});line.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('gate-link-notice').textContent='';selectGate(a,b,forward,reverse,line);}});line.addEventListener('mouseenter',()=>{$('gate-link-notice').textContent='';showGateDetail(a,b,forward,reverse);});svg.append(line);}
  points.forEach(p=>{const g=document.createElementNS(svg.namespaceURI,'g'),circle=document.createElementNS(svg.namespaceURI,'circle'),text=document.createElementNS(svg.namespaceURI,'text');circle.setAttribute('cx',p.x);circle.setAttribute('cy',p.y);circle.setAttribute('r','16');circle.setAttribute('class','te-node');text.setAttribute('x',p.x);text.setAttribute('y',p.y+7);text.setAttribute('text-anchor','middle');text.setAttribute('class','te-letter');text.textContent=p.l;text.setAttribute('lang','he');text.setAttribute('direction','rtl');g.append(circle,text);g.style.cursor='pointer';g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label',`Show gates containing ${p.l}`);g.addEventListener('click',()=>{const active=svg.querySelector('.te-node.is-selected');if(active)active.classList.remove('is-selected');circle.classList.add('is-selected');$('gate-detail').textContent=`${p.l} is paired with the other 21 letters. Select any line to compare both directions.`;});g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.click();}});svg.append(g);});wheel.append(svg);
  const corner=el('span','te-heat-label','');heat.append(corner);const headerRow=LETTERS.map(l=>{const n=el('span','te-heat-label');const b=el('bdi','',l);b.lang='he';b.dir='rtl';n.append(b);return n;});headerRow.forEach(n=>heat.append(n));
  const allCounts=LETTERS.flatMap(a=>LETTERS.map(b=>counts[a][b])),maxCell=Math.max(1,...allCounts);LETTERS.forEach(a=>{const lab=el('span','te-heat-label');const b=el('bdi','',a);b.lang='he';b.dir='rtl';lab.append(b);heat.append(lab);LETTERS.forEach(bLetter=>{const value=counts[a][bLetter],cell=el('button','te-heat-cell',value?value.toLocaleString():'·');cell.type='button';cell.style.background=colorFor(value,maxCell);cell.setAttribute('aria-label',`${a} followed by ${bLetter}: ${value.toLocaleString()} occurrences`);cell.title=`${a} → ${bLetter}: ${value.toLocaleString()}`;cell.addEventListener('click',()=>{$('gate-link-notice').textContent='';showGateDetail(a,bLetter,value,counts[bLetter][a]);});heat.append(cell);});});
  if(pendingLinkedGate){
    const {left,right}=pendingLinkedGate;pendingLinkedGate=null;
    const line=Array.from(svg.querySelectorAll('.te-edge')).find(node=>node.dataset.gatePair===left+right);
    selectGate(left,right,counts[left][right],counts[right][left],line);
    $('gate-link-notice').textContent='Linked canonical pair selected in the requested pinned audit.';
  }
}
function showGateDetail(a,b,forward,reverse){const pair=[a,b].sort((x,y)=>LETTERS.indexOf(x)-LETTERS.indexOf(y)),detail=$('gate-detail'),title=a===b?`Repeated-letter transition ${a} → ${b} (outside the 231 distinct-letter gates)`:`Gate ${pair[0]}–${pair[1]}`;detail.replaceChildren(el('span','',`${title} · ${a} → ${b}: ${forward.toLocaleString()} · ${b} → ${a}: ${reverse.toLocaleString()} · combined: ${(a===b?forward:forward+reverse).toLocaleString()}`));const save=el('button','te-button','Save gate counts');save.type='button';save.addEventListener('click',()=>{const key=$('gate-dataset').value,offline=MAM_GATE_AUDIT[key];saveArchive({type:'gate',query:`${pair[0]}–${pair[1]}`,scope:offline?key:activeDataset,method:offline?'Pinned MAM within-atom transitions, final forms folded; marks omitted':'Browser index adjacent normalized letters within each verse including across word boundaries',result:{pair,forward:{from:a,to:b,count:forward},reverse:{from:b,to:a,count:reverse},total:a===b?forward:forward+reverse},source:offline?{title:'Miqra according to the Masorah (MAM-simple)',source:'https://github.com/bdenckla/MAM-basics/tree/efa475deae6ed8992e4487298448e7954c0f2c4c/MAM-simple',license:'CC BY-SA 4.0',projection:offline.stats.projection,corpusHash:'e80c684ff87799286aac2d35532b93095a0f5e5fdc3ae52e742960b272f818c0',eligibleTransitions:offline.stats.eligible_transitions}:activeVerses[0]?.source});});detail.append(save);
  const atlas=gateAtlasHref(a,b);
  const key=$('gate-dataset').value;
  if(atlas&&(key==='Torah-qere'||key==='Torah-ketiv')){
    const link=el('a','te-citation','Open this pair’s research comparison');
    link.href=atlas;const row=el('p','te-meta');row.append(link);detail.append(row);
  }
}
function selectGate(a,b,forward,reverse,line){document.querySelectorAll('.te-edge.is-selected').forEach(n=>n.classList.remove('is-selected'));line?.classList.add('is-selected');showGateDetail(a,b,forward,reverse);}

function oldElsComparisons(){
  const groups=new Map();let legacy=0;
  for(const row of archiveCache.filter(x=>x.type==='els'&&isArchiveRow(x))){
    const count=row.comparisonCount||1;
    if(row.experimentId)groups.set(row.experimentId,Math.max(count,groups.get(row.experimentId)||0));
    else legacy+=count;
  }
  return legacy+[...groups.values()].reduce((sum,n)=>sum+n,0);
}
let archiveCache=[],elsTicket=0,rootTicket=0,rootController=null;
function cancelRoot(message){
  ++rootTicket;rootController?.abort();rootController=null;
  if(message)showNotice($('root-results'),message,'muted');
}
const ELS_METHOD='Per-verse normalized letter skips; each skip/direction is one hypothesis; independent-letter Poisson screening model; Bonferroni screening adjustment; overlapping windows not independent';
function cancelEls(message){
  ++elsTicket;$('els-cancel').disabled=true;
  if(message)showNotice($('els-results'),message,'muted');
}
function fmtP(value){return value===0?'below numerical precision (or zero rate)':value.toExponential(2);}
async function runEls(event){
  event.preventDefault();cancelEls();
  const out=$('els-results'),needle=normalizeHebrew($('els-phrase').value);
  if(needle.length<2){showNotice(out,'Enter a phrase with at least two Hebrew consonants.');return;}
  if(!activeVerses.length){showNotice(out,'Build an index before running an experiment.');return;}
  const maxWanted=Math.max(2,Math.min(100,Math.trunc(+$('els-max-skip').value)||2)),direction=$('els-direction').value;
  // Snapshot the exact data generation and method. Changing scope, rebuilding,
  // cancelling, or a newer run revokes the old run's right to render.
  const verses=activeVerses,scope=activeDataset,coverage=activeCoverage,corpusHash=coverage?.hash||null;
  const plan=elsPlan(verses,needle,maxWanted,direction);
  if(!plan.hypotheses.length){showNotice(out,'No skip of 2 or greater fits this phrase in the indexed verses.','muted');return;}
  const ticket=++elsTicket,experimentId=crypto.randomUUID(),historicCount=oldElsComparisons();
  const findings=[],hypotheses=[];let totalMatches=0;
  const progress=el('p','te-muted','Running sequence experiment…');out.replaceChildren(progress);
  $('els-cancel').disabled=false;
  try{
    for(const h of plan.hypotheses){
      await new Promise(resolve=>setTimeout(resolve,0));
      if(ticket!==elsTicket)return;
      const {shown,...summary}=scanElsHypothesis(verses,needle,h,plan.phraseProb,100-findings.length);
      hypotheses.push(summary);totalMatches+=summary.matches;
      for(const f of shown)findings.push({...f,...summary});
      progress.textContent=`Checked ${hypotheses.length} of ${plan.hypotheses.length} skip/direction hypotheses…`;
    }
    if(ticket!==elsTicket)return;
    const tested=hypotheses.length,correctionCount=tested+historicCount;
    const results=findings,complete=coverage?.complete===true;
    const method=ELS_METHOD,run={model:ELS_MODEL,direction,skipRange:`2–${plan.maxSkip}`,hypotheses,historyCount:historicCount,correctionCount,coverageComplete:complete,verseCount:verses.length,phraseProbability:plan.phraseProb};
    out.replaceChildren(el('p','te-warning',`${needle.length} Hebrew letters · skips 2–${plan.maxSkip} · ${tested.toLocaleString()} skip/direction hypotheses tested · ${totalMatches.toLocaleString()} matches total (${results.length.toLocaleString()} shown in scan order). Forward and backward are counted separately, including palindromes.`));
    const queryLabel=el('p','te-meta','Query: '),quoted=el('bdi','te-hebrew',needle);quoted.lang='he';quoted.dir='rtl';queryLabel.append(quoted,document.createTextNode(` · ${direction} · ${verses.length.toLocaleString()} indexed verses`));out.append(queryLabel);
    out.append(el('p','te-meta',complete?'Provider structure reconciled; scholarly review pending.':'Partial or unverified index; these are not full-corpus results.'));
    out.append(el('p','te-warning',`Illustrative Poisson screening only: assumes independent letter frequencies; overlapping windows and natural language violate this model. Bonferroni screening family: ${correctionCount.toLocaleString()} current and previously saved hypotheses (legacy/imported counts are not independently verified; unsaved attempts are missing). This is not a validated significance test or evidence of a code.`));
    if(maxWanted>plan.maxPossible)out.append(el('p','te-muted',`The longest indexed verse permits at most skip ${plan.maxPossible} for this phrase.`));
    const saveRun=el('button','te-button','Save full ELS experiment');saveRun.type='button';
    saveRun.addEventListener('click',()=>saveArchive({type:'els',experimentId,query:needle,comparisonCount:tested,scope,corpusHash,method,result:{...run,matches:totalMatches,shown:results.length},source:verses[0]?.source}));out.append(saveRun);
    if(!results.length){out.append(el('p','te-muted','No exact sequence found for the requested direction and skips.'));return;}
    for(const f of results){
      const adjusted=Math.min(1,f.rawP*correctionCount),card=el('article','te-result'),head=el('h4');
      head.append(citeLink(f.ref,f.source),document.createTextNode(` · skip ${f.skip} · ${f.direction}`));card.append(head);
      const p=el('p','te-hebrew',f.text);p.lang='he';p.dir='rtl';card.append(p,sourceLabel({source:f.source}));
      card.append(el('p','te-meta',`letter positions: ${f.positions.join(', ')} · ${f.matches} matches / ${f.opportunities} eligible windows for this skip and direction · model p=${fmtP(f.rawP)} · adjusted screening p=${fmtP(adjusted)}`));
      const actions=el('div','te-result-actions'),save=el('button','','Save ELS experiment');save.type='button';
      save.addEventListener('click',()=>saveArchive({type:'els',experimentId,query:needle,comparisonCount:tested,scope,corpusHash,method,result:{model:ELS_MODEL,ref:f.ref,text:f.text,skip:f.skip,direction:f.direction,positions:f.positions,matches:f.matches,opportunities:f.opportunities,lambda:f.lambda,rawP:f.rawP,adjustedP:adjusted,correctionCount,coverageComplete:complete},source:f.source}));
      const chav=el('button','','Discuss with Chavruta');chav.type='button';
      chav.addEventListener('click',()=>fillChavruta(`Exploratory ELS match at ${f.ref} (skip ${f.skip}, ${f.direction}).\n${f.text}\n\nThe independent-letter screening model is not a validated significance test. Please examine the source, method, and alternative explanations.`));
      actions.append(save,chav);card.append(actions);out.append(card);
    }
  }catch(error){if(ticket===elsTicket)showNotice(out,'Experiment interrupted: '+error.message);}
  finally{if(ticket===elsTicket){$('els-cancel').disabled=true;}}
}

function gematriaSearch(event){
  event.preventDefault();
  const target=+$('gematria-value').value,mode=$('gematria-mode').value,limit=Math.max(10,Math.min(500,Math.trunc(+$('gematria-limit').value)||100));
  renderGematriaResults($('gematria-results'),target,mode,limit);
}
function renderGematriaResults(out,target,mode,limit){
  if(!activeVerses.length){showNotice(out,'Build an index before searching.');return;}
  if(!Number.isSafeInteger(target)||target<1||target>1000000){showNotice(out,'Enter a positive whole gematria value up to 1,000,000.');return;}
  const {shown,total}=findGematriaEvidence(activeVerses,target,mode,limit),corpusHash=activeCoverage?.hash||null;
  const coverage=activeCoverage?.complete?'Provider structure reconciled; scholarly review pending.':'Partial or unverified index; counts are not full-corpus totals.';
  out.replaceChildren(el('p','te-warning',`${total.toLocaleString()} exact value matches for ${target}${total>shown.length?' · showing first '+shown.length.toLocaleString():''}. ${coverage} This deterministic lookup does not establish meaning or intention.`));
  out.append(el('p','te-meta','Word matches are contiguous Hebrew letter atoms, separate at maqaf, spaces and other punctuation. Whole verses are counted separately. Final forms have ordinary values. Quotations retain their delivered vowel and accent marks.'));
  for(const item of shown){
    const {v,kind,text,start,end,value}=item,method=kind==='word'?GEMATRIA_WORD_METHOD:GEMATRIA_VERSE_METHOD;
    const card=el('article','te-result'),h=el('h4');h.append(citeLink(v.ref,v.source),document.createTextNode(` · ${kind} · value ${value}`));card.append(h);
    const body=el('p','te-hebrew',text);body.lang='he';body.dir='rtl';
    card.append(body,el('p','te-meta',`Delivered-text offset [${start}, ${end}) · zero-based UTF-16, end exclusive`),sourceLabel(v));
    const actions=el('div','te-result-actions'),save=el('button','','Save gematria finding');save.type='button';
    save.addEventListener('click',()=>saveArchive({type:'gematria',query:String(target),comparisonCount:1,scope:v.dataset,corpusHash,method,result:{ref:v.ref,text,value,kind,start,end,verseText:v.text},source:v.source}));
    const chav=el('button','','Discuss with Chavruta');chav.type='button';
    chav.addEventListener('click',()=>fillChavruta(`Gematria lookup: ${text} has standard value ${value} (${kind}) at ${v.ref}.\n${v.text}\nMethod: ${method}\n\nPlease help separate the textual context from a numerical association and suggest what evidence could test the idea.`));
    actions.append(save,chav);card.append(actions);out.append(card);
  }
}

async function renderLexicon(study,out,ticket,signal){
  const {query,scope,corpusHash,result}=study;
  const loading=el('p','te-muted','Checking Sefaria lexical entries…');out.append(loading);
  const url=`https://www.sefaria.org/api/words/${encodeURIComponent(query)}?always_consonants=1`;
  try{
    const res=await fetch(url,{headers:{Accept:'application/json'},signal});
    if(!res.ok)throw Error(`Sefaria returned HTTP ${res.status}`);
    const entries=await res.json();
    if(ticket!==rootTicket)return;
    if(!Array.isArray(entries)||entries.some(e=>!e||typeof e!=='object'||Array.isArray(e)))throw Error('Unexpected dictionary response');
    loading.remove();
    const displayed=[];
    if(!entries.length)out.append(el('p','te-muted','No Sefaria lexicon entry was returned for this form. That does not rule out a root or grammatical analysis.'));
    else out.append(el('h3','','Sefaria lexicon matches (consonant lookup)'));
    for(const entry of entries.slice(0,12)){
      const headword=typeof entry.headword==='string'?entry.headword:'Lexicon entry',lexicon=typeof entry.parent_lexicon==='string'?entry.parent_lexicon:'Sefaria lexicon';
      const card=el('article','te-result');card.append(el('h4','',`${headword} · ${lexicon}`));
      const morphology=typeof entry.content?.morphology==='string'?entry.content.morphology:null;
      if(morphology)card.append(el('p','',`Morphology: ${morphology}`));
      const details=[];
      const visit=(node,depth=0)=>{
        if(!node||typeof node!=='object'||depth>20||details.length>100)return;
        if(typeof node.definition==='string'&&node.definition.trim())details.push(node.definition.trim());
        if(node.grammar&&typeof node.grammar==='object')for(const [key,value] of Object.entries(node.grammar)){
          const values=Array.isArray(value)?value.filter(v=>typeof v==='string').join(', '):value;
          if(typeof values==='string'&&values)details.push(`${key.replaceAll('_',' ')}: ${values}`);
        }
        Object.values(node).forEach(v=>visit(v,depth+1));
      };
      visit(entry.content);
      const definitions=[...new Set(details)].slice(0,8).map(d=>d.slice(0,10000));
      definitions.forEach(d=>card.append(el('p','',d)));
      const refs=Array.isArray(entry.refs)?entry.refs.filter(r=>typeof r==='string').slice(0,5):[];
      if(refs.length)card.append(el('p','te-meta',`Linked text references: ${refs.join(' · ')}`));
      out.append(card);displayed.push({headword,lexicon,morphology,definitions,refs});
    }
    if(entries.length>12)out.append(el('p','te-meta',`Showing 12 of ${entries.length} returned entries; saved dictionary evidence is limited to those displayed.`));
    const saveRoot=el('button','te-button','Save root analysis');saveRoot.type='button';
    saveRoot.addEventListener('click',()=>saveArchive({type:'root',query,scope,corpusHash,method:ROOT_METHOD,result:{...result,lexiconReturned:entries.length,matches:displayed},source:{title:'Sefaria Lexicon API',source:url,language:'Hebrew'}}));
    const link=el('a','te-citation','Open Sefaria lexicon lookup');link.href=url;link.target='_blank';link.rel='noopener noreferrer';out.append(link,saveRoot);
  }catch(error){
    if(ticket!==rootTicket||signal.aborted)return;
    loading.textContent=`Sefaria lexicon lookup unavailable: ${error.message}. Curated and tentative suggestions above remain separate from dictionary evidence.`;
  }finally{if(ticket===rootTicket)rootController=null;}
}
async function rootAnalysis(event){
  event.preventDefault();cancelRoot();
  const parsed=rootQuery($('root-word').value),out=$('root-results');out.replaceChildren();
  if(!parsed){showNotice(out,'Enter one Hebrew word without spaces, maqaf, other punctuation or mixed alphabets.');return;}
  if(!activeDataset||$('build-index').disabled){showNotice(out,'Wait for the selected index to finish loading or rebuilding, then analyze the word.');return;}
  const {query,normalized:norm}=parsed,scope=activeDataset,corpusHash=activeCoverage?.hash||null,coverageComplete=activeCoverage?.complete===true,ticket=rootTicket;
  const controller=new AbortController();rootController=controller;
  const heading=el('p','te-meta','Analyzing '),word=el('bdi','te-hebrew',query);word.lang='he';word.dir='rtl';heading.append(word,document.createTextNode(' · consonants only; not a grammatical identification'));out.append(heading);
  const exact=families.filter(f=>normalizeHebrew(f.root)===norm||f.words.some(w=>normalizeHebrew(w[0])===norm));
  for(const f of exact){
    const card=el('article','te-result');card.append(el('h4','',`Curated root family · ${f.root}`),el('p','',f.theme));
    f.words.forEach(w=>{const p=el('p',''),b=el('bdi','te-hebrew',w[0]);b.lang='he';b.dir='rtl';p.append(b,document.createTextNode(` · ${w[1]} · ${w[2]} · ${w[3]}`));card.append(p);});out.append(card);
  }
  const {hits,total,candidates,matched}=corpusRootEvidence(activeVerses,norm);
  out.append(el('p','te-meta',`${total} normalized whole-word atom matches in ${activeVerses.length} indexed verses${total>hits.length?' · showing first '+hits.length:''}. ${coverageComplete?'Provider structure reconciled; scholarly review pending.':'Partial or unverified index; not a full-corpus count.'} Maqaf and punctuation separate atoms.`));
  if(!exact.length)out.append(el('p','te-warning','No exact match in the curated root families. Tentative consonant candidates are not verified roots.'));
  for(const {v,text,start,end} of hits){
    const card=el('article','te-result'),h=el('h4');h.append(citeLink(v.ref,v.source),document.createTextNode(' · corpus spelling match'));
    const p=el('p','te-hebrew',text);p.lang='he';p.dir='rtl';card.append(h,p,el('p','te-meta',`Delivered-text offset [${start}, ${end}) · zero-based UTF-16`),sourceLabel(v));out.append(card);
  }
  if(!exact.length)for(const c of candidates){
    const found=matched.includes(c),card=el('article','te-result'),tag=found?'Tentative 3-consonant candidate':'Possible consonant skeleton';
    card.append(el('h4','',`${tag} · ${[...c].join('־')}`),el('p','te-muted',found?'These consonants occur together as a whole atom in the current index; that does not establish the root.':'One-affix removal or unchanged spelling only; weak roots and morphological patterns are not modeled.'));out.append(card);
  }
  const result={normalized:norm,curatedFamilies:exact.map(f=>f.root),candidates:exact.length?[]:candidates,attestedCandidates:exact.length?[]:matched,coverageComplete,indexedVerses:activeVerses.length,corpusMatches:total,corpusEvidence:hits.map(({v,text,start,end})=>({ref:v.ref,text,start,end,verseText:v.text,source:v.source}))};
  await renderLexicon({query,scope,corpusHash,result},out,ticket,controller.signal);
}

async function getArchive(){archiveCache=await request(store('archive').getAll());archiveCache.sort((a,b)=>(typeof b.created==='string'?b.created:'').localeCompare(typeof a.created==='string'?a.created:''));renderArchive();}
async function saveArchive(entry){const row={id:crypto.randomUUID(),created:new Date().toISOString(),...entry};await request(store('archive','readwrite').put(row));await getArchive();}
function fillChavruta(prompt){$('chavruta-note').value=prompt;$('chavruta-note').focus();document.getElementById('chavruta').scrollIntoView({behavior:'smooth'});}
function renderArchive(){const list=$('archive-list'),q=$('archive-filter').value.toLowerCase().trim();list.replaceChildren();const rows=archiveCache.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));$('archive-count').textContent=`${rows.length.toLocaleString()} shown · ${archiveCache.length.toLocaleString()} saved`;if(!rows.length){showNotice(list,archiveCache.length?'No saved finding matches this filter.':'Saved findings will appear here.','muted');return;}rows.forEach(row=>{const item=el('article','te-archive-item');
    if(!isArchiveRow(row)){
      item.append(el('h4','','Unrecognized legacy archive record'),el('p','te-warning','This record is preserved in the JSON export but cannot be displayed safely. Export a backup before deleting it.'));
      const del=el('button','te-button','Delete legacy record');del.type='button';
      del.addEventListener('click',async()=>{await request(store('archive','readwrite').delete(row.id));await getArchive();});item.append(del);list.append(item);return;
    }
    item.append(el('h4','',`${row.type||'finding'} · ${row.query||row.result?.ref||'untitled'}`));item.append(el('p','te-meta',`${new Date(row.created).toLocaleString()} · scope: ${row.scope||'not recorded'} · method: ${row.method||'not recorded'}`));if(row.archiveImport)item.append(el('p','te-warning','Imported backup · not independently verified'+(row.archiveImport.conflict?' · conflict copy (original retained)':'')));if(row.result?.ref)item.append(citeLink(row.result.ref,row.source));if(row.result?.text){const quote=el('p','te-hebrew',row.result.text);quote.lang='he';quote.dir='rtl';item.append(quote);}if(row.type==='gematria'&&Number.isSafeInteger(row.result?.start)&&Number.isSafeInteger(row.result?.end))item.append(el('p','te-meta',`Delivered-text offset [${row.result.start}, ${row.result.end})`));if(row.type==='els'&&row.result?.model!==ELS_MODEL)item.append(el('p','te-warning','Legacy sequence method; rerun before relying on direction, counts or screening values.'));if(row.result?.adjustedP!==undefined)item.append(el('p','te-meta',`Archived screening p-value: ${fmtP(Number(row.result.adjustedP))}`));item.append(sourceLabel({source:row.source}));const actions=el('div','te-result-actions'),open=el('button','','Prepare Chavruta question');open.type='button';open.addEventListener('click',()=>fillChavruta(`Archived ${row.type} finding: ${row.result?.ref||row.query||''}\n${row.result?.text||''}\nMethod: ${row.method||'not recorded'}${row.archiveImport?'\nImported backup; citation and claims not independently verified.':''}\n\nPlease examine the evidence, source edition, and alternative explanations.`));const del=el('button','','Delete');del.type='button';del.addEventListener('click',async()=>{await request(store('archive','readwrite').delete(row.id));await getArchive();});actions.append(open,del);item.append(actions);list.append(item);});}
function exportArchive(){const data={format:ARCHIVE_FORMAT,exported:new Date().toISOString(),entries:archiveCache};const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`torah-engine-archive-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);}
async function importArchive(event){
  const input=event.target,file=input.files?.[0],status=$('archive-import-status');if(!file)return;
  input.disabled=true;$('choose-archive-import').disabled=true;status.textContent='Checking backup…';let committed=false;
  try{
    if(file.size>ARCHIVE_MAX_BYTES)throw Error('Backup exceeds the 5 MiB import limit.');
    const rows=parseArchive(await file.text());
    // Read + merge + add in one serialized readwrite transaction so a
    // different tab cannot insert or overwrite a record between these steps.
    const plan=await new Promise((resolve,reject)=>{
      const tx=db.transaction('archive','readwrite'),s=tx.objectStore('archive'),r=s.getAll();
      let result,problem;
      r.onsuccess=()=>{try{result=planArchiveImport(r.result,rows);for(const row of result.additions)s.add(row);}catch(e){problem=e;tx.abort();}};
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(problem||tx.error||Error('Import transaction aborted.'));
      tx.onerror=()=>{}; // Default IndexedDB error handling aborts the batch.
    });
    committed=true;await getArchive();
    status.textContent=`Imported ${plan.additions.length} new record(s) · ${plan.duplicates} already present · ${plan.conflicts} conflict copy/copies. Existing records unchanged. Imported evidence is not independently verified.`;
  }catch(e){status.textContent=`Import failed: ${e.message} ${committed?'Backup was saved; reload to refresh the list.':'No entries changed.'}`;}
  finally{input.value='';input.disabled=false;$('choose-archive-import').disabled=false;}
}

async function copyChavruta(){const text=`Please act as a source-first Chavruta research companion. Examine this question without presuming a hidden code or intended pattern. Identify what the cited text directly says, distinguish that from interpretation, and suggest alternative explanations or checks.\n\n${$('chavruta-note').value.trim()}`;if(!$('chavruta-note').value.trim()){ $('copy-status').textContent='Add a question or choose a result first.';return;}try{await navigator.clipboard.writeText(text);$('copy-status').textContent='Study prompt copied. Open Chavruta and paste it into the conversation.';}catch{$('copy-status').textContent='Clipboard access was blocked. Select and copy the prompt manually.';}}
function sendToChavruta(event){const question=$('chavruta-note').value.trim();if(!question){event.preventDefault();$('copy-status').textContent='Add a question or choose a result first.';return;}const prompt=`Please act as a source-first Chavruta research companion. Examine this question without presuming a hidden code or intended pattern. Identify what the cited text directly says, distinguish that from interpretation, and suggest alternative explanations or checks.\n\n${question}`.slice(0,1200);try{localStorage.setItem('luminanexus_chavruta_prompt',prompt);}catch{event.preventDefault();$('copy-status').textContent='Could not pass the prompt to Chavruta. Copy it and open Chavruta manually.';}}

async function init(){
const link=readGateLink(window.location.search,{withDataset:true});
if(link.status==='valid'){
  $('gate-dataset').value=link.dataset;
  pendingLinkedGate=link.identity;
  $('gate-link-notice').textContent='Opening linked canonical pair in the requested pinned audit…';
}else if(link.status==='invalid'){
  $('gate-link-notice').textContent='This gate or pinned dataset link is unavailable. Choose a dataset and pair below; no linked pair was loaded.';
}
try{db=await openDb();if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);}catch(e){$('index-status').textContent=`Local browser database unavailable: ${e.message}`;if(pendingLinkedGate){pendingLinkedGate=null;$('gate-link-notice').textContent='Linked pair could not open because this browser database is unavailable.';}return;}const priorScope=$('scope').value;const priorVersion=selectedVersion()||MAM_VERSION;activeEdition=priorVersion;const ds=datasetKey(priorScope==='torah'?'Torah':'Tanakh',priorVersion);await loadDataset(ds);await getArchive();const switchDataset=async()=>{cancelEls();cancelRoot();++datasetLoadTicket;activeDataset='';activeVerses=[];activeCoverage=null;updateCoverage();renderGates();for(const id of ['text-results','els-results','gematria-results','root-results'])showNotice($(id),'Select or build the named edition, then search again.','muted');const scope=$('scope').value==='torah'?'Torah':'Tanakh';try{const version=selectedVersion();activeEdition=version;await loadDataset(datasetKey(scope,version));}catch{activeVerses=[];activeCoverage=null;updateCoverage();renderGates();}};$('edition').addEventListener('change',()=>{$('custom-edition-wrap').hidden=$('edition').value!=='custom';switchDataset();});$('custom-edition').addEventListener('change',switchDataset);$('export-manifest').addEventListener('click',exportManifest);$('build-index').addEventListener('click',indexScope);$('stop-index').addEventListener('click',()=>{stopRequested=true;$('stop-index').disabled=true;$('progress-label').textContent='Pause requested; finishing the current chapter…';});$('text-search-form').addEventListener('submit',searchText);$('els-form').addEventListener('submit',runEls);$('els-cancel').addEventListener('click',()=>cancelEls('Experiment cancelled. No partial results were saved.'));$('gematria-form').addEventListener('submit',gematriaSearch);$('root-form').addEventListener('submit',rootAnalysis);$('archive-filter').addEventListener('input',renderArchive);$('export-archive').addEventListener('click',exportArchive);$('choose-archive-import').addEventListener('click',()=>$('import-archive').click());$('import-archive').addEventListener('change',importArchive);$('copy-chavruta').addEventListener('click',copyChavruta);$('send-chavruta').addEventListener('click',sendToChavruta);$('gate-color-mode').addEventListener('change',renderGates);$('gate-dataset').addEventListener('change',()=>{$('gate-link-notice').textContent='';renderGates();});$('scope').addEventListener('change',switchDataset);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
