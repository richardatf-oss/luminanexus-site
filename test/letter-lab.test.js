import test from 'node:test';
import assert from 'node:assert/strict';
import { letters, vowels, finals, makeSample, canUseVowel } from '../public/letter-lab-model.js';
import { chooseVoice, createSpeechController, splitSpeechText } from '../public/speech.js';

test('vowel practice uses the selected consonant across all ordinary letters',()=>{
  assert.equal(letters.length,22);
  assert.equal(vowels.length,13);
  for(const [letter] of letters){
    for(const vowel of vowels.filter(item=>canUseVowel(letter,item.id))){
      const sample=makeSample(letter,vowel.id);
      assert.equal(sample.display.replace(/[\u0591-\u05c7]/gu,'')[0],letter);
    }
  }
  assert.equal(makeSample('מ','patach').display,'מַ');
  assert.equal(makeSample('מ','hiriq').display,'מִ');
  assert.equal(makeSample('מ','shuruk').display,'מוּ');
  assert.equal(makeSample('ר','vav-holam').display,'רוֹ');
});
test('letter sound variants keep consonant dots separate from vowel marks',()=>{
  assert.equal(makeSample('ב','patach').say,'ba');
  assert.equal(makeSample('ב','patach','alternate').say,'va');
  assert.equal(makeSample('כ','hiriq','alternate').say,'khi');
  assert.equal(makeSample('פ','shuruk','alternate').say,'fu');
  assert.equal(makeSample('ש','holam','alternate').say,'so');
  assert.equal(makeSample('ש','holam').say,'sho');
});
test('Vav vowel carriers do not acquire a false extra v sound',()=>{
  assert.equal(makeSample('ו','shuruk').display,'וּ');
  assert.equal(makeSample('ו','shuruk').say,'u');
  assert.equal(makeSample('ו','vav-holam').display,'וֹ');
  assert.equal(makeSample('ו','vav-holam').say,'o');
});
test('context-dependent marks and final forms have explicit practice boundaries',()=>{
  for(const final of finals){
    assert.equal(canUseVowel(final.letter,'patach'),false);
    assert.equal(makeSample(final.letter,'patach').display,final.word);
  }
  assert.equal(makeSample('מ','sheva').canHear,false);
  assert.equal(canUseVowel('מ','hataf-patach'),false);
  assert.equal(canUseVowel('ע','hataf-patach'),true);
  assert.throws(()=>makeSample('מ','hataf-patach'));
  assert.throws(()=>makeSample('X','patach'));
});

function harness(voices=[]){
  const callbacks={},spoken=[];
  const synthesis={getVoices:()=>voices,cancelled:0,cancel(){this.cancelled++;},speak(u){spoken.push(u);},addEventListener(event,fn){callbacks[event]=fn;}};
  class Utterance{constructor(text){this.text=text;}}
  return {controller:createSpeechController(synthesis,Utterance),spoken,synthesis,
    setVoices(next){voices=next;callbacks.voiceschanged?.();}};
}
const en={name:'English',lang:'en-US',localService:true};
const he={name:'Hebrew',lang:'he-IL',localService:true};
test('Hebrew playback never falls back to an English voice',()=>{
  assert.equal(chooseVoice([en],'he'),null);
  assert.equal(chooseVoice([{lang:'iw_IL'}],'he').lang,'iw_IL');
  const {controller,spoken}=harness([en]);
  let state;controller.subscribe(value=>state=value);
  assert.equal(controller.speak([{text:'מַ',lang:'he'}]),false);
  assert.equal(spoken.length,0);
  assert.match(state.status,/No Hebrew voice/);
});
test('late voice availability refreshes controls, and queued text keeps its language',()=>{
  const h=harness();let state,updates=0;
  h.controller.subscribe(value=>{state=value;updates++;});
  assert.equal(h.controller.hasVoice('he'),false);
  h.setVoices([en,he]);assert.equal(updates,2);
  assert.equal(h.controller.hasVoice('he'),true);
  h.controller.speak(splitSpeechText('Read מַ slowly.'));
  assert.equal(h.spoken[0].voice,en);h.spoken[0].onend();
  assert.equal(h.spoken[1].text,'מַ');assert.equal(h.spoken[1].voice,he);h.spoken[1].onend();
  assert.equal(h.spoken[2].voice,en);h.spoken[2].onend();
  assert.equal(state.speaking,false);assert.equal(state.status,'Finished.');
});
test('changing or stopping a reading cancels it without reviving the old queue',()=>{
  const h=harness([he]);
  h.controller.speak([{text:'מַ',lang:'he'},{text:'מִ',lang:'he'}]);
  const old=h.spoken[0];
  h.controller.speak([{text:'רַ',lang:'he'}]);old.onend();
  assert.equal(h.spoken.length,2);assert.equal(h.spoken[1].text,'רַ');
  h.controller.stop();h.spoken[1].onend();assert.equal(h.spoken.length,2);
});
test('long page readings retain their text in bounded utterances and recover from speech errors',()=>{
  const h=harness([en]);const text=('A short practice sentence. ').repeat(100).trim();
  let state;h.controller.subscribe(value=>state=value);
  h.controller.speak([{text,lang:'en'}]);
  let i=0;while(state.speaking && i<1000){assert.ok(h.spoken[i].text.length<=180);h.spoken[i++].onend();}
  assert.equal(h.spoken.map(item=>item.text).join('').replace(/\s/g,''),text.replace(/\s/g,''));
  h.controller.speak([{text:'Try again.',lang:'en'}]);h.spoken.at(-1).onerror({error:'not-allowed'});
  assert.equal(state.speaking,false);assert.match(state.status,/Press a Listen button/);
});
test('unsupported browsers keep visual learning usable',()=>{
  const controller=createSpeechController(undefined,undefined);let state;
  controller.subscribe(value=>state=value);
  assert.equal(controller.supported,false);assert.equal(controller.speak([{text:'Read',lang:'en'}]),false);
  assert.match(state.status,/does not provide speech/);
});
