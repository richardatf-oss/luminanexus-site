import test from 'node:test';
import assert from 'node:assert/strict';
import {validateReaderResponse,readerLanguageEvidence,reusableReaderLicense,safeSourceUrl,readerSegmentReferences} from '../public/source-reader-evidence.js';
const ref='Genesis 1:1-3',data={returnedRef:ref,sections:['1','1'],toSections:['1','3'],warnings:[]};
test('exact returned reference, range coordinates, warning status',()=>{
  assert.equal(validateReaderResponse(data,ref),3);
  for(const change of [{returnedRef:null},{returnedRef:'Genesis 2:1-3'},{sections:['2','1']},{toSections:['1','2']},{warnings:[{}]},{warnings:null}])assert.throws(()=>validateReaderResponse({...data,...change},ref));
  assert.equal(validateReaderResponse({returnedRef:'Pirkei Avot 1:6',sections:[1,6],toSections:[1,6],warnings:[]},'Pirkei Avot 1:6'),1);
});
test('only explicit reusable license labels; safe source links',()=>{
  for(const license of ['CC-BY-SA','CC-BY-NC','CC BY 4.0','CC BY-NC-SA 4.0','Public Domain','CC0-1.0'])assert.equal(reusableReaderLicense(license),true,license);
  for(const license of [null,'','Copyright','unknown','CC-BY-ND','CC-BY-NC?'])assert.equal(reusableReaderLicense(license),false,license);
  assert.equal(safeSourceUrl('https://example.invalid/a'),'https://example.invalid/a');
  assert.equal(safeSourceUrl('javascript:alert(1)'),null);
  assert.equal(safeSourceUrl('https://user:password@example.invalid'),null);
});
test('missing versus partial or unexpected text; original slots preserved',()=>{
  const edition={license:'CC-BY-SA'},clean=x=>x.trim();
  assert.deepEqual(readerLanguageEvidence(['א','','ג'],edition,3,clean),{status:'partial',segments:[{text:'א',missing:false},{text:'[Missing segment 2]',missing:true},{text:'ג',missing:false}]});
  assert.equal(readerLanguageEvidence(['א','ג'],edition,3,clean).status,'shape');
  assert.equal(readerLanguageEvidence(['א',['ב'],'ג'],edition,3,clean).status,'shape');
  assert.equal(readerLanguageEvidence('',edition,3,clean).status,'missing');
  assert.equal(readerLanguageEvidence('א',{license:'unknown'},1,clean).status,'license');
  assert.equal(readerLanguageEvidence('א',edition,1,clean).status,'ready');
});

test('short passage coordinates retain actual chapter and start, including single segments',()=>{
  assert.deepEqual(readerSegmentReferences('Numbers 6:24-26'),['Numbers 6:24','Numbers 6:25','Numbers 6:26']);
  assert.deepEqual(readerSegmentReferences('Pirkei Avot 1:6'),['Pirkei Avot 1:6']);
  assert.deepEqual(readerSegmentReferences('Mishneh Torah, Repentance 2:2'),['Mishneh Torah, Repentance 2:2']);
  assert.deepEqual(readerSegmentReferences('Numbers 6:26-24'),[]);
  assert.deepEqual(readerSegmentReferences('Genesis 1'),[]);
});
