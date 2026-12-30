import { letters, finals, vowels, letterVariants, canUseVowel, vowelAvailability, makeSample } from './letter-lab-model.js';
import { getSpeech } from './speech.js';
import { GAME_VOWEL_NAMES, CHILD_CUES, childPatternName } from './hebrew-challenge-model.js';

const byId=id=>document.getElementById(id);
const speech=getSpeech();
const labSpeechOwner=Symbol('letter-lab');
function stopLabSpeech(message){if(speech.owns(labSpeechOwner))speech.stop(message);}
function speakLab(segments,options={}){
  speech.mountPlayer(byId('lab-audio'));
  return speech.speak(segments,{...options,owner:labSpeechOwner});
}
const requested=new URLSearchParams(location.search);
const initial=requested.get('letter')?.trim().toLowerCase();
const initialLetter=letters.find(([glyph,name])=>glyph===initial || name.toLowerCase()===initial)?.[0]
  ?? finals.find(item=>item.letter===initial)?.letter ?? 'א';
let selectedLetter=initialLetter,selectedVowel='qamatz',selectedVariant='primary',combinationMessage='';
if(canUseVowel(selectedLetter,requested.get('vowel')))selectedVowel=requested.get('vowel');
if(letterVariants(selectedLetter).some(([id])=>id===requested.get('variant')))selectedVariant=requested.get('variant');
function rememberPattern(){
  const url=new URL(location.href);
  url.searchParams.set('letter',selectedLetter);
  if(finals.some(item=>item.letter===selectedLetter))url.searchParams.delete('vowel');
  else url.searchParams.set('vowel',selectedVowel);
  url.searchParams.delete('variant');
  if(selectedVariant!=='primary')url.searchParams.set('variant',selectedVariant);
  if(url.href!==location.href)history.replaceState(history.state,'',url);
}
const letterButtons=new Map(),vowelButtons=new Map();
function button(text,action,hebrew=false){
  const element=document.createElement('button');element.type='button';element.textContent=text;
  if(hebrew){element.lang='he';element.dir='rtl';}
  element.addEventListener('click',()=>action(element));return element;
}
function vowelButtonName(id){ const item=vowels.find(v=>v.id===id);return GAME_VOWEL_NAMES[id]+(byId('lab-formal-names').checked?' · '+item.name:''); }
function render(){
  const sample=makeSample(selectedLetter,selectedVowel,selectedVariant);
  byId('shape').textContent=selectedLetter;
  byId('letter-description').textContent=sample.letterName;
  byId('vowel-heading').textContent=sample.final?'2. See the final form in a word':'2. Explore vowels with '+sample.letterName;
  byId('vowel-shape').textContent=sample.display;
  byId('vowel-description').textContent=(sample.final?'Example: ':vowelButtonName(sample.vowel.id)+' · '+CHILD_CUES[sample.vowel.id]+' · ')+sample.say+'. '+(byId('lab-formal-names').checked?sample.note:childPatternName(sample.note));
  byId('regular-letter').hidden=!sample.final;
  byId('regular-letter').textContent=sample.final?'Practice regular '+sample.final.name:'';
  for(const [letter,b] of letterButtons)b.setAttribute('aria-pressed',String(letter===selectedLetter));
  byId('combination-status').textContent=(byId('lab-formal-names').checked?combinationMessage:childPatternName(combinationMessage)) || (sample.final
    ? 'Final forms are shown at word endings. Choose the regular letter to practice vowels.'
    : 'A practice sound is not automatically a Hebrew word. You can select a shaded choice to learn why it is unavailable here.');
  for(const [id,b] of vowelButtons){
    const availability=vowelAvailability(selectedLetter,id);
    b.dataset.unavailable=String(!availability.allowed);
    b.textContent=vowelButtonName(id);
    b.setAttribute('aria-label',b.textContent+(availability.allowed?'':' — why unavailable?'));
    b.title=byId('lab-formal-names').checked?availability.message:childPatternName(availability.message);
    b.setAttribute('aria-pressed',String(!sample.final && id===selectedVowel));
  }
  const variantGroup=byId('letter-variants');
  const options=letterVariants(selectedLetter);variantGroup.hidden=!options.length;
  if(variantGroup.dataset.letter!==selectedLetter){
    variantGroup.replaceChildren();variantGroup.dataset.letter=selectedLetter;
    for(const [id,label] of options){
      const b=button(label,()=>{stopLabSpeech('');combinationMessage='';selectedVariant=id;render();});
      b.dataset.variant=id;variantGroup.append(b);
    }
  }
  variantGroup.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.variant===selectedVariant)));
  byId('hear-pattern').textContent=sample.final?'Hear the example word':'Hear it';
  rememberPattern();
  updateSpeech();
}
function updateSpeech(){
  const sample=makeSample(selectedLetter,selectedVowel,selectedVariant);
  byId('hear-pattern').disabled=!sample.canHear || !speech.hasVoice('he');
  byId('read-instructions').disabled=!speech.hasVoice('en');
  byId('voice-availability').textContent=speech.supported?'AI-generated voice. Press Hear it to listen to your selected pattern.':'Audio playback is unavailable in this browser.';
}
function chooseLetter(letter){
  stopLabSpeech('');combinationMessage='';selectedLetter=letter;selectedVariant='primary';
  if(!finals.some(item=>item.letter===letter) && !canUseVowel(letter,selectedVowel)){
    combinationMessage=vowelAvailability(letter,selectedVowel).message+' The pattern has changed to the ahh vowel (the stick).';
    selectedVowel='patach';
  }
  render();
}
for(const [letter,name] of letters){
  const b=button(letter,()=>chooseLetter(letter),true);b.setAttribute('aria-label',name);letterButtons.set(letter,b);byId('letters').append(b);
}
for(const item of finals){
  const b=button(item.letter,()=>chooseLetter(item.letter),true);b.setAttribute('aria-label','Final '+item.name);letterButtons.set(item.letter,b);byId('finals').append(b);
}
for(const item of vowels){
  const b=button(vowelButtonName(item.id),()=>{
    stopLabSpeech('');
    const availability=vowelAvailability(selectedLetter,item.id);
    combinationMessage=availability.allowed?'':availability.message+' The current example has been kept.';
    if(availability.allowed)selectedVowel=item.id;
    render();
  });
  b.dataset.vowelId=item.id;b.setAttribute('aria-describedby','combination-status');b.setAttribute('aria-pressed','false');vowelButtons.set(item.id,b);byId('vowels').append(b);
}
byId('lab-formal-names').addEventListener('change',render);
byId('regular-letter').addEventListener('click',()=>{
  chooseLetter(finals.find(item=>item.letter===selectedLetter).normal);
  letterButtons.get(selectedLetter).focus();
});
byId('hear-pattern').addEventListener('click',()=>{
  const sample=makeSample(selectedLetter,selectedVowel,selectedVariant);
  if(sample.canHear)speakLab([{kind:'pattern',letter:selectedLetter,vowel:selectedVowel,variant:selectedVariant}],{rate:Number(byId('playback-speed').value)});
});
byId('play-ready-audio').addEventListener('click',()=>{if(speech.owns(labSpeechOwner))speech.resume();});
byId('read-instructions').addEventListener('click',()=>speakLab([{lang:'en',text:'Choose a Hebrew letter first. Then select a vowel below it. The large pattern combines your chosen letter and vowel. Read from right to left. Use Hear it for an AI voice model, and follow your teacher for pronunciation. Final forms are shown in example words.'}]));
byId('stop-speech').addEventListener('click',()=>stopLabSpeech());
let previouslyOwnedSpeech=false;
speech.subscribe(state=>{
  const labSpeaking=state.speaking && state.owner===labSpeechOwner;
  const ownTerminal=previouslyOwnedSpeech && !state.speaking;
  previouslyOwnedSpeech=labSpeaking;
  byId('speech-status').textContent=labSpeaking||ownTerminal?state.status:state.speaking?'Another audio tool is playing.':'';
  byId('stop-speech').disabled=!labSpeaking;
  byId('play-ready-audio').hidden=!labSpeaking||!state.status.startsWith('Audio is ready.');
  updateSpeech();
});
function shuffled(items){
  const result=[...items];
  for(let i=result.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [result[i],result[j]]=[result[j],result[i]];
  }
  return result;
}
let remaining=[],previous=null,lastSlot=-1;
function quiz(){
  if(!remaining.length){
    remaining=shuffled(finals);
    if(remaining.at(-1)===previous)remaining.reverse();
  }
  const item=remaining.pop();
  previous=item;
  const choices=shuffled(finals);
  if(choices.indexOf(item)===lastSlot){
    const other=(lastSlot+1+Math.floor(Math.random()*(choices.length-1)))%choices.length;
    [choices[lastSlot],choices[other]]=[choices[other],choices[lastSlot]];
  }
  lastSlot=choices.indexOf(item);
  byId('quiz-question').textContent=`Which is the final form of ${item.name} (${item.normal})?`;
  byId('answers').replaceChildren();
  byId('feedback').textContent='';
  for(const choice of choices){
    const b=button(choice.letter,()=>{
      byId('feedback').textContent=choice===item
        ? `Correct! Final ${item.name} ends the word ${item.word} (${item.meaning}).`
        : `That is final ${choice.name}. Try the ending form of ${item.name}.`;
    },true);
    byId('answers').append(b);
  }
}
byId('next').addEventListener('click',()=>{
  quiz();
  byId('quiz-question').focus();
});
render();
quiz();
