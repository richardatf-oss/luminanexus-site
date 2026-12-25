import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/learning-places.js';
const api=globalThis.LuminaLearningPlaces;
const last='luminanexus-learning-place-v1';
const trackKey=t=>'luminanexus-learning-place-v2:'+t.toLowerCase();
const limits={aleph:40,bet:36,gimel:36};
function store(seed={}) {
 const data=new Map(Object.entries(seed));
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k),data};
}
const place=(track,lesson)=>({track,lesson,title:track+' lesson '+lesson});
test('migrates the legacy record before saving another track and retains each last-opened lesson',()=>{
 const s=store({[last]:JSON.stringify(place('Aleph',8))});
 assert.equal(api.snapshot(s,limits).latest.lesson,8);
 assert.equal(api.remember(s,place('Bet',11),101),true);
 assert.equal(api.remember(s,place('Gimel',17),102),true);
 let r=api.snapshot(s,limits);
 assert.deepEqual(Object.fromEntries(Object.entries(r.places).map(([k,v])=>[k,v.lesson])),{Aleph:8,Bet:11,Gimel:17});
 assert.equal(r.latest.track,'Gimel');
 assert.equal(api.remember(s,place('Aleph',40),103),true);
 r=api.snapshot(s,limits);
 assert.equal(r.latest.lesson,40);
 assert.equal(r.places.Bet.lesson,11);
});
test('validates ranges, ignores malformed records and prefers the latest legacy pointer for old tabs',()=>{
 const s=store({[last]:JSON.stringify(place('Bet',11)),[trackKey('Bet')]:JSON.stringify(place('Bet',3)),
 [trackKey('Aleph')]:'{broken',[trackKey('Gimel')]:JSON.stringify(place('Gimel',99))});
 let r=api.snapshot(s,limits);
 assert.equal(r.places.Bet.lesson,11);
 assert.equal(r.places.Aleph,undefined);
 assert.equal(r.places.Gimel,undefined);
 api.remember(s,place('Aleph',3),12);
 assert.equal(api.snapshot(s,limits).places.Bet.lesson,11);
 assert.equal(api.remember(s,place('Other',4)),false);
});
test('explicit clear removes only lesson places and not other study data',()=>{
 const s=store({'luminanexus-letter-vowel-foundation-reviewed-v1':'yes','journal':'keep'});
 api.remember(s,place('Aleph',8),1);api.remember(s,place('Bet',2),2);
 assert.equal(api.clear(s),true);
 assert.equal(api.snapshot(s,limits).latest,null);
 assert.equal(s.getItem('luminanexus-letter-vowel-foundation-reviewed-v1'),'yes');
 assert.equal(s.getItem('journal'),'keep');
});
test('failed migration leaves the previous legacy place intact and reports failure',()=>{
 const s=store({[last]:JSON.stringify(place('Aleph',8))});
 const remember=s.setItem;s.setItem=(k,v)=>{if(k===trackKey('Aleph'))throw Error('storage full');return remember(k,v)};
 assert.equal(api.remember(s,place('Bet',2)),false);
 assert.equal(api.snapshot(s,limits).latest.track,'Aleph');
 assert.equal(s.getItem(trackKey('Bet')),null);
});
test('storage event targeting and partial clear failure are explicit',()=>{
 const s=store({[last]:JSON.stringify(place('Aleph',8))});
 s.removeItem=()=>{throw Error('storage disabled')};
 assert.equal(api.clear(s),false);
 assert.equal(api.snapshot(s,limits).latest.lesson,8);
 assert.equal(api.isPlaceKey(trackKey('Gimel')),true);
 assert.equal(api.isPlaceKey(null),true);
 assert.equal(api.isPlaceKey('journal'),false);
});
