import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeKleinQuery,kleinLookupHref,kleinEntryHref,classifyKleinEntries,kleinWords,lookupKlein} from '../public/klein-reference.js';
const klein=headword=>({headword,parent_lexicon:'Klein Dictionary',content:{definition:'<img onerror=alert(1)>'}});
test('valid Hebrew only, preserving final letters, pointing and shin/sin',()=>{
 for(const word of ['אֵשׁ','אַשׁ','שֵׁם','שׂם','מֶלֶךְ'])assert.equal(normalizeKleinQuery(word),word.normalize('NFKD'));
 for(const bad of ['','ַ','abc','אש אש','https://fake.test','ש<script>','א'.repeat(101),null])assert.equal(kleinLookupHref(bad),null);
 assert.equal(normalizeKleinQuery('אֵֽפֶר'),'אֵפֶר'.normalize('NFD'));
 assert.equal(new URL(kleinLookupHref('אַשׁ'),'https://luminanexus.org').searchParams.get('klein'),'אַשׁ'.normalize('NFD'));
 assert.equal(kleinWords('אֵשׁ · אַשׁ · ash').length,2);
});
test('fire is exact and experimental ash is a variant, never a valid match',()=>{
 const data=[klein('אֵשׁ'),klein('אֵשׁ'),{headword:'אַשׁ',parent_lexicon:'Other Dictionary'},klein('https://bad.example')];
 const attested=classifyKleinEntries(data,'אֵשׁ');
 assert.equal(attested.entries.length,1);assert.equal(attested.entries[0].kind,'exact');
 assert.equal(classifyKleinEntries(data,'אַשׁ').entries[0].kind,'variant');
 assert.equal(classifyKleinEntries(data,'אש').entries[0].kind,'letters');
 assert.deepEqual(classifyKleinEntries(data,'אֵשׁ').entries[0],{headword:'אֵשׁ',href:kleinEntryHref('אֵשׁ'),kind:'exact'});
});
test('preserves homographs; recognizes meteg as not a different vowel',()=>{
 const data=['שָׁם','שׁום','שֵׁם ᴵ','שֵׁם ᴵᴵ'].map(klein);
 const entries=classifyKleinEntries(data,'שֵׁם').entries;
 assert.equal(entries.length,4);assert.deepEqual(entries.map(x=>x.kind),['exact','exact','variant','related']);
 assert.ok(entries[1].href.endsWith(encodeURIComponent('_ᴵᴵ')));
 assert.equal(classifyKleinEntries([klein('אֵֽפֶר')],'אֵפֶר').entries[0].kind,'exact');
 assert.equal(classifyKleinEntries([klein('שׂם')],'שׁם').entries[0].kind,'variant');
});
test('only a safe original Sefaria headword link, not upstream URL or definitions',()=>{
 for(const bad of ['<script>alert(1)</script>','http://bad','אֵשׁ/../admin','אֵשׁ?wrong=true',null])assert.equal(kleinEntryHref(bad),null);
 const entry=classifyKleinEntries([{...klein('תּוֹרָה'),url:'https://evil.test'}],'תורה').entries[0];
 assert.equal(new URL(entry.href).hostname,'www.sefaria.org');
 assert.equal(Object.keys(entry).join(','),'headword,href,kind');
 assert.deepEqual(classifyKleinEntries([],'שלום').entries,[]);
 assert.throws(()=>classifyKleinEntries({error:'rate-limited'},'שלום'));
});
test('request uses only word and no cookies or referrer; invalid/failing inputs reject',async()=>{
 let called=0;
 const result=await lookupKlein('אַשׁ',{fetcher:async(url,opts)=>{
    called++;assert.equal(new URL(url).origin,'https://www.sefaria.org');
    assert.equal(decodeURIComponent(new URL(url).pathname.split('/').pop()),'אַשׁ'.normalize('NFD'));
    assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');
    assert.equal(new URL(url).searchParams.get('never_split'),'1');
    return {ok:true,json:async()=>[klein('אֵשׁ')]};
 }});
 assert.equal(result.entries[0].kind,'variant');assert.equal(called,1);
 await assert.rejects(lookupKlein('bad',{fetcher:async()=>{called++;}}));assert.equal(called,1);
 await assert.rejects(lookupKlein('אש',{fetcher:async()=>({ok:false,status:429})}));
});
import {createKleinHandler} from '../netlify/functions/klein.js';
import {lookupKleinViaSite} from '../public/klein-reference.js';
test('same-origin serverless endpoint exposes no definitions, rejects unsupported inputs',async()=>{
 let count=0;
 const handler=createKleinHandler(async()=>{count++;return {ok:true,json:async()=>[klein('אֵשׁ'),{parent_lexicon:'Other Dictionary',headword:'אַשׁ'}]};});
 const event=word=>({httpMethod:'GET',queryStringParameters:{word}});
 assert.equal((await handler({httpMethod:'POST'})).statusCode,405);
 assert.equal((await handler(event('not Hebrew'))).statusCode,400);
 assert.equal(count,0);
 const response=await handler(event('אַשׁ'));
 assert.equal(response.statusCode,200);
 assert.equal(response.headers['Cache-Control'],'no-store');
 assert.deepEqual(JSON.parse(response.body),{headwords:['אֵשׁ'],truncated:false});assert.equal(count,1);
 assert.equal((await createKleinHandler(async()=>({ok:false}))(event('אש'))).statusCode,503);
});
test('browser lookup talks only to same-origin endpoint and rebuilds links',async()=>{
 const data=await lookupKleinViaSite('אַשׁ',{fetcher:async(url,opts)=>{
   assert.equal(new URL(url,'https://luminanexus.org').pathname,'/.netlify/functions/klein');
   assert.equal(new URL(url,'https://luminanexus.org').searchParams.get('word'),'אַשׁ'.normalize('NFD'));
   assert.equal(opts.credentials,'omit');
   return {ok:true,json:async()=>({headwords:['אֵשׁ','<script>'],truncated:false})};
 }});
 assert.equal(data.entries.length,1);assert.equal(data.entries[0].kind,'variant');
 await assert.rejects(lookupKleinViaSite('אש',{fetcher:async()=>({ok:true,json:async()=>({headwords:['אֵשׁ']})})}));
});
