import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const script=readFileSync(new URL('../public/hebrew-keyboard.js',import.meta.url),'utf8');
const edit=runInNewContext(script+'\neditHebrewKeyboardText');
const legacy=runInNewContext(script+'\neditHebrewKeyboardText',{Intl:{}});
function result(fn,text,start,end,key){
  const {next,caret,error}=fn(text,start,end,key);
  return error?{error}:{next,caret};
}
test('backspace within a Hebrew grapheme deletes base and all marks',()=>{
  for(const fn of [edit,legacy]) {
    for(const pos of [1,2,3]) assert.deepEqual(result(fn,'שָׁב',pos,pos,'BACKSPACE'),{next:'ב',caret:0});
    assert.deepEqual(result(fn,'שָׁב',1,2,'BACKSPACE'),{next:'ב',caret:0});
    assert.deepEqual(result(fn,'שָׁב',3,3,'BACKSPACE'),{next:'ב',caret:0});
    assert.deepEqual(result(fn,'אַשָׁב',2,2,'BACKSPACE'),{next:'שָׁב',caret:0});
  }
});
test('typing at an interior caret or replacing a partial selection cannot transfer marks',()=>{
  for(const fn of [edit,legacy]) {
    assert.deepEqual(result(fn,'שָׁב',1,1,'ב'),{next:'שָׁבב',caret:4});
    assert.deepEqual(result(fn,'שָׁב',1,2,'ג'),{next:'גב',caret:1});
    assert.deepEqual(result(fn,'שָׁבַ',2,4,'ג'),{next:'ג',caret:1});
    assert.deepEqual(result(fn,'שָׁב',0,0,'ב'),{next:'בשָׁב',caret:1});
  }
});
test('explicit mark editing retains research marks and replaces only its category',()=>{
  assert.deepEqual(result(edit,'x שׁ֑ y',3,3,'ׂ'),{next:'x שׂ֑ y',caret:5});
  assert.deepEqual(result(edit,'שָׁב',3,3,'REMOVE_MARK'),{next:'שָב',caret:2});
  assert.deepEqual(result(edit,'שָׁב',3,3,'ָ'),{next:'שָׁב',caret:3});
  assert.match(result(edit,'ב',1,1,'ׂ').error,/belong/);
  assert.match(result(edit,'ש ',2,2,'ַ').error,/cursor/);
  assert.match(edit('ש',1,1,'ָ',1).error,/full/);
  assert.match(edit('שָׁ',1,1,'ב',3).error,/full/);
});
test('ordinary mixed-language and Unicode editing keeps unrelated clusters intact',()=>{
  assert.deepEqual(result(edit,'א😀ב',2,2,'BACKSPACE'),{next:'אב',caret:1});
  assert.deepEqual(result(edit,'א😀ב',2,2,'ג'),{next:'א😀גב',caret:4});
  assert.deepEqual(result(legacy,'א😀ב',2,2,'BACKSPACE'),{next:'אב',caret:1});
  assert.deepEqual(result(edit,'English שָׁב',0,7,'x'),{next:'x שָׁב',caret:1});
  assert.deepEqual(result(edit,'ש',0,0,'BACKSPACE'),{next:'ש',caret:0});
});
