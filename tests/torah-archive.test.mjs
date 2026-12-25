import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArchive,planArchiveImport,validateArchiveRow,isArchiveRow,ARCHIVE_FORMAT} from '../public/torah-archive.js';

const row={id:'one',type:'text search',created:'2026-12-25T00:00:00.000Z',query:'אָב',result:{ref:'Genesis 1:1',text:'אָב',spans:[]},source:{title:'Fixture'}};
const changed={...row,query:'בֵּן',result:{...row.result,text:'בֵּן'}};
const json=entries=>JSON.stringify({format:ARCHIVE_FORMAT,entries});
test('v1 backup and older bare arrays parse; unknown formats rejected',()=>{
  assert.deepEqual(parseArchive(json([row])),[row]);
  assert.deepEqual(parseArchive(JSON.stringify([row])),[row]);
  assert.throws(()=>parseArchive(JSON.stringify({format:'unknown',entries:[row]})),/Unsupported archive format/);
  assert.throws(()=>parseArchive(json(Array(2001).fill(row))),/at most 2,000/);
});
test('whole batch validated before writes, including dangerous malformed metadata',()=>{
  for(const bad of [{created:123},{id:[]},{created:'not a date'},{type:'unknown'},{result:null},{source:{title:8}},{result:{ref:42}},{comparisonCount:-1},{comparisonCount:201},{result:{adjustedP:'0.001'}},{archiveImport:{originId:null,conflict:false}}]){
    assert.throws(()=>parseArchive(json([row,{...row,...bad}])),/Record 2/);
  }
  const proto=JSON.parse('{"__proto__":{"bad":true}}');
  assert.throws(()=>validateArchiveRow({...row,result:proto}),/Unsupported record key/);
  assert.equal(isArchiveRow({...row,created:5}),false);
});
test('conflict copies preserve both originals; repeated imports and key order differences dedupe',()=>{
  const original=structuredClone(row);const plan=planArchiveImport([original],[row,changed],()=> 'copy');
  assert.equal(plan.duplicates,1);assert.equal(plan.conflicts,1);
  assert.deepEqual(plan.additions,[{...changed,id:'copy',archiveImport:{originId:'one',conflict:true}}]);
  assert.deepEqual(original,row);
  const merged=[original,...plan.additions];
  const repeated=planArchiveImport(merged,[changed,{...row,source:{title:'Fixture'}},...plan.additions]);
  assert.equal(repeated.duplicates,3);assert.equal(repeated.additions.length,0);
});
test('duplicates inside one input and existing malformed rows do not overwrite or block valid imports',()=>{
  const invalid={...row,created:99};
  const plan=planArchiveImport([invalid],[row,row,changed],(()=>{let i=0;return()=> 'copy'+(++i);})());
  assert.equal(plan.conflicts,2);assert.equal(plan.duplicates,1);assert.equal(plan.additions.length,2);
  assert.equal(invalid.created,99);assert.deepEqual(plan.additions.map(x=>x.id),['copy1','copy2']);
});
test('all existing evidence types and prior gematria occurrence offsets remain on import',()=>{
  const fixtures=[
    {...row,type:'gematria',query:'52',comparisonCount:1,result:{ref:'Fixture 1:1',text:'בֵּן',kind:'word',value:52,start:4,end:8,verseText:'אָב־בֵּן׃'}},
    {...row,type:'gate',result:{pair:['א','ב'],forward:{from:'א',to:'ב',count:10},reverse:{from:'ב',to:'א',count:8},total:18}},
    {...row,type:'els',experimentId:'experiment',comparisonCount:99,result:{matches:0,shown:0,skipRange:'2–100'}},
    {...row,type:'root',result:{matches:[{headword:'כתב',content:{definition:'synthetic'}}]}},
  ].map((r,i)=>({...r,id:'id'+i}));
  const result=planArchiveImport([],parseArchive(json(fixtures)));
  assert.equal(result.additions.length,4);
  for(let i=0;i<fixtures.length;i++){
    const {archiveImport,...rest}=result.additions[i];assert.deepEqual(rest,fixtures[i]);assert.equal(archiveImport.conflict,false);
  }
});

test('optional undefined locally stored fields match their JSON export representation',()=>{
  const local={...row,source:undefined,result:{...row.result,optional:undefined}};
  assert.equal(isArchiveRow(local),true);
  const incoming=parseArchive(json([local]));
  assert.equal(planArchiveImport([local],incoming).duplicates,1);
});
