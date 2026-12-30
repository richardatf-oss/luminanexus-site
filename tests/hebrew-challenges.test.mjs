import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, patterns, MODES, CHILD_CUES, describePattern, childPatternName, resultFor } from '../public/hebrew-challenge-model.js';
import { gardenChoices,gardenDeck,gardenDirection,GARDEN_MODES } from '../public/word-garden-model.js';
import {readFileSync} from 'node:fs';
function seeded(n){let state=n;return ()=>{state=(state*1664525+1013904223)>>>0;return state/2**32;};}
test('recognition opens with actual Aleph Qamatz and plausible distinct distractors, never a named option clue',()=>{
 for(let n=1;n<30;n++){
  const q=makeRound('identify',seeded(n),true)[0];
  assert.equal(q.prompt,'Find Aleph with Qamatz.');
  assert.equal(q.options.find(o=>o.id===q.answer).glyph,'אָ');
  assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(o=>o.glyph)).size,4);
  assert.ok(q.options.some(o=>o.letter==='א'&&o.vowel!=='qamatz'));
  assert.ok(q.options.some(o=>o.letter!=='א'&&o.vowel==='qamatz'));
  for(const o of q.options)assert.doesNotMatch(describePattern(o.glyph),/Aleph|Qamatz|Patach|Hiriq|Segol|Tsere/i);
 }
 const q=makeRound('identify',seeded(1))[0];
 assert.match(q.prompt,/AH.*doctor.*stick with a handle below/);
 assert.doesNotMatch(q.prompt,/Qamatz/);
});
test('four levels scale, options never duplicate, each question has one exact answer',()=>{
 assert.equal(patterns.length,147);
 for(let i=1;i<40;i++)for(const mode of Object.keys(MODES))for(const formal of [false,true]){
   const round=makeRound(mode,seeded(i),formal);
   assert.equal(round.length,MODES[mode].rounds);
   for(const q of round){assert.equal(q.options.filter(o=>o.id===q.answer).length,1);
    assert.equal(new Set(q.options.map(o=>o.glyph??o.id)).size,q.options.length);
    assert.ok(q.options.length>=4&&q.options.length<=6);
    assert.ok(q.explanation&&q.hint);
   }
 }
 const advanced=makeRound('expert',seeded(3));
 assert.deepEqual(new Set(advanced.map(q=>q.kind)),new Set(['recognition','mark','transfer','variant','carrier','final','extra-mark']));
 assert.equal(advanced.filter(q=>q.kind==='extra-mark').length,4);
});
test('teacher mnemonics distinct and formal terms opt-in, Vav carriers written correctly',()=>{
 assert.match(CHILD_CUES.hiriq,/EEE.*pea under/);
 assert.match(CHILD_CUES.patach,/AH.*doctor.*tongue-depressor stick/);
 assert.match(CHILD_CUES.qamatz,/AH.*handle/);
 assert.match(CHILD_CUES.tsere,/AY as in brake/);
 assert.match(CHILD_CUES.segol,/EH.*three eggs/);
 assert.match(CHILD_CUES.holam,/OH.*OVER/);
 assert.match(CHILD_CUES.shuruk,/OOO.*belly/);
 assert.match(CHILD_CUES.qubutz,/OOO.*staircase/);
 const carrier=makeRound('identify',seeded(7)).filter(q=>q.kind==='carrier');
 assert.equal(carrier[0].options.find(o=>o.id===carrier[0].answer).glyph,'וּ');
 assert.equal(carrier[1].options.find(o=>o.id===carrier[1].answer).glyph,'וֹ');
 assert.match(childPatternName('Shin with Qamatz'),/AH.*handle/);
 assert.doesNotMatch(childPatternName('Vav with Cholam'),/Cholam/);
});
test('guided learning does not score and hinted or wrong responses do not earn unaided points',()=>{
 for(const [selected,hintUsed,scored,point] of [['a',false,true,true],['a',true,true,false],['b',false,true,false],['a',false,false,false]])assert.equal(resultFor({answer:'a',selected,hintUsed,scored}).point,point);
});
test('Word Garden all 35 curriculum stages remain bounded, unique, and usable in both directions',()=>{
 const {stages}=JSON.parse(readFileSync('public/word-garden-data.json','utf8'));
 for(const stage of stages) for(const mode of Object.keys(GARDEN_MODES)){
   const deck=gardenDeck(stage.cards,GARDEN_MODES[mode].length,seeded(8));assert.ok(deck.length>=5&&deck.length<=GARDEN_MODES[mode].length);
   for(const [index,card] of deck.entries()){const direction=gardenDirection(mode,index),choices=gardenChoices(stage.cards,card,direction,GARDEN_MODES[mode].choices,seeded(9));assert.equal(choices.filter(c=>c.correct).length,1);assert.equal(new Set(choices.map(c=>c.label.normalize('NFC'))).size,choices.length);assert.ok(choices.every(c=>stage.cards.some(item=>(direction==='reverse'?item.hebrew:item.meaning)===c.label)));assert.ok(card.lessonId<=stage.throughLesson);}
 }
 assert.equal(gardenDirection('mixed',0),'read');assert.equal(gardenDirection('mixed',1),'reverse');
});
