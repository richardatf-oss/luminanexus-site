import test from 'node:test';
import assert from 'node:assert/strict';
import { letters, vowels, finals, makeSample, canUseVowel } from '../public/letter-lab-model.js';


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
