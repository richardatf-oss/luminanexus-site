import {kleinLookupHref} from './klein-reference.js';
import { families } from './root-explorer-data.js';
import {buildRootQuizDeck,buildRootQuizRounds,startRootQuiz,answerRootQuiz,advanceRootQuiz,summarizeRootQuiz} from './root-quiz-model.js';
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
function show(family){selected=family;panel.hidden=false;byId('root-theme').textContent=family.theme;byId('root-display').textContent=rootLabel(family.root);byId('root-description').textContent='Compare '+family.words.length+' words from this root family. Notice where the root consonants appear and which other letters or vowel patterns change.';const words=byId('root-words');words.replaceChildren();const marked=respectMarks.checked && hasReadingMarks(input.value);family.words.forEach(([word,say,meaning,type,sourceURL,sourceLabel])=>{const card=element('article',undefined,'resource-card root-word-card');card.append(hebrew(word,'h3','root-word'),element('p',say),element('p',meaning),element('p',type,'root-type'));if(marked&&matchesReadingMarks(word,input.value)){card.classList.add('root-mark-match');card.append(element('p','Matches supplied marks','root-match-label'));}if(sourceURL){const source=element('a',sourceLabel||'Text source','root-word-source');source.href=sourceURL;source.target='_blank';source.rel='noopener noreferrer';card.append(source)}const href=kleinLookupHref(word);if(href){const lookup=element('a','Look up in Klein','root-klein-link');lookup.href=href;lookup.setAttribute('aria-label','Look up '+word+' in Klein Dictionary');card.append(lookup)}words.append(card)});choices.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.root===family.root)));}
function render(){const marked=respectMarks.checked && hasReadingMarks(input.value);const matches=searchFamilies(input.value,byId('pattern-filter').value,{respectMarks:respectMarks.checked});choices.replaceChildren();byId('root-count').textContent=matches.length+' of '+families.length+' root families'+(marked?' · matching marked examples':'');matches.forEach(f=>{const b=button(hebrew(rootLabel(f.root)),()=>show(f));b.dataset.root=f.root;b.setAttribute('aria-label',rootLabel(f.root)+' — '+f.theme);b.append(document.createTextNode(' · '+f.theme));choices.append(b)});if(matches.length)show(matches.includes(selected)?selected:matches[0]);else{panel.hidden=true;byId('root-count').textContent=!normalize(input.value)&&input.value.trim()?'Enter a letter or word, not marks alone.':marked?'No example matches the supplied letters and marks in this curated collection. Try fewer marks or turn off the mark filter.':'No matching family. Try a shorter search or another spelling.';}}
input.addEventListener('input',render);respectMarks.addEventListener('change',render);byId('pattern-filter').addEventListener('change',render);render();
const rounds=buildRootQuizRounds(buildRootQuizDeck(families));
let round=0,review=false,state=startRootQuiz(rounds[round]);
const quizWord=byId('quiz-word'),quizMeaning=byId('quiz-meaning');
const feedback=byId('quiz-feedback'),next=byId('quiz-next'),retry=byId('quiz-review'),another=byId('quiz-next-round');
const answers=byId('quiz-answers'),progress=byId('quiz-progress'),status=byId('quiz-score');
function score(){
  const result=summarizeRootQuiz(state);
  status.textContent=result.solved+' of '+result.size+' solved · '+result.completed+' completed · '+result.skipped+' skipped';
  return result;
}
function stepLabel(){
  const solved=state.results[state.index].solved;
  next.textContent=state.index===state.cards.length-1
    ?solved?'Finish round':'Skip and finish round'
    :solved?'Next word':'Skip word';
}
function quiz({focus=false}={}){
  const result=score();
  answers.replaceChildren();feedback.textContent='';
  const roundLabel=(review?'Review missed words · ':'')+'Round '+(round+1)+' of '+rounds.length;
  if(state.complete){
    progress.textContent=roundLabel+' · Complete';
    quizWord.hidden=true;quizMeaning.hidden=true;answers.hidden=true;next.hidden=true;
    retry.hidden=result.missed.length===0;
    retry.textContent='Review '+result.missed.length+' missed or skipped '+(result.missed.length===1?'word':'words');
    another.hidden=false;
    another.textContent=round===rounds.length-1?'Start again from round 1':'Next study round';
    feedback.textContent='Round complete. '+(result.missed.length
      ?'You can review the words that gave you trouble.'
      :'You solved every word without needing another attempt.');
    if(focus)(retry.hidden?another:retry).focus();
    return;
  }
  progress.textContent=roundLabel+' · Word '+(state.index+1)+' of '+state.cards.length;
  const q=state.cards[state.index];
  quizWord.hidden=false;quizMeaning.hidden=false;answers.hidden=false;next.hidden=false;
  retry.hidden=true;another.hidden=true;
  quizWord.textContent=q.word[0];
  quizMeaning.textContent=q.word[1]+' · '+q.word[2];
  stepLabel();
  for(const family of q.choices){
    const b=button(hebrew(rootLabel(family.root)),()=>{
      const previous=state;
      state=answerRootQuiz(state,family.root);
      if(state===previous)return;
      if(state.results[state.index].solved){
        feedback.replaceChildren(document.createTextNode('Correct! '),hebrew(q.word[0]),
          document.createTextNode(' belongs to the '+q.family.theme.toLowerCase()+' family.'));
        answers.querySelectorAll('button').forEach(x=>x.disabled=true);
        stepLabel();score();next.focus();
      } else feedback.textContent='Not quite. Look for the shared consonants and try again, or skip this word.';
    });
    b.setAttribute('aria-label',rootLabel(family.root));b.lang='he';b.dir='rtl';b.dataset.root=family.root;answers.append(b);
  }
  if(focus)quizWord.focus();
}
next.addEventListener('click',()=>{state=advanceRootQuiz(state);quiz({focus:true});});
retry.addEventListener('click',()=>{
  if(!state.complete)return;
  const missed=summarizeRootQuiz(state).missed;
  if(!missed.length)return;
  review=true;state=startRootQuiz(missed);quiz({focus:true});
});
another.addEventListener('click',()=>{
  if(!state.complete)return;
  round=(round+1)%rounds.length;review=false;state=startRootQuiz(rounds[round]);quiz({focus:true});
});
quiz();}
if(typeof document!=='undefined')init();
