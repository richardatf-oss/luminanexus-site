import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {letters,scripts,words,consonants,spellInScript,regularLetter,trails} from '../public/script-museum-model.js';

test('all 22 alphabet positions map to the correct historical Unicode characters without reversal',()=>{
  assert.equal(letters.length,22);assert.equal(scripts.length,4);
  for(const script of scripts.filter(item=>item.start)){
    const mapped=spellInScript(letters.map(item=>item.letter).join(''),script.id);
    assert.equal(Array.from(mapped).length,22);
    assert.deepEqual(Array.from(mapped,char=>char.codePointAt(0)),Array.from({length:22},(_,i)=>script.start+i));
  }
  assert.equal(spellInScript('אב','ancient'),'𐤀𐤁');
});
test('vowel marks stay in modern Hebrew only; final forms map to ordinary historical alphabet positions',()=>{
  assert.equal(consonants('שָׁלוֹם'),'שלום');
  assert.equal(spellInScript('מֶלֶךְ','modern',{showVowels:true}),'מֶלֶךְ');
  assert.equal(spellInScript('מֶלֶךְ','modern'),'מלך');
  assert.equal(spellInScript('מֶלֶךְ','ancient'),'𐤌𐤋𐤊');
  assert.equal(spellInScript('מלכ','ancient'),spellInScript('מלך','ancient'));
  for(const word of words){
    for(const script of scripts.filter(item=>item.start)){
      const spelling=spellInScript(word.pointed,script.id,{showVowels:true});
      assert.doesNotMatch(spelling,/[\u0590-\u05ff]/u);
      assert.equal(Array.from(spelling).length,consonants(word.pointed).length);
    }
  }
  for(const [final,normal] of Object.entries({'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'}))assert.equal(regularLetter(final),normal);
});
test('unknown input is rejected, spaces are preserved, and visit trails target real museum activities',()=>{
  assert.throws(()=>spellInScript('abc','ancient'));assert.throws(()=>spellInScript('','modern'));assert.throws(()=>spellInScript('אב','missing'));
  assert.equal(spellInScript('אב אם','ancient'),'𐤀𐤁 𐤀𐤌');
  assert.equal(new Set(words.map(word=>word.id)).size,words.length);
  const html=readFileSync(new URL('../public/script-museum.html',import.meta.url),'utf8');
  const sections=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>'#'+match[1]));
  for(const trail of trails){assert.equal(trail.steps.length,3);assert.ok(trail.steps.every(step=>sections.has(step.href)));}
});
