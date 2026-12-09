import {letters,scripts,words,consonants,spellInScript,regularLetter,trails} from './script-museum-model.js';
import {getSpeech} from './speech.js';

const get=id=>document.getElementById(id),picker=get('picker'),speech=getSpeech();
let word=words[0];
function show(index){
  const entry=letters[index];
  for(const script of scripts){
    const glyph=spellInScript(entry.letter,script.id);
    get(script.id).textContent=glyph;
    get(script.id+'-code').textContent='U+'+glyph.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  }
  get('letter-name').textContent=entry.name;
  Array.from(picker.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
}
letters.forEach((entry,index)=>{
  const button=document.createElement('button');button.type='button';button.lang='he';button.dir='rtl';
  button.textContent=entry.letter;button.setAttribute('aria-label',entry.name);
  button.addEventListener('click',()=>show(index));picker.append(button);
});
show(0);
for(const entry of words){
  const option=document.createElement('option');option.value=entry.id;option.textContent=`${entry.say} · ${entry.meaning}`;
  get('museum-word').append(option);
}
function renderWord(){
  for(const script of scripts)get('word-'+script.id).textContent=spellInScript(word.pointed,script.id,{showVowels:get('show-vowels').checked});
  get('word-summary').textContent=`${word.say} · ${word.meaning}. ${consonants(word.pointed).length} consonant letters, read from right to left.`;
  get('word-notice').textContent=word.notice;
  get('word-letters').replaceChildren();
  for(const char of consonants(word.pointed)){
    const regular=regularLetter(char),index=letters.findIndex(entry=>entry.letter===regular);
    const button=document.createElement('button');button.type='button';button.textContent=char;button.lang='he';button.dir='rtl';
    button.setAttribute('aria-label',`Inspect ${letters[index].name}${regular!==char?' (final form in this word)':''}`);
    button.addEventListener('click',()=>{
      show(index);get('compare').scrollIntoView({block:'start'});picker.children[index].focus({preventScroll:true});
    });
    get('word-letters').append(button);
  }
}
get('museum-word').addEventListener('change',()=>{speech.stop('');word=words.find(entry=>entry.id===get('museum-word').value);renderWord();});
get('show-vowels').addEventListener('change',renderWord);
get('hear-word').addEventListener('click',()=>speech.speak([{text:word.pointed,lang:'he'}]));
get('stop-word').addEventListener('click',()=>speech.stop());
speech.subscribe(state=>{get('hear-word').disabled=!state.supported;get('stop-word').disabled=!state.speaking;get('word-voice-status').textContent=state.status;});
renderWord();

const artifactCards=[...document.querySelectorAll('[data-artifact]')];
document.querySelectorAll('[data-material-filter]').forEach(button=>button.addEventListener('click',()=>{
  const filter=button.dataset.materialFilter;
  artifactCards.forEach(card=>{card.hidden=filter!=='all' && card.dataset.material!==filter;});
  document.querySelectorAll('[data-material-filter]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  get('artifact-count').textContent=`${artifactCards.filter(card=>!card.hidden).length} of ${artifactCards.length} artifact cases shown.`;
}));
function showTrail(trail){
  get('trail-heading').textContent=trail.title;get('trail-intro').textContent=trail.intro;get('trail-steps').replaceChildren();
  for(const step of trail.steps){const li=document.createElement('li'),link=document.createElement('a');link.href=step.href;link.textContent=step.text;li.append(link);get('trail-steps').append(li);}
  get('trail-buttons').querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.trail===trail.id)));
}
for(const trail of trails){const button=document.createElement('button');button.type='button';button.textContent=trail.title;button.dataset.trail=trail.id;button.addEventListener('click',()=>showTrail(trail));get('trail-buttons').append(button);}
showTrail(trails[0]);

const quiz=get('curator-quiz');
quiz.addEventListener('submit',event=>{
  event.preventDefault();const answer=new FormData(quiz).get('curator-answer');
  get('curator-feedback').textContent=!answer?'Choose an answer first, then check it.':answer==='careful'
    ? 'That is the careful answer. A script can suggest a writing tradition, but interpretation needs more evidence.'
    : 'Script alone does not establish language, author, date, or the full meaning of a text. Try again.';
});
