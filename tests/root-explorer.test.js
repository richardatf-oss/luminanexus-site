import test from 'node:test';
import assert from 'node:assert/strict';
import {families} from '../public/root-explorer-data.js';
import {normalize,searchFamilies} from '../public/root-explorer.js';
test('root families are unique, well formed and contain complete examples',()=>{assert.equal(families.length,41);assert.equal(new Set(families.map(f=>f.root)).size,families.length);for(const f of families){assert.match(f.root,/^[א-ת]{3}$/u);assert.ok(f.words.length>=3);for(const word of f.words){assert.ok([4,6].includes(word.length));assert.ok(word.slice(0,4).every(x=>typeof x==='string'&&x.length));assert.match(word[0],/[\u05B0-\u05BC]/u);if(word.length===6){assert.match(word[4],/^https:\/\/www\.sefaria\.org\//);assert.ok(word[5]);}}}});
test('search ignores pointing, final forms, spaces and root separators',()=>{assert.equal(normalize('כָּתַב'),'כתב');assert.equal(normalize('שָׁלוֹם'),'שלומ');assert.equal(normalize('מ־ל־ך'),'מלכ');assert.ok(searchFamilies('מֶלֶךְ').some(f=>f.root==='מלכ'));assert.ok(searchFamilies('כתב').some(f=>f.root==='כתב'));});
test('English and transliteration search, empty and unmatched query',()=>{assert.ok(searchFamilies('WRITING').some(f=>f.root==='כתב'));assert.ok(searchFamilies('katav').some(f=>f.root==='כתב'));assert.equal(searchFamilies('').length,families.length);assert.equal(searchFamilies('zzzzzz').length,0);});

test('verb pattern filtering combines with query and returns only matching families',()=>{assert.ok(searchFamilies('qum',"Pa'al").some(f=>f.root==='קום'));assert.ok(searchFamilies("vayitz'ak","Pa'al").some(f=>f.root==='צעק'));assert.ok(searchFamilies('',"Hif'il").length>0);assert.ok(searchFamilies('',"Hif'il").every(f=>f.words.some(w=>w[3].startsWith("Verb · Hif'il"))));assert.ok(searchFamilies('learning',"Pi'el").some(f=>f.root==='למד'));assert.equal(searchFamilies('zzzzzz',"Pa'al").length,0);});

test('optional reading-mark search distinguishes Shin/Sin and vowels without inventing roots',()=>{
  const marked={respectMarks:true};
  assert.deepEqual(searchFamilies('שׂ','',marked).map(f=>f.root),['שמח','נגש']);
  assert.ok(!searchFamilies('שׁ','',marked).some(f=>f.root==='שמח'||f.root==='נגש'));
  assert.deepEqual(searchFamilies('שָׂ','',marked).map(f=>f.root),['שמח']);
  assert.deepEqual(searchFamilies('סֵפֶר','',marked).map(f=>f.root),['ספר']);
  assert.equal(searchFamilies('סֶפֶר','',marked).length,0);
  assert.deepEqual(searchFamilies('מֶלֶךְ','',marked).map(f=>f.root),['מלכ']);
  assert.ok(searchFamilies('שׂ').length>searchFamilies('שׂ','',marked).length);
  assert.equal(searchFamilies('ּ').length,0);
  assert.equal(searchFamilies('ּ','',marked).length,0);
  assert.equal(searchFamilies('','',marked).length,families.length);
  assert.ok(searchFamilies('katav','',marked).some(f=>f.root==='כתב'));
});
test('explicit marks apply to their own cluster; other marks, cantillation, and finals are handled consistently', async()=>{
  const {matchesReadingMarks}=await import('../public/root-explorer.js');
  assert.ok(matchesReadingMarks('שָׂמַח','שׂ'));
  assert.ok(matchesReadingMarks('שָׂמַח','שָׂ'));
  assert.ok(!matchesReadingMarks('שָׁמַר','שׂ'));
  assert.ok(matchesReadingMarks('בָּֽרַךְ','בּ'));
  assert.ok(!matchesReadingMarks('בָרַךְ','בּ'));
  assert.ok(matchesReadingMarks('מֶלֶךְ','מֶלֶכְ'));
  assert.ok(!matchesReadingMarks('שָׂמַח','ָשׂ'));
  assert.ok(!matchesReadingMarks('שָׂמַח','שׁׂ'));
  assert.ok(matchesReadingMarks('שָׂמַח','שָׂ֑'));
});
