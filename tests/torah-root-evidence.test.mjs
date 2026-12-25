import test from 'node:test';
import assert from 'node:assert/strict';
import { rootQuery,rootCandidates,corpusRootEvidence } from '../public/torah-root-evidence.js';
test('root query accepts one pointed Hebrew atom and rejects joining',()=>{
  assert.deepEqual(rootQuery(' בֵּן '),{query:'בֵּן',normalized:'בנ'});
  for(const q of ['','־','ב־ן','ב ן','אבx','בן!','\u05b4בן','בן־אדם'])assert.equal(rootQuery(q),null,q);
});
test('one-affix candidates distinguish prefixes and suffixes',()=>{
  assert.deepEqual(rootCandidates('ובנ'),['ובנ','בנ']);
  assert.deepEqual(rootCandidates('ספרימ'),['ספרימ','ספר']);
});
test('maqaf-delimited atoms remain separate, preserving exact offsets',()=>{
  const v={text:'אָב־בֵּן־בֵּן׃'},r=corpusRootEvidence([v],'בנ',1);
  assert.equal(r.total,2);assert.equal(r.hits.length,1);
  assert.equal(v.text.slice(r.hits[0].start,r.hits[0].end),'בֵּן');
  assert.equal(corpusRootEvidence([v],'אבבנ').total,0);
});
test('three-consonant attestation is distinct from morphology',()=>{
  const r=corpusRootEvidence([{text:'אֵת־סֵפֶר׃'}],'ספרימ');
  assert.deepEqual(r.matched,['ספר']);assert.equal(r.total,0);
});
