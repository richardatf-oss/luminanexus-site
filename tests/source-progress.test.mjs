import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceProgress,legacyProgressKey,cardProgressPrefix} from '../public/source-progress.js';
function fixture(){
  const data=new Map();
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  return {data,storage,open:()=>createSourceProgress(()=>storage,['a','b','c'])};
}
test('legacy marks retained, stale tabs independently mark and undo without clobbering',()=>{
  const {data,open}=fixture();
  data.set(legacyProgressKey,JSON.stringify({a:true,other:true}));
  const one=open(),two=open();
  assert.equal(one.isExplored('a'),true);
  one.set('b',true);two.set('c',true);
  one.refresh();two.refresh();
  for(const x of [one,two,open()])for(const id of ['a','b','c'])assert.equal(x.isExplored(id),true);
  two.set('a',false);one.set('b',false);
  const last=open();
  assert.equal(last.isExplored('a'),false);assert.equal(last.isExplored('b'),false);assert.equal(last.isExplored('c'),true);
  assert.equal(data.get(legacyProgressKey),JSON.stringify({a:true,other:true}));
});
test('reset writes explicit false, even with legacy data and existing tabs',()=>{
  const {data,open}=fixture();data.set(legacyProgressKey,'{"a":true,"b":true,"unknown":true}');
  const a=open(),b=open();a.set('c',true);assert.equal(b.reset(),true);
  a.refresh();for(const x of [a,b,open()])for(const id of ['a','b','c'])assert.equal(x.isExplored(id),false);
  a.set('c',true);assert.equal(open().isExplored('a'),false);assert.equal(open().isExplored('c'),true);
  assert.equal(data.get(cardProgressPrefix+'a'),'false');
});
test('blocked storage retains explicit session choices and reports unsaved reset',()=>{
  const {data,storage}=fixture();data.set(legacyProgressKey,'{"a":true}');
  let block=false;
  const p=createSourceProgress(()=>{if(block)throw Error('blocked');return storage},['a','b']);
  block=true;p.refresh();assert.equal(p.isExplored('a'),true);assert.equal(p.status.readFailed,true);
  assert.equal(p.set('b',true),false);assert.equal(p.isExplored('b'),true);assert.equal(p.status.unsaved,1);
  assert.equal(p.reset(),false);assert.equal(p.isExplored('a'),false);assert.equal(p.isExplored('b'),false);
  block=false;p.refresh();assert.equal(p.isExplored('a'),false);assert.equal(p.status.unsaved,2);
  assert.equal(p.reset(),true);assert.equal(p.status.unsaved,0);
});
test('malformed legacy and per-card values preserved until explicit modification',()=>{
  const {data,open}=fixture();data.set(legacyProgressKey,'oops');data.set(cardProgressPrefix+'a','bad');
  const p=open();assert.equal(p.status.malformed,true);assert.equal(data.get(cardProgressPrefix+'a'),'bad');
  p.set('b',true);assert.equal(data.get(legacyProgressKey),'oops');assert.equal(data.get(cardProgressPrefix+'a'),'bad');
  p.reset();assert.equal(p.status.malformed,false);assert.equal(data.get(legacyProgressKey),'oops');
});
