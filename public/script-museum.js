import {letters,scripts,words,consonants,spellInScript,regularLetter,trails,ivritCodeWordUrl} from './script-museum-model.js';
import {getSpeech} from './speech.js';

const get=id=>document.getElementById(id),picker=get('picker'),speech=getSpeech();
let word=words[0];
let sacredFontReady=false,selectedIndex=0;
// The page reader, letter desk and word desk share one audio player but
// are independent contexts. Only an explicit Hear request replaces another.
const speechOwners={letter:Symbol('museum-letter'),word:Symbol('museum-word')};
function stopContext(context,message=''){
  if(speech.owns(speechOwners[context]))speech.stop(message);
  else if(!message)get(context+'-voice-status').textContent='';
}
function speakContext(context,text){
  speech.mountPlayer(document.body);
  speech.speak([{text,lang:'he'}],{owner:speechOwners[context]});
}
const spokenLetterNames={
  'א':'אָלֶף','ב':'בֵּית','ג':'גִּימֶל','ד':'דָּלֶת','ה':'הֵא','ו':'וָו',
  'ז':'זַיִן','ח':'חֵית','ט':'טֵית','י':'יוֹד','כ':'כָּף','ל':'לָמֶד',
  'מ':'מֵם','נ':'נוּן','ס':'סָמֶךְ','ע':'עַיִן','פ':'פֵּא','צ':'צָדִי',
  'ק':'קוֹף','ר':'רֵישׁ','ש':'שִׁין','ת':'תָּו'
};
function show(index){
  selectedIndex=index;
  const entry=letters[index];
  for(const script of scripts){
    const specimen=get(script.id),code=get(script.id+'-code');
    if(script.id==='sacred'&&!sacredFontReady){specimen.textContent='';code.textContent='';continue;}
    const glyph=spellInScript(entry.letter,script.id);
    specimen.textContent=glyph;
    code.textContent='U+'+glyph.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  }
  get('letter-name').textContent=entry.name;
  Array.from(picker.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
}
letters.forEach((entry,index)=>{
  const button=document.createElement('button');button.type='button';button.lang='en';
  const glyph=document.createElement('span');glyph.lang='he';glyph.dir='rtl';glyph.textContent=entry.letter;button.append(glyph);
  button.setAttribute('aria-label',entry.name);
  button.addEventListener('click',()=>{stopContext('letter');show(index);});picker.append(button);
});
show(0);
for(const entry of words){
  const option=document.createElement('option');option.value=entry.id;option.textContent=`${entry.say} · ${entry.meaning}`;
  get('museum-word').append(option);
}
function renderWord(){
  for(const script of scripts){
    if(script.id==='sacred'&&!sacredFontReady)continue;
    get('word-'+script.id).textContent=spellInScript(word.pointed,script.id,{showVowels:get('show-vowels').checked});
  }
  get('word-summary').textContent=`${word.say} · ${word.meaning}. ${consonants(word.pointed).length} consonant letters, read from right to left.`;
  get('word-notice').textContent=word.notice;
  const source=spellInScript(word.pointed,'modern',{showVowels:get('show-vowels').checked});
  get('ivritcode-word-link').href=ivritCodeWordUrl(source);
  get('word-letters').replaceChildren();
  for(const char of consonants(word.pointed)){
    // Preserve the exact written final form in Hebrew type styles. The
    // model alone maps it to its ordinary position for historical scripts.
    const index=letters.findIndex(entry=>entry.letter===char);
    const button=document.createElement('button');button.type='button';button.lang='en';
    const glyph=document.createElement('span');glyph.lang='he';glyph.dir='rtl';glyph.textContent=char;button.append(glyph);
    button.setAttribute('aria-label',`Inspect ${letters[index].name}`);
    button.addEventListener('click',()=>{
      stopContext('letter');
      show(index);get('compare').scrollIntoView({block:'start'});picker.children[index].focus({preventScroll:true});
    });
    get('word-letters').append(button);
  }
}
get('museum-word').addEventListener('change',()=>{stopContext('word');word=words.find(entry=>entry.id===get('museum-word').value);renderWord();});
get('show-vowels').addEventListener('change',renderWord);
get('hear-word').addEventListener('click',()=>{speakContext('word',word.pointed);});
get('hear-letter').addEventListener('click',()=>{
  const selected=letters[selectedIndex],base=regularLetter(selected.letter);
  speakContext('letter',spokenLetterNames[base]);
});
get('stop-word').addEventListener('click',()=>stopContext('word','Stopped.'));
get('stop-letter').addEventListener('click',()=>stopContext('letter','Stopped.'));
let previousContext=null;
speech.subscribe(state=>{
  const context=state.speaking
    ? Object.keys(speechOwners).find(key=>state.owner===speechOwners[key])||null : null;
  for(const key of Object.keys(speechOwners)){
    get('hear-'+key).disabled=!state.supported;
    get('stop-'+key).disabled=context!==key;
    // Only the owning panel announces preparing, playback and the terminal
    // result. An unrelated page reader does not activate Museum controls.
    const status=context===key || (!state.speaking && previousContext===key)
      ? state.status : '';
    get(key+'-voice-status').textContent=status;
  }
  previousContext=context;
});
renderWord();

const sacredCard=get('sacred').closest('article'),quickSacredCard=get('quick-sacred-card'),taginPractice=get('tagin-practice');
// Font completion is independent of the learner's controls. Reconcile only
// the newly available specimens with the current selections. Rebuilding the
// Word Desk here previously removed the focused letter during a slow download.
function renderLoadedSacredSpecimens(){
  const glyph=spellInScript(letters[selectedIndex].letter,'sacred');
  get('sacred').textContent=glyph;
  get('sacred-code').textContent='U+'+glyph.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');
  get('word-sacred').textContent=spellInScript(word.pointed,'sacred',{showVowels:get('show-vowels').checked});
}
const sacredFontLoad=document.fonts?.load
  ?document.fonts.load('4rem "Shlomo Stam"','אבגדהוזחטיכלמנסעפצקרשתךםןףץ')
  :Promise.reject(new Error('Font Loading API unavailable'));
sacredFontLoad.then(loaded=>{
  sacredFontReady=loaded.some(face=>face.family.replaceAll('"','')==='Shlomo Stam'&&face.status==='loaded');
  if(sacredFontReady){
    renderLoadedSacredSpecimens();
    sacredCard.hidden=false;
    quickSacredCard.hidden=false;
    taginPractice.hidden=false;
    get('word-sacred-card').hidden=false;
    get('font-note').textContent='Shlomo Stam loaded. Choose any letter to compare the modern, Ktav Ashurit, and historical digital forms.';
    get('tagin-font-note').textContent='The comparison panel uses the Shlomo Stam Ktav Ashurit font. The crowned forms above are shown in the supplied proof image.';
  }else{
    sacredCard.hidden=true;
    quickSacredCard.hidden=true;
    taginPractice.hidden=true;
    get('word-sacred-card').hidden=true;
    get('font-note').textContent='The Shlomo Stam font could not be loaded, so its specimens are withheld. Modern and historical columns remain available.';
    get('tagin-font-note').textContent='The Shlomo Stam font could not be loaded, so Ktav Ashurit type specimens in the comparison panel are withheld. The supplied crowned-letter proof remains visible above.';
  }
}).catch(()=>{
  sacredFontReady=false;
  sacredCard.hidden=true;
  quickSacredCard.hidden=true;
  taginPractice.hidden=true;
  get('word-sacred-card').hidden=true;
  get('font-note').textContent='The Shlomo Stam font could not be loaded, so its specimens are withheld. Modern and historical columns remain available.';
  get('tagin-font-note').textContent='The Shlomo Stam font could not be loaded, so Ktav Ashurit type specimens in the comparison panel are withheld. The supplied crowned-letter proof remains visible above.';
});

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
