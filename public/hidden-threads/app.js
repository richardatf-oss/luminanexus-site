'use strict';
const $=id=>document.getElementById(id);
const THEMES=['The Letters That Speak','The Music of the Vowels','Words That Traveled','Stories Across Civilizations','The Beautiful Coincidence'];
const SYMBOLS=['א','ֵ','קָנֶה','𐤀','שׁ'];
const KINDS=['Historical','Traditional','Documentary','Hypothesis','Coincidence'];
const STORE='hidden-threads-notebook-v1';
let records=[],index=new Map(),activeGem=null,theme='',kind='',savedOnly=false,labIndex=0,labChoice=0,quizIndex=0,quizScore=0,quizAnswered=false,quizSelected=null;
let notebook={saved:[],read:[],notes:{}};
function validId(id){return typeof id==='string'&&/^\d{2,}$/.test(id)}
function cleanNotebook(value){const ok=Array.isArray(value?.saved)&&Array.isArray(value?.read)&&value.notes&&typeof value.notes==='object'&&!Array.isArray(value.notes);if(!ok)throw Error('Not a Hidden Threads notebook.');return {saved:[...new Set(value.saved.filter(validId))].slice(0,300),read:[...new Set(value.read.filter(validId))].slice(0,300),notes:Object.fromEntries(Object.entries(value.notes).filter(([k,v])=>validId(k)&&typeof v==='string').slice(0,300).map(([k,v])=>[k,v.slice(0,4000)]))}}
try{const stored=JSON.parse(localStorage.getItem(STORE)||'null');if(stored)notebook=cleanNotebook(stored)}catch{}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(notebook));return true}catch{return false}}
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
const kindInfo={Historical:'A documented linguistic relationship or transmission, sometimes with the exact route uncertain. See the full evidence and caveats.',Traditional:'A recognized Jewish interpretation or traditional wordplay; this is not necessarily the plain meaning or a historical etymology.',Documentary:'A verified text, manuscript, ancient translation, or inscription provides a tangible witness. Historical motive and direction can remain uncertain.',Hypothesis:'An interesting scholarly or exploratory proposal, not a proven conclusion.',Coincidence:'A beautiful poetic or phonetic connection without evidence of shared historical ancestry.'};
function reader(gem){
 activeGem=gem.id;const root=$('article');root.replaceChildren();
 const read=el('button',{class:'button mark-read',type:'button','aria-pressed':notebook.read.includes(gem.id),text:notebook.read.includes(gem.id)?'Explored ✓':'Mark as explored'});
 read.onclick=()=>{const was=notebook.read.includes(gem.id);notebook.read=was?notebook.read.filter(x=>x!==gem.id):[...notebook.read,gem.id];persist();read.textContent=was?'Mark as explored':'Explored ✓';read.setAttribute('aria-pressed',String(!was));counters()};
 const header=el('header',{class:'article-head'},[el('p',{class:'eyebrow',text:gem.theme}),tag(gem.kind),el('h1',{id:'detail-title',text:gem.title}),el('p',{class:'reference',text:gem.verse}),el('div',{class:'word',dir:'auto',text:gem.word}),el('p',{class:'lead',text:gem.abstract}),el('div',{class:'article-controls'},[markButton(gem),read])]);root.append(header);
 const body=el('section',{class:'reader-body','aria-label':'Evidence and interpretation'});
 body.append(el('div',{class:'type-note'},[el('strong',{text:gem.kind+' · '}),document.createTextNode(kindInfo[gem.kind])]));
 if(gem.id==='26'){const caption=el('figcaption',{},[document.createTextNode('Actual Aleppo Codex manuscript crop, Judges 18:30, folio 33 verso (public domain). '),hyperlink('Source and attribution','https://commons.wikimedia.org/wiki/File:Raised_Nun_in_Judges_18.30.jpg',true)]);body.append(el('figure',{class:'manuscript'},[el('img',{src:'/hidden-threads/raised-nun.jpg',alt:'Aleppo Codex manuscript with a small suspended nun above the writing line',width:323,height:169}),caption]))}
 for(const block of gem.blocks){const p=el('p');md(p,block.body);body.append(el('h3',{text:block.heading}),p)}
 const prompt = 'Explore this Hidden Threads of Torah discovery with me: '+gem.title+' ('+gem.verse+'). Distinguish the text, established evidence, traditional interpretation, and any speculative or poetic connections. Do not assert a historical relationship without evidence.';
 body.append(el('section',{class:'chapter-chavruta'},[el('h3',{text:'Continue the study with Chavruta'}),el('p',{text:'Open a source-based study question. Review it before asking.'}),el('a',{class:'button dark',href:'/?chavrutaMode=source-library&chavrutaQuestion='+encodeURIComponent(prompt)+'#chavruta',text:'Prepare a question for Chavruta'})]));
 root.append(body);
 const note=el('textarea',{id:'personal-note',maxlength:4000,placeholder:'What do you notice or want to investigate?'});
 note.value=notebook.notes[gem.id]||'';const status=el('p',{role:'status'});
 const save=el('button',{class:'button dark',type:'button',text:'Save reflection',onClick:()=>{const value=note.value.trim();if(value)notebook.notes[gem.id]=value;else delete notebook.notes[gem.id];status.textContent=persist()?'Reflection saved on this device.':'Reflection saved for this session; browser storage unavailable.';counters()}});
 root.append(el('section',{class:'reader-notes'},[el('h2',{text:'Your reflection'}),el('label',{for:'personal-note',text:'Write a note'}),note,el('small',{text:'Saved only in this browser. Export it from My Notebook.'}),save,status]));
 const related=gem.related.map(id=>index.get(id)).filter(Boolean).slice(0,6);
 if(related.length)root.append(el('section',{class:'related'},[el('h2',{text:'Follow a connected thread'}),el('p',{text:'Connections to explore, not a claim that all share an etymology.'}),el('div',{class:'related-list'},related.map(g=>hyperlink(g.title,'#gem-'+g.id)))]));
}
const LABS=[
 {label:'Name / there',id:'03',title:'Same letters, different vowels',base:'שם',options:[{he:'שֵׁם',name:'Shem · name',actual:'Attested Hebrew word',note:'Tzere gives the meaning name. Deuteronomy 12:5 places His Name there.'},{he:'שָׁם',name:'Sham · there',actual:'Attested Hebrew word',note:'Qamatz gives the meaning there. The consonants remain identical. A known rabbinic wordplay offers a spiritual echo, not an established shared etymology.'}]},
 {label:'Fire / ash',id:'02',title:'What if we change just the vowel?',base:'אש',options:[{he:'אֵשׁ',name:'Esh · fire',actual:'Attested Hebrew word',note:'The biblical word for fire. The burning bush in Exodus 3:2 burns without being consumed.'},{he:'אַשׁ',name:'Ash · imagined reading',actual:'Experimental revocalization',note:'Changing the vowel evokes English ash, a residue of fire. The English word comes through Germanic, and אֵפֶר is a Hebrew word for ash.'}]},
 {label:'Reeds / end',id:'08',title:'A tiny shift between two words',base:'סוף',options:[{he:'סוּף',name:'Suf · reeds',actual:'Attested Hebrew word',note:'Shuruk sits inside the vav. Moses is hidden in the reeds.'},{he:'סוֹף',name:'Sof · end',actual:'Attested Hebrew word',note:'Cholam is above the vav: end or conclusion. The literary meditation about endings becoming beginnings is symbolic, not a historical derivation.'}]},
 {label:'Fire in the covenant',id:'06',title:'A visible pattern in the first word',base:'בראשית',options:[{he:'בראשית',name:'Bereshit · first word',actual:'Consonantal biblical form',note:'Read the six letters from right to left: בר | אש | ית. This is a typographic division, not the word’s grammatical structure.'},{he:'ברית',name:'Brit · covenant',actual:'Extracted outside letters',note:'Remove the middle אש and the remaining consonants spell ברית, covenant. Tikkunei Zohar 18b attests the traditional association.'}]},
 {label:'The suspended nun',id:'26',title:'A letter suspended above the line',base:'מנשה',options:[{he:'מנשה',name:'Manasseh',actual:'Masoretic consonants',note:'Judges 18:30 has a suspended nun. The surviving Aleppo Codex is direct manuscript evidence.'},{he:'משה',name:'Moses',actual:'Reading without suspended nun',note:'Remove the nun and Moses remains; Exodus 2:22 names Gershom as Moses’ son. Greek witnesses preserve both names. The origin and motive are uncertain.'}]},
 {label:'Ram: resh / dalet',id:'25',title:'Two letters, two ancient readings',base:'אחר / אחד',options:[{he:'אַחַר',name:'Achar · behind',actual:'Masoretic reading',note:'Genesis 22:13 reads a ram behind (or after) in the Masoretic tradition.'},{he:'אֶחָד',name:'Echad · one',actual:'Variant reading',note:'Other textual witnesses read one ram. The visual similarity of resh and dalet makes copying confusion plausible, but does not settle which reading came first.'}]}
];
function drawLab(){
 $('lab-options').replaceChildren(...LABS.map((x,i)=>el('button',{type:'button','aria-pressed':i===labIndex,text:x.label,onClick:()=>{labIndex=i;labChoice=0;drawLab()}})));
 const x=LABS[labIndex],sel=x.options[labChoice];
 const options=el('div',{class:'change'},x.options.map((o,i)=>el('button',{class:'lab-toggle',type:'button','aria-pressed':i===labChoice,onClick:()=>{labChoice=i;drawLab()}},[el('span',{lang:'he',dir:'rtl',text:o.he}),el('strong',{text:o.name})])));
 const detail=el('div',{class:'lab-result','aria-live':'polite'},[el('strong',{text:sel.actual}),el('span',{class:'big',lang:'he',dir:'rtl',text:sel.he}),el('p',{text:sel.note}),hyperlink('Read the complete discovery with sources','#gem-'+x.id)]);
 const children=[el('p',{class:'eyebrow',text:'Choose a reading'}),el('h2',{text:x.title}),el('p',{text:'Base form: '+x.base}),options,detail];
 if(x.id==='26')children.push(el('figure',{class:'manuscript'},[el('img',{src:'/hidden-threads/raised-nun.jpg',alt:'Photograph of the suspended nun in the Aleppo Codex'}),el('figcaption',{},[hyperlink('Actual manuscript crop (public domain)','https://commons.wikimedia.org/wiki/File:Raised_Nun_in_Judges_18.30.jpg',true)])]));
 $('lab-panel').replaceChildren(...children)
}
const QUIZ=[
 {q:'What changes between שֵׁם and שָׁם?',answers:['The vowels','The consonants','The writing direction'],correct:0,id:'03',why:'The consonants שם stay the same; pointed vowels distinguish name and there.'},
 {q:'Does English ash descend from Hebrew אֵשׁ?',answers:['Yes, demonstrably','No historical relationship is established','Both words mean residue'],correct:1,id:'02',why:'The resemblance is a poetic coincidence; English ash has Germanic ancestry.'},
 {q:'What remains when אש is removed from בראשית?',answers:['בית','ברית','ראש'],correct:1,id:'06',why:'The remaining outside letters spell ברית (covenant), in their existing order.'},
 {q:'The raised nun in Judges 18:30 is…',answers:['A modern illustration only','A proven translation error','A visible feature of a historic manuscript'],correct:2,id:'26',why:'The Aleppo Codex preserves the raised letter; its historical motive remains uncertain.'},
 {q:'Which connection is a documented linguistic pathway?',answers:['Hebrew luz → Spanish luz','Semitic oil vocabulary → Arabic → Spanish aceite','Hebrew fire → English ash'],correct:1,id:'20',why:'Arabic zayt and the Spanish oil vocabulary share a documented transmission pathway. Hebrew olive belongs to the wider Semitic family.'},
 {q:'What does the Ugaritic comparison show about Isaiah’s Leviathan?',answers:['A shared pair of unusual serpent epithets','Proof Isaiah copied one particular tablet','Isaiah explicitly says seven heads'],correct:0,id:'27',why:'The paired epithets are extraordinary textual parallels, not proof of direct copying.'}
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
function drawNotebook(){
 const root=$('notebook-content');root.replaceChildren();
 const ids=[...new Set([...notebook.saved,...Object.keys(notebook.notes),...notebook.read])].filter(id=>index.has(id));
 if(!ids.length){root.append(el('div',{class:'empty'},[el('p',{text:'Your notebook is empty. Save a discovery, mark it explored, or write a reflection.'}),hyperlink('Explore the discoveries','#explore')]));return}
 for(const id of ids){const gem=index.get(id),note=notebook.notes[id];root.append(el('article',{class:'notebook-card'},[tag(gem.kind),el('h3',{},[hyperlink(gem.title,'#gem-'+id)]),el('p',{text:note||'No reflection yet.'}),el('small',{text:[notebook.saved.includes(id)?'Saved':null,notebook.read.includes(id)?'Explored':null].filter(Boolean).join(' · ')}),el('div',{class:'article-controls'},[markButton(gem),hyperlink('Read or edit reflection','#gem-'+id)])]))}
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
  records=await resp.json();if(!Array.isArray(records)||!records.every(g=>validId(g.id)&&g.title&&Array.isArray(g.blocks)))throw Error('Discovery collection is invalid.');
  index=new Map(records.map(g=>[g.id,g]));$('loading').hidden=true;
  for(const x of THEMES)$('theme-filter').append(el('option',{value:x,text:x}));
  for(const x of KINDS)$('kind-filter').append(el('option',{value:x,text:x}));
  $('search').oninput=drawCards;$('search-form').onsubmit=e=>{e.preventDefault();drawCards()};
  $('theme-filter').onchange=e=>{theme=e.target.value;drawCards();drawPaths()};$('kind-filter').onchange=e=>{kind=e.target.value;drawCards()};$('only-saved').onchange=e=>{savedOnly=e.target.checked;drawCards()};
  $('clear-filters').onclick=()=>{$('search').value='';$('kind-filter').value='';$('theme-filter').value='';$('only-saved').checked=false;theme=kind='';savedOnly=false;drawPaths();drawCards()};
  $('random-gem').onclick=()=>{const unread=records.filter(g=>!notebook.read.includes(g.id));const pool=unread.length?unread:records;location.hash='gem-'+pool[Math.floor(Math.random()*pool.length)].id};
  $('export').onclick=()=>{const blob=new Blob([JSON.stringify({format:'hidden-threads-notebook-v1',...notebook},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=el('a',{href:url,download:'Hidden_Threads_My_Notebook.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);$('notebook-status').textContent='Export prepared.'};
  $('import').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>1500000)throw Error('Notebook is too large.');const data=JSON.parse(await file.text());if(data.format!=='hidden-threads-notebook-v1')throw Error('Wrong notebook format.');const imported=cleanNotebook(data);notebook={saved:[...new Set([...notebook.saved,...imported.saved])],read:[...new Set([...notebook.read,...imported.read])],notes:{...imported.notes,...notebook.notes}};const ok=persist();$('notebook-status').textContent=ok?'Merged notebook; existing reflections preserved.':'Merged for this session only.';drawNotebook();counters()}catch(err){$('notebook-status').textContent=err.message}finally{e.target.value=''}};
  window.addEventListener('hashchange',route);route();
 }catch(err){$('loading').hidden=true;$('error').hidden=false;$('error').textContent=err.message+' Please refresh or try again later.'}
}
init();
