import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const curriculum=JSON.parse(readFileSync(new URL('../docs/curriculum/bet-track.json',import.meta.url)));
const data=JSON.parse(readFileSync(new URL('../public/word-garden-data.json',import.meta.url)));
test('every completed lesson from first five-card checkpoint through final Bet lesson is selectable',()=>{
  assert.deepEqual(data.stages.map(s=>s.throughLesson),Array.from({length:35},(_,i)=>i+2));
  assert.equal(data.stages[0].cards.length,5);
  for(const stage of data.stages){
    const expected=new Map();
    for(const lesson of curriculum.lessons.filter(l=>l.id<=stage.throughLesson)){
      for(const [hebrew,meaning] of lesson.words||[]){
        const key=hebrew.normalize('NFC');
        if(!expected.has(key))expected.set(key,{hebrew,meaning,lessonId:lesson.id});
      }
    }
    assert.deepEqual(stage.cards,[...expected.values()]);
    assert.ok(stage.cards.every(c=>c.lessonId<=stage.throughLesson));
    assert.ok(new Set(stage.cards.map(c=>c.meaning)).size>=3);
  }
});
test('canonical mark ordering does not duplicate son card and earliest source is retained',()=>{
  const cards=data.stages.at(-1).cards;
  assert.equal(cards.length,40);
  assert.deepEqual(cards.filter(c=>c.hebrew.normalize('NFC')==='בֵּן'.normalize('NFC')),[{hebrew:'בֵּן',meaning:'son',lessonId:5}]);
  assert.ok(cards.some(c=>c.lessonId===34&&c.hebrew.includes('.')));
});
