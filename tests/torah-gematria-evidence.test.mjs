import test from 'node:test';
import assert from 'node:assert/strict';
import {hebrewAtoms,findGematriaEvidence} from '../public/torah-gematria-evidence.js';

test('maqaf, paseq, spaces and punctuation delimit Hebrew word atoms; marks and exact offsets survive',()=>{
  const text='😀 אָֽב־בֵּן׀ שָׁלוֹם׃ אוֹר';
  const atoms=[...hebrewAtoms(text)];
  assert.deepEqual(atoms.map(a=>[a.text,a.value]),[['אָֽב',3],['בֵּן',52],['שָׁלוֹם',376],['אוֹר',207]]);
  for(const atom of atoms)assert.equal(text.slice(atom.start,atom.end),atom.text);
  assert.equal(atoms[0].start,3);
});
test('presentation forms, finals, and combining characters preserve original quote and ordinary values',()=>{
  const text='שָׁלוֹם אָב ךםןףץ';
  const atoms=[...hebrewAtoms(text)];
  assert.deepEqual(atoms.map(a=>a.value),[376,3,280]);
  assert.deepEqual(atoms.map(a=>a.text),text.split(' '));
  assert.deepEqual([...hebrewAtoms('ּ ׃ — 😀')],[]);
});
test('count all matches, cap strictly even within a verse; repeated occurrences remain distinct',()=>{
  const verses=[{text:'אָב־'+Array(12).fill('בֵּן').join('־')+'׃',gematria:627},{text:'בֵּן׃',gematria:52}];
  const words=findGematriaEvidence(verses,52,'word',10);
  assert.equal(words.total,13);assert.equal(words.shown.length,10);
  assert.equal(new Set(words.shown.map(m=>m.start)).size,10);
  assert.deepEqual(words.shown[0],{v:verses[0],kind:'word',start:4,end:8,text:'בֵּן',normalized:'בנ',value:52});
  assert.equal(findGematriaEvidence(verses,52,'both',100).total,14);
  assert.equal(findGematriaEvidence(verses,52,'verse',100).total,1);
  assert.equal(findGematriaEvidence(verses,55,'word',100).total,0);
  assert.equal(findGematriaEvidence(verses,627,'verse',100).total,1);
  assert.deepEqual(findGematriaEvidence(verses,9999,'both',10),{shown:[],total:0});
});
