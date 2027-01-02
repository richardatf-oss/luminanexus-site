'use strict';
import {kleinLookupHref,kleinWords} from '../klein-reference.js';
import { EVIDENCE_KIND_DESCRIPTIONS as kindInfo, LABS } from './study-data.js';
import { emptyNotebook, validateNotebook, importNotebook, mergeNotebooks, exportNotebook, MAX_IMPORT_BYTES } from './notebook-model.js';
import { catalogProvenance, createDiscoveryStudyCard, createWordLabStudyCard, studyCardDownload } from './source-study-card.js';
const $=id=>document.getElementById(id);
const THEMES=['The Letters That Speak','The Music of the Vowels','Words That Traveled','Stories Across Civilizations','The Beautiful Coincidence','Letters That Changed the Story'];
const SYMBOLS=['א','ֵ','קָנֶה','𐤀','שׁ','יו'];
const KINDS=['Historical','Traditional','Documentary','Hypothesis','Coincidence'];
const STORE='hidden-threads-notebook-v1';
let records=[],index=new Map(),activeGem=null,theme='',kind='',savedOnly=false,labIndex=0,labChoice=0,quizIndex=0,quizScore=0,quizAnswered=false,quizSelected=null;
let notebook=emptyNotebook();
let catalogSource=null, storedNotebookUnreadable=false;
function validId(id){return typeof id==='string'&&/^\d{2,32}$/.test(id)}
try{const stored=JSON.parse(localStorage.getItem(STORE)||'null');if(stored)notebook=validateNotebook(stored)}catch{storedNotebookUnreadable=true}
function persist(){if(storedNotebookUnreadable)return false;try{localStorage.setItem(STORE,JSON.stringify(validateNotebook(notebook)));return true}catch{return false}}
function el(tag,opts={},children=[]){const node=document.createElement(tag);for(const [k,v] of Object.entries(opts)){if(k==='class')node.className=v;else if(k==='text')node.textContent=v;else if(k.startsWith('on'))node.addEventListener(k.slice(2).toLowerCase(),v);else if(v!==null&&v!==undefined)node.setAttribute(k,String(v))}for(const c of [].concat(children))if(c!=null)node.append(c);return node}
function hyperlink(text,href,external=false){return el('a',{text,href,...(external?{target:'_blank',rel:'noopener noreferrer'}:{})})}
function normalize(s){return s.normalize('NFD').replace(/[\u0591-\u05c7\u0300-\u036f]/g,'').toLowerCase()}
function md(node,source){
 // Only safe HTTPS links from the curated data; all text is textContent.
 const pattern=/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/gu;let last=0;
 for(const m of source.matchAll(pattern)){
   node.append(document.createTextNode(source.slice(last,m.index)));
   if(m[1]){try{const u=new URL(m[2]);node.append(u.protocol==='https:'?hyperlink(m[1],u.href,true):document.createTextNode(m[1]))}catch{node.append(document.createTextNode(m[1]))}}
   else node.append(el(m[3]?'strong':'em',{text:m[3]||m[4]}));
   last=m.index+m[0].length;
 }
 node.append(document.createTextNode(source.slice(last)));
}
function tag(kind){return el('span',{class:'tag '+kind.toLowerCase(),text:kind})}
function counters(){ $('total-gems').textContent=records.length;$('hero-read').textContent=notebook.read.filter(x=>index.has(x)).length;$('nav-count').textContent=notebook.saved.length?String(notebook.saved.length):'';}
function markButton(gem){const b=el('button',{class:'bookmark',type:'button','aria-pressed':notebook.saved.includes(gem.id),'aria-label':(notebook.saved.includes(gem.id)?'Remove saved discovery: ':'Save discovery: ')+gem.title,text:notebook.saved.includes(gem.id)?'Saved':'Save'});b.addEventListener('click',()=>{const had=notebook.saved.includes(gem.id);notebook.saved=had?notebook.saved.filter(x=>x!==gem.id):[...notebook.saved,gem.id];const ok=persist();b.textContent=had?'Save':'Saved';b.setAttribute('aria-pressed',String(!had));b.setAttribute('aria-label',(had?'Save discovery: ':'Remove saved discovery: ')+gem.title);counters();if(!ok)$('result-count').textContent='Saved for this session only. Browser storage is unavailable.';if(savedOnly&&location.hash==='#explore')drawCards()});return b}
function createCard(gem){
 const top=el('div',{class:'card-top'},[tag(gem.kind),markButton(gem)]);
 const word=el('div',{class:'word',dir:'auto',text:gem.word});
 const copy=el('div',{class:'card-copy'},[el('span',{class:'reference',text:gem.verse}),el('h3',{text:gem.title}),el('p',{text:gem.abstract}),el('a',{class:'card-link',href:'#gem-'+gem.id,text:'Read discovery'})]);
 if(notebook.read.includes(gem.id))copy.append(el('span',{class:'read-tag',text:'Explored'}));
 return el('article',{class:'gem-card'},[top,word,copy]);
}
function drawPaths(){
 $('paths').replaceChildren(...THEMES.map((t,i)=>el('button',{class:'path'+(theme===t?' active':''),type:'button','aria-pressed':theme===t,onClick:()=>{theme=theme===t?'':t;$('theme-filter').value=theme;drawCards();drawPaths();$('collection-title').scrollIntoView({block:'start'});}},[el('span',{class:'path-mark',text:SYMBOLS[i], 'aria-hidden':'true'}),el('strong',{text:t}),el('small',{text:records.filter(r=>r.theme===t).length+' discoveries'})])));
}
function drawCards(){
 const q=normalize($('search').value.trim());const result=records.filter(g=>{let content=normalize([g.title,g.word,g.theme,g.kind,g.verse,g.abstract,...g.blocks.map(b=>b.body)].join(' '));return (!q||q.split(/\s+/).every(t=>content.includes(t)))&&(!theme||g.theme===theme)&&(!kind||g.kind===kind)&&(!savedOnly||notebook.saved.includes(g.id))});
 $('result-count').textContent=result.length+' of '+records.length+' discoveries';
 $('cards').replaceChildren(...(result.length?result.map(createCard):[el('div',{class:'empty',text:'No matching discoveries. Try a different word or clear the filters.'})]));
}

function sourceCardControls(makeCard,isCurrent){
 const status=el('p',{class:'source-export-status',role:'status'});
 function offer(format){
  if(!isCurrent())return;
  let url;
  try{
    const file=studyCardDownload(makeCard(),format);
    url=URL.createObjectURL(new Blob([file.text],{type:file.mime}));
    const a=el('a',{href:url,download:file.filename});document.body.append(a);a.click();a.remove();
    status.textContent='Prepared '+file.filename+'.';
  }catch(error){status.textContent='Could not prepare study card: '+error.message}
  finally{if(url)setTimeout(()=>URL.revokeObjectURL(url),1000)}
 }
 return el('details',{class:'source-study-card'},[
  el('summary',{text:'Download a source study card'}),
  el('p',{text:'Keep the exact displayed wording or selected Word Lab reading, Hebrew-only comparison tokens, curated source references and evidence classification. Generated locally; no personal reflections, bookmark history or new source queries.'}),
  el('div',{class:'source-export-actions'},[
   el('button',{type:'button',class:'button secondary',text:'Download JSON',onClick:()=>offer('json')}),
   el('button',{type:'button',class:'button secondary',text:'Download text',onClick:()=>offer('text')})
  ]),status
 ]);
}
function dictionaryReferences(words){
 const links=words.map(word=>{const href=kleinLookupHref(word);if(!href)return null;return el('a',{href,class:'klein-word-link','aria-label':'Look up '+word+' in Klein Dictionary'},[el('bdi',{lang:'he',dir:'rtl',text:word}),document.createTextNode(' · Klein ↗')])}).filter(Boolean);
 if(!links.length)return null;
 return el('section',{class:'klein-references','aria-label':'Dictionary lookup'},[el('h3',{text:'Check the word in Klein'}),el('p',{text:'Look up the displayed Hebrew spelling, including experimental readings. A suggested dictionary entry does not prove a particular pronunciation or a common origin.'}),el('div',{class:'klein-word-links'},links)]);
}
function reader(gem){
 activeGem=gem.id;const root=$('article');root.replaceChildren();
 const read=el('button',{class:'button mark-read',type:'button','aria-pressed':notebook.read.includes(gem.id),text:notebook.read.includes(gem.id)?'Explored ✓':'Mark as explored'});
 read.onclick=()=>{const was=notebook.read.includes(gem.id);notebook.read=was?notebook.read.filter(x=>x!==gem.id):[...notebook.read,gem.id];persist();read.textContent=was?'Mark as explored':'Explored ✓';read.setAttribute('aria-pressed',String(!was));counters()};
 const header=el('header',{class:'article-head'},[el('p',{class:'eyebrow',text:gem.theme}),tag(gem.kind),el('h1',{id:'detail-title',text:gem.title}),el('p',{class:'reference',text:gem.verse}),el('div',{class:'word',dir:'auto',text:gem.word}),el('p',{class:'lead',text:gem.abstract}),el('div',{class:'article-controls'},[markButton(gem),read])]);root.append(header);
 const body=el('section',{class:'reader-body','aria-label':'Evidence and interpretation'});
 body.append(el('div',{class:'type-note'},[el('strong',{text:gem.kind+' · '}),document.createTextNode(kindInfo[gem.kind])]));
 if(gem.id==='26'){const caption=el('figcaption',{},[document.createTextNode('Actual Aleppo Codex manuscript crop, Judges 18:30, folio 33 verso (public domain). '),hyperlink('Source and attribution','https://commons.wikimedia.org/wiki/File:Raised_Nun_in_Judges_18.30.jpg',true)]);body.append(el('figure',{class:'manuscript'},[el('img',{src:'/hidden-threads/raised-nun.jpg',alt:'Aleppo Codex manuscript with a small suspended nun above the writing line',width:323,height:169}),caption]))}
 for(const block of gem.blocks){const p=el('p');md(p,block.body);body.append(el('h3',{text:block.heading}),p)}
 const words=kleinWords(gem.word);if(gem.id==='02')words.push('אֵפֶר');
 body.append(...[dictionaryReferences(words)].filter(Boolean));
 body.append(sourceCardControls(()=>createDiscoveryStudyCard(gem,catalogSource),()=>activeGem===gem.id&&location.hash==='#gem-'+gem.id));
 const prompt = 'Explore this Hidden Threads of Torah discovery with me: '+gem.title+' ('+gem.verse+'). Distinguish the text, established evidence, traditional interpretation, and any speculative or poetic connections. Do not assert a historical relationship without evidence.';
 body.append(el('section',{class:'chapter-chavruta'},[el('h3',{text:'Continue the study with Chavruta'}),el('p',{text:'Open a source-based study question. Review it before asking.'}),el('a',{class:'button dark',href:'/?chavrutaMode=source-library&chavrutaQuestion='+encodeURIComponent(prompt)+'#chavruta',text:'Prepare a question for Chavruta'})]));
 root.append(body);
 const note=el('textarea',{id:'personal-note',maxlength:4000,placeholder:'What do you notice or want to investigate?'});
 note.value=notebook.notes[gem.id]||'';const status=el('p',{role:'status'});
 const save=el('button',{class:'button dark',type:'button',text:'Save reflection',onClick:()=>{const value=note.value.trim();if(value)notebook.notes[gem.id]=value;else delete notebook.notes[gem.id];status.textContent=persist()?'Reflection saved on this device.':'Reflection saved for this session; browser storage unavailable.';counters()}});
 root.append(el('section',{class:'reader-notes'},[el('h2',{text:'Your reflection'}),el('label',{for:'personal-note',text:'Write a note'}),note,el('small',{text:'Saved only in this browser. Export it from My Notebook.'}),save,status,alternateReflections(gem.id)]));
 const related=gem.related.map(id=>index.get(id)).filter(Boolean).slice(0,6);
 if(related.length)root.append(el('section',{class:'related'},[el('h2',{text:'Follow a connected thread'}),el('p',{text:'Connections to explore, not a claim that all share an etymology.'}),el('div',{class:'related-list'},related.map(g=>hyperlink(g.title,'#gem-'+g.id)))]));
}

function drawLab(){
 $('lab-options').replaceChildren(...LABS.map((x,i)=>el('button',{type:'button','aria-pressed':i===labIndex,text:x.label,onClick:()=>{labIndex=i;labChoice=0;drawLab()}})));
 const x=LABS[labIndex],sel=x.options[labChoice];
 const options=el('div',{class:'change'},x.options.map((o,i)=>el('button',{class:'lab-toggle',type:'button','aria-pressed':i===labChoice,onClick:()=>{labChoice=i;drawLab()}},[el('span',{lang:'he',dir:'rtl',text:o.he}),el('strong',{text:o.name})])));
 const detail=el('div',{class:'lab-result','aria-live':'polite'},[el('strong',{text:sel.actual}),el('span',{class:'big',lang:'he',dir:'rtl',text:sel.he}),el('p',{text:sel.note}),hyperlink('Read the complete discovery with sources','#gem-'+x.id)]);
 const chosen=labChoice;const refs=dictionaryReferences(kleinWords(sel.he));
 const children=[el('p',{class:'eyebrow',text:'Choose a reading'}),el('h2',{text:x.title}),el('p',{text:'Base form: '+x.base}),options,detail,...[refs].filter(Boolean),sourceCardControls(()=>createWordLabStudyCard(index.get(x.id),x,chosen,catalogSource),()=>location.hash==='#lab'&&LABS[labIndex]===x&&labChoice===chosen)];
 if(x.id==='26')children.push(el('figure',{class:'manuscript'},[el('img',{src:'/hidden-threads/raised-nun.jpg',alt:'Photograph of the suspended nun in the Aleppo Codex'}),el('figcaption',{},[hyperlink('Actual manuscript crop (public domain)','https://commons.wikimedia.org/wiki/File:Raised_Nun_in_Judges_18.30.jpg',true)])]));
 $('lab-panel').replaceChildren(...children)
}
const QUIZ=[
 {q:'What changes between שֵׁם and שָׁם?',answers:['The vowels','The consonants','The writing direction'],correct:0,id:'03',why:'The consonants שם stay the same; pointed vowels distinguish name and there.'},
 {q:'Does English ash descend from Hebrew אֵשׁ?',answers:['Yes, demonstrably','No historical relationship is established','Both words mean residue'],correct:1,id:'02',why:'The resemblance is a poetic coincidence; English ash has Germanic ancestry.'},
 {q:'What remains when אש is removed from בראשית?',answers:['בית','ברית','ראש'],correct:1,id:'06',why:'The remaining outside letters spell ברית (covenant), in their existing order.'},
 {q:'The raised nun in Judges 18:30 is…',answers:['A modern illustration only','A proven translation error','A visible feature of a historic manuscript'],correct:2,id:'26',why:'The Aleppo Codex preserves the raised letter; its historical motive remains uncertain.'},
 {q:'Which connection is a documented linguistic pathway?',answers:['Hebrew luz → Spanish luz','Semitic oil vocabulary → Arabic → Spanish aceite','Hebrew fire → English ash'],correct:1,id:'20',why:'Arabic zayt and the Spanish oil vocabulary share a documented transmission pathway. Hebrew olive belongs to the wider Semitic family.'},
 {q:'What does the Ugaritic comparison show about Isaiah’s Leviathan?',answers:['A shared pair of unusual serpent epithets','Proof Isaiah copied one particular tablet','Isaiah explicitly says seven heads'],correct:0,id:'27',why:'The paired epithets are extraordinary textual parallels, not proof of direct copying.'},
 {q:'What does the Greek version of Ezekiel 9:2 describe?',answers:['A recovered original Hebrew manuscript','A blue-stone belt instead of a writing case','A historical photograph of the scribe'],correct:1,id:'29',why:'The Greek witness describes a blue-stone belt; the Hebrew describes a writing case. A different underlying Hebrew reading is a hypothesis, not an established reconstruction.'},
 {q:'What does Hebrew מִי (mi) mean?',answers:['Me','He','Who'],correct:2,id:'30',why:'מִי means who; הוּא means he. These echoes of English sounds are delightful coincidences, not evidence of shared ancestry.'},
 {q:'Which connection is historically documented?',answers:['The biblical name manna traveled into English through other languages','English who comes from Hebrew הוּא','The original etymology of manna is settled'],correct:0,id:'31',why:'The transmission of the biblical name into English is documented through Aramaic, Greek and Latin; the original Hebrew term’s etymology remains debated.'},
 {q:'What is established about the mirror comparison?',answers:['English mirror is proven to descend from Hebrew מַרְאָה','The pointed plural בְּמַרְאֹת occurs in both the night-vision and bronze-mirror passages','Marah the bitter place-name is the same word'],correct:1,id:'32',why:'Genesis 46:2 and Exodus 38:8 use the same pointed form, but different contexts. English mirror and Spanish mirar have a Latin history; their resemblance to Hebrew is not proof of borrowing.'},
 {q:'What is established about Iyov (איוב) and oyev (אויב)?',answers:['Job’s name is proven to mean enemy','Their middle letters exchange places in a traditional rhetorical wordplay','A scribe demonstrably changed Job’s name'],correct:1,id:'33',why:'Bava Batra 16a:8 interprets Job’s rhetorical question. The spellings are anagrams, so each totals 19; this is neither a textual variant nor proof of the name’s derivation.'},
 {q:'What does the Punic title ŠPṬ on the Carthaginian stone establish?',answers:['A documented cognate to the Hebrew judging root','Proof Carthage adopted Torah law','An identical judicial constitution'],correct:0,id:'34',why:'Punic and Hebrew share the judging/governing root. Livy records the title in Latin as sufetes; neither witness proves institutional borrowing.'},
 {q:'What does Babylonian tablet BM 114789 actually record?',answers:['A biography of Potiphar','Proof every courtier was a eunuch','A named official and the Akkadian chief court title'],correct:2,id:'35',why:'The published tablet records a transaction and rab ša-rēši. Jursa strongly identifies the name with Jeremiah’s official; the title alone does not establish bodily status.'}
];
function drawQuiz(){
 const root=$('quiz');root.replaceChildren();
 if(quizIndex>=QUIZ.length){root.append(el('div',{class:'quiz-panel'},[el('p',{class:'eyebrow',text:'Study trail complete'}),el('h2',{text:quizScore+' of '+QUIZ.length+' understood'}),el('p',{text:'Every question has a source trail. Explore the discoveries again or restart.'}),el('button',{class:'button dark',type:'button',text:'Practice again',onClick:()=>{quizIndex=0;quizScore=0;quizAnswered=false;quizSelected=null;drawQuiz()}})]));return}
 const item=QUIZ[quizIndex];const feedback=el('div',{role:'status'});const next=el('button',{class:'button dark',type:'button',text:'Next question',hidden:'',onClick:()=>{quizIndex++;quizAnswered=false;quizSelected=null;drawQuiz()}});
 const finishAnswer=(i,focus=false)=>{cards.forEach((b,n)=>{b.disabled=true;if(n===item.correct)b.classList.add('correct');else if(n===i)b.classList.add('incorrect')});feedback.className='quiz-feedback';feedback.replaceChildren(el('strong',{text:i===item.correct?'Correct.':'Consider the evidence.'}),el('p',{text:item.why}),hyperlink('Read the source discovery','#gem-'+item.id));next.hidden=false;if(focus)next.focus()};
 const cards=item.answers.map((answer,i)=>el('button',{class:'quiz-option',type:'button',text:answer,onClick:()=>{
   if(quizAnswered)return;quizAnswered=true;quizSelected=i;if(i===item.correct)quizScore++;finishAnswer(i,true)
 }}));
 root.append(el('section',{class:'quiz-panel'},[el('p',{class:'quiz-progress',text:'Question '+(quizIndex+1)+' of '+QUIZ.length+' · '+quizScore+' correct'}),el('h2',{text:item.q}),el('div',{class:'quiz-options'},cards),feedback,el('div',{class:'quiz-actions'},[next])]));if(quizAnswered&&quizSelected!==null)finishAnswer(quizSelected);
}
function alternateReflections(id){
 const items=notebook.alternates[id]||[];
 if(!items.length)return null;
 return el('details',{class:'alternate-reflections'},[el('summary',{text:items.length+' alternate reflection'+(items.length===1?'':'s')+' preserved'}),el('p',{class:'muted',text:'These are distinct reflections retained from notebook imports. They are included in your next export.'}),...items.map((v,i)=>el('section',{class:'alternate-reflection'},[el('strong',{text:'Alternate '+(i+1)}),el('p',{dir:'auto',text:v})]))]);
}
function drawNotebook(){
 if(storedNotebookUnreadable&&!$('notebook-status').textContent)$('notebook-status').textContent='Existing browser storage could not be read and will not be overwritten. Export any new session notes before leaving.';
 const root=$('notebook-content');root.replaceChildren();
 const ids=[...new Set([...notebook.saved,...Object.keys(notebook.notes),...Object.keys(notebook.alternates),...notebook.read])].filter(id=>index.has(id));
 if(!ids.length){root.append(el('div',{class:'empty'},[el('p',{text:'Your notebook is empty. Save a discovery, mark it explored, or write a reflection.'}),hyperlink('Explore the discoveries','#explore')]));return}
 for(const id of ids){const gem=index.get(id),note=notebook.notes[id];root.append(el('article',{class:'notebook-card'},[tag(gem.kind),el('h3',{},[hyperlink(gem.title,'#gem-'+id)]),el('p',{text:note||'No primary reflection yet.'}),alternateReflections(id),el('small',{text:[notebook.saved.includes(id)?'Saved':null,notebook.read.includes(id)?'Explored':null].filter(Boolean).join(' · ')}),el('div',{class:'article-controls'},[markButton(gem),hyperlink('Read or edit reflection','#gem-'+id)])]))}
}
function route(){
 const hash=location.hash.slice(1)||'explore';
 const gem=hash.startsWith('gem-')?index.get(hash.slice(4)):null;
 const section=gem?'detail':['explore','lab','study','notebook'].includes(hash)?hash:'explore';
 document.querySelectorAll('.view').forEach(view=>view.hidden=view.id!==section);
 document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===(section==='detail'?'explore':section))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(gem)reader(gem);else if(section==='explore'){drawPaths();drawCards()}else if(section==='lab')drawLab();else if(section==='study')drawQuiz();else drawNotebook();
 counters();window.scrollTo({top:0,behavior:'instant'});const heading=document.querySelector('#'+section+' h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
}
async function init(){
 try{
  const resp=await fetch('/hidden-threads/gems.json',{cache:'no-cache'});if(!resp.ok)throw Error('The discoveries could not be loaded.');
  const bytes=await resp.arrayBuffer();
  catalogSource=await catalogProvenance(bytes);
  records=JSON.parse(new TextDecoder().decode(bytes));if(!Array.isArray(records)||!records.every(g=>validId(g.id)&&g.title&&Array.isArray(g.blocks)))throw Error('Discovery collection is invalid.');
  index=new Map(records.map(g=>[g.id,g]));$('loading').hidden=true;
  for(const x of THEMES)$('theme-filter').append(el('option',{value:x,text:x}));
  for(const x of KINDS)$('kind-filter').append(el('option',{value:x,text:x}));
  $('search').oninput=drawCards;$('search-form').onsubmit=e=>{e.preventDefault();drawCards()};
  $('theme-filter').onchange=e=>{theme=e.target.value;drawCards();drawPaths()};$('kind-filter').onchange=e=>{kind=e.target.value;drawCards()};$('only-saved').onchange=e=>{savedOnly=e.target.checked;drawCards()};
  $('clear-filters').onclick=()=>{$('search').value='';$('kind-filter').value='';$('theme-filter').value='';$('only-saved').checked=false;theme=kind='';savedOnly=false;drawPaths();drawCards()};
  $('random-gem').onclick=()=>{const unread=records.filter(g=>!notebook.read.includes(g.id));const pool=unread.length?unread:records;location.hash='gem-'+pool[Math.floor(Math.random()*pool.length)].id};
  $('export').onclick=()=>{try{const blob=new Blob([exportNotebook(notebook)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a',{href:url,download:'Hidden_Threads_My_Notebook.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('notebook-status').textContent='Export prepared.'}catch(err){$('notebook-status').textContent=err.message}};
  $('import').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>MAX_IMPORT_BYTES)throw Error('Notebook is too large; no changes made.');const imported=importNotebook(await file.text());const merged=mergeNotebooks(notebook,imported);notebook=merged.notebook;const ok=persist();const summary=merged.addedAlternates?' '+merged.addedAlternates+' distinct alternate reflection(s) preserved.':'';$('notebook-status').textContent=(ok?'Merged notebook; existing reflections preserved.':'Merged for this session only; export before leaving.')+summary;drawNotebook();counters()}catch(err){$('notebook-status').textContent=err.message}finally{e.target.value=''}};
  window.addEventListener('hashchange',route);route();
 }catch(err){$('loading').hidden=true;$('error').hidden=false;$('error').textContent=err.message+' Please refresh or try again later.'}
}
init();
