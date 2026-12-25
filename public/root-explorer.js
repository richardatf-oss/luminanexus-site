import { families } from './root-explorer-data.js';
const byId=id=>document.getElementById(id);
const finals={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
export function normalize(value){return String(value).normalize('NFKD').replace(/[\u0591-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/g,'').replace(/[ךםןףץ]/g,l=>finals[l]).replace(/[־\-\s]/g,'').toLowerCase();}
const READING_MARK = /[\u05B0-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]/u;
export const hasReadingMarks = value => READING_MARK.test(String(value).normalize('NFKD'));

// An explicitly supplied mark is a constraint on its own Hebrew letter.
// Unspecified marks are wildcards; cantillation, separators and final
// letter shapes are treated like the existing broad search.
function hebrewClusters(value) {
  const text = String(value).normalize('NFKD').replace(/[\u0591-\u05AF]/gu,'').replace(/[־\-\s]/gu,'');
  if (!/^(?:[א-ת][\u05B0-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]*)+$/u.test(text)) return null;
  return Array.from(text.matchAll(/([א-ת])([\u05B0-\u05BD\u05BF\u05C1-\u05C2\u05C4-\u05C5\u05C7]*)/gu), m=>({
    base:finals[m[1]] || m[1], marks:[...m[2]]
  }));
}
export function matchesReadingMarks(word,query) {
  const candidate=hebrewClusters(word), required=hebrewClusters(query);
  if(!candidate || !required || required.length>candidate.length) return false;
  for(let start=0;start<=candidate.length-required.length;start++){
    if(required.every((cluster,i)=>{
      const actual=candidate[start+i];
      return actual.base===cluster.base && cluster.marks.every(mark=>actual.marks.includes(mark));
    })) return true;
  }
  return false;
}
export function searchFamilies(query,pattern='',{respectMarks=false}={}){
  const needle=normalize(query);
  if(!needle && String(query).trim()) return [];
  const marked=respectMarks && hasReadingMarks(query);
  return families.filter(f=>(!pattern||f.words.some(w=>w[3].startsWith('Verb · '+pattern)))&&(
    marked ? f.words.some(w=>matchesReadingMarks(w[0],query))
    : [f.root,f.theme,...f.words.flatMap(w=>w.slice(0,4)),...f.words.flatMap(w=>w[5]?[w[5]]:[])].some(v=>normalize(v).includes(needle))
  ));
}
function element(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
function hebrew(text,tag='bdi',cls){const node=element(tag,text,cls);node.lang='he';node.dir='rtl';return node;}
function rootLabel(root){return Array.from(root).join('־');}
function button(label,onClick){const b=element('button');b.type='button';b.append(label);b.addEventListener('click',onClick);return b;}
function init(){const choices=byId('root-choices');const panel=byId('root-family');const input=byId('root-query');const respectMarks=byId('root-respect-marks');const requestedRoot=new URLSearchParams(location.search).get('root');let selected=families.find(f=>f.root===requestedRoot)||families[0];if(requestedRoot)input.value=requestedRoot;
function show(family){selected=family;panel.hidden=false;byId('root-theme').textContent=family.theme;byId('root-display').textContent=rootLabel(family.root);byId('root-description').textContent='Compare '+family.words.length+' words from this root family. Notice where the root consonants appear and which other letters or vowel patterns change.';const words=byId('root-words');words.replaceChildren();const marked=respectMarks.checked && hasReadingMarks(input.value);family.words.forEach(([word,say,meaning,type,sourceURL,sourceLabel])=>{const card=element('article',undefined,'resource-card root-word-card');card.append(hebrew(word,'h3','root-word'),element('p',say),element('p',meaning),element('p',type,'root-type'));if(marked&&matchesReadingMarks(word,input.value)){card.classList.add('root-mark-match');card.append(element('p','Matches supplied marks','root-match-label'));}if(sourceURL){const source=element('a',sourceLabel||'Text source','root-word-source');source.href=sourceURL;source.target='_blank';source.rel='noopener noreferrer';card.append(source)}words.append(card)});choices.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.root===family.root)));}
function render(){const marked=respectMarks.checked && hasReadingMarks(input.value);const matches=searchFamilies(input.value,byId('pattern-filter').value,{respectMarks:respectMarks.checked});choices.replaceChildren();byId('root-count').textContent=matches.length+' of '+families.length+' root families'+(marked?' · matching marked examples':'');matches.forEach(f=>{const b=button(hebrew(rootLabel(f.root)),()=>show(f));b.dataset.root=f.root;b.setAttribute('aria-label',rootLabel(f.root)+' — '+f.theme);b.append(document.createTextNode(' · '+f.theme));choices.append(b)});if(matches.length)show(matches.includes(selected)?selected:matches[0]);else{panel.hidden=true;byId('root-count').textContent=!normalize(input.value)&&input.value.trim()?'Enter a letter or word, not marks alone.':marked?'No example matches the supplied letters and marks in this curated collection. Try fewer marks or turn off the mark filter.':'No matching family. Try a shorter search or another spelling.';}}
input.addEventListener('input',render);respectMarks.addEventListener('change',render);byId('pattern-filter').addEventListener('change',render);render();
const questions=families.flatMap(f=>f.words.map(w=>({f,w})));let index=0,correct=0,answered=0,solved=false;
function quiz(){const q=questions[index];solved=false;byId('quiz-word').textContent=q.w[0];byId('quiz-meaning').textContent=q.w[1]+' · '+q.w[2];byId('quiz-feedback').textContent='';const host=byId('quiz-answers');host.replaceChildren();const alternatives=families.filter(f=>f!==q.f);const options=[q.f,alternatives[index%alternatives.length],alternatives[(index+4)%alternatives.length]];const shift=index%3;const ordered=options.slice(shift).concat(options.slice(0,shift));ordered.forEach(f=>{const b=button(hebrew(rootLabel(f.root)),()=>{if(solved)return;if(f===q.f){solved=true;correct++;answered++;byId('quiz-feedback').textContent='Correct! '+q.w[0]+' belongs to the '+q.f.theme.toLowerCase()+' family.';host.querySelectorAll('button').forEach(x=>x.disabled=true);score()}else byId('quiz-feedback').textContent='Not quite. Look for the shared consonants and try again.';});b.setAttribute('aria-label',rootLabel(f.root));host.append(b)});}
function score(){byId('quiz-score').textContent=correct+' words solved · '+answered+' answered or skipped';}
byId('quiz-next').addEventListener('click',()=>{if(!solved)answered++;index=(index+1)%questions.length;quiz();score();});quiz();score();}
if(typeof document!=='undefined')init();
