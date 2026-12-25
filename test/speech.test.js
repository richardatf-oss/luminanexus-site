import test from 'node:test';
import assert from 'node:assert/strict';
import speech, {speechInput, config} from '../netlify/functions/speech.js';
import {createAISpeechController, speechChunks, splitSpeechText} from '../public/speech.js';
const request = body => new Request('https://example.com/.netlify/functions/speech',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.com'},body:JSON.stringify(body)});

test('AI speech validates canonical patterns, context boundaries, and text limits',()=>{
  assert.deepEqual(speechInput({kind:'pattern',letter:'מ',vowel:'hiriq'}),{text:'מִ',hint:'mi',pattern:true});
  assert.equal(speechInput({kind:'pattern',letter:'ב',vowel:'patach',variant:'alternate'}).hint,'va');
  assert.equal(speechInput({kind:'pattern',letter:'ם',vowel:'patach'}).text,'יָם');
  for(const body of [{kind:'pattern',letter:'X',vowel:'patach'},{kind:'pattern',letter:'מ',vowel:'sheva'},{kind:'pattern',letter:'מ',vowel:'hataf-patach'},{kind:'pattern',letter:'מ',vowel:'patach',variant:'inject'},{kind:'text',text:'x'.repeat(601)},[],{}])assert.throws(()=>speechInput(body));
  assert.equal(config.rateLimit.windowLimit,30);
});
test('speech endpoint rejects bad methods, foreign origins, oversized and malformed input before upstream calls',async()=>{
  assert.equal((await speech(new Request('https://example.com'))).status,405);
  assert.equal((await speech(new Request('https://example.com',{method:'POST',headers:{Origin:'https://other.com'}}))).status,403);
  assert.equal((await speech(new Request('https://example.com',{method:'POST'}))).status,415);
  assert.equal((await speech(request({kind:'text',text:'x'.repeat(4000)}))).status,413);
  assert.equal((await speech(request({}))).status,400);
});
test('audio uses the existing server key, returns playable bytes, caches canonical clips, and keeps upstream failures private',async()=>{
  const oldFetch=globalThis.fetch,oldKey=process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  assert.equal((await speech(request({kind:'text',text:'Hello'}))).status,503);
  process.env.OPENAI_API_KEY='test-secret';let calls=0;
  const bytes=Buffer.from('ID3'+'a'.repeat(100));
  try{
    globalThis.fetch=async(url,options)=>{
      calls++;assert.equal(url,'https://api.openai.com/v1/chat/completions');
      assert.equal(options.headers.Authorization,'Bearer test-secret');
      const body=JSON.parse(options.body);assert.equal(body.model,'gpt-audio-1.5');assert.equal(body.store,false);
      assert.deepEqual(body.audio,{voice:'marin',format:'mp3'});assert.match(body.messages[0].content,/single syllable/);
      return Response.json({choices:[{message:{audio:{data:bytes.toString('base64')}}}]});
    };
    for(let i=0;i<2;i++){
      const response=await speech(request({kind:'pattern',letter:'ר',vowel:'segol'}));
      assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'audio/mpeg');
      assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
    }
    assert.equal(calls,1);
    globalThis.fetch=async()=>Response.json({error:'test-secret'}, {status:401});
    const failed=await speech(request({kind:'text',text:'Read this.'}));
    assert.equal(failed.status,502);assert.doesNotMatch(await failed.text(),/test-secret/);
    globalThis.fetch=async()=>Response.json({}, {status:429});
    assert.equal((await speech(request({kind:'text',text:'Read this.'}))).status,429);
    globalThis.fetch=async()=>Response.json({choices:[]});
    assert.equal((await speech(request({kind:'text',text:'Read this.'}))).status,502);
  }finally{globalThis.fetch=oldFetch;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;}
});
function harness(fetchAudio=async()=>({ok:true,headers:new Headers({'Content-Type':'audio/mpeg'}),blob:async()=>new Blob(['audio'])}),options={}){
  const revoked=[],requests=[];
  const player={hidden:true,pause(){},removeAttribute(){delete this.src;},load(){},play(){return Promise.resolve();}};
  const controller=createAISpeechController({fetchAudio:(...args)=>{requests.push(args);return fetchAudio(...args);},player,createURL:()=>`blob:${requests.length}`,revokeURL:url=>revoked.push(url),...options});
  let state;controller.subscribe(next=>state=next);
  return {controller,player,requests,revoked,get state(){return state;}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('AI playback works without installed voices and reuses completed clips',async()=>{
  const h=harness();assert.equal(h.controller.hasVoice('he'),true);
  h.controller.speak([{kind:'pattern',letter:'מ',vowel:'patach',variant:'primary'}],{rate:.7});await tick();
  assert.equal(h.player.playbackRate,.7);assert.equal(h.player.hidden,false);assert.equal(h.state.speaking,true);
  assert.equal(JSON.parse(h.requests[0][1].body).letter,'מ');
  h.player.onended();assert.equal(h.state.status,'Finished.');
  h.controller.speak([{kind:'pattern',letter:'מ',vowel:'patach',variant:'primary'}]);await tick();
  assert.equal(h.requests.length,1);h.controller.stop();assert.equal(h.player.hidden,true);assert.ok(h.revoked.length);
});
test('stopping pending audio aborts the request and never revives stale playback',async()=>{
  let resolve;const h=harness(()=>new Promise(r=>resolve=r));
  h.controller.speak([{text:'Old selection'}]);const signal=h.requests[0][1].signal;
  h.controller.stop();assert.equal(signal.aborted,true);
  resolve(new Response(new Blob(['audio']),{headers:{'Content-Type':'audio/mpeg'}}));await tick();
  assert.equal(h.player.src,undefined);assert.equal(h.state.speaking,false);
});
test('autoplay restrictions leave a working native Play control and Stop',async()=>{
  const h=harness();h.player.play=async()=>{throw Object.assign(new Error(),{name:'NotAllowedError'});};
  h.controller.speak([{text:'Read this'}]);await tick();
  assert.match(h.state.status,/Tap Play audio/);assert.equal(h.player.hidden,false);
  h.player.onplaying();assert.equal(h.state.status,'Playing AI voice.');h.controller.stop();
});
test('a direct Play audio tap resumes a cached clip when autoplay is blocked',async()=>{
  const h=harness();let attempts=0;
  h.player.play=async()=>{
    attempts++;
    if(attempts===1)throw Object.assign(new Error(),{name:'NotAllowedError'});
    h.player.onplaying?.();
  };
  h.controller.speak([{text:'Read this'}]);await tick();
  assert.match(h.state.status,/Audio is ready/);
  assert.equal(h.player.hidden,false);
  assert.equal(await h.controller.resume(),true);
  assert.equal(attempts,2);assert.equal(h.state.status,'Playing AI voice.');
  h.controller.stop();
});
test('the Letter and Vowel lab mounts its audio controls beside the playback buttons',()=>{
  const h=harness(),host={appendChild(element){this.element=element;}};
  h.controller.mountPlayer(host);
  assert.equal(host.element,h.player);
});
test('failed and non-audio requests are reported and not cached',async()=>{
  const h=harness(async()=>Response.json({error:'AI voice is busy.'},{status:429}));
  h.controller.speak([{text:'Hello'}]);await tick();assert.equal(h.state.speaking,false);assert.match(h.state.status,/busy/);
  h.controller.speak([{text:'Hello'}]);await tick();assert.equal(h.requests.length,2);
  const bad=harness(async()=>new Response('<html>fallback</html>'));
  bad.controller.speak([{text:'Hello'}]);await tick();assert.match(bad.state.status,/no playable audio/);
});
test('long mixed-language text is retained in bounded chunks',()=>{
  const text=('Read מַ slowly. ').repeat(100).trim();
  const chunks=speechChunks(splitSpeechText(text));
  assert.ok(chunks.length>1);assert.ok(chunks.every(x=>x.text.length<=450));
  assert.equal(chunks.map(x=>x.text).join('').replace(/\s/g,''),text.replace(/\s/g,''));
  assert.equal(splitSpeechText('**Hebrew** מַ')[0].text,'Hebrew מַ');
});

test('a stale Play audio rejection cannot stop a newer selection', async()=>{
  const h=harness();
  let rejectOldResume,attempts=0;
  h.player.play=()=>{
    attempts++;
    if(attempts===1)return Promise.reject(Object.assign(new Error(),{name:'NotAllowedError'}));
    if(attempts===2)return new Promise((_,reject)=>{rejectOldResume=reject;});
    return Promise.resolve();
  };
  h.controller.speak([{kind:'pattern',letter:'ח',vowel:'patach'}]);await tick();
  assert.match(h.state.status,/Audio is ready/);
  const oldResume=h.controller.resume();
  h.controller.speak([{kind:'pattern',letter:'ל',vowel:'patach'}]);await tick();
  const newSource=h.player.src;
  rejectOldResume(new Error('Old playback interrupted'));
  assert.equal(await oldResume,false);
  assert.equal(h.player.src,newSource);
  assert.equal(h.state.speaking,true);
  assert.equal(h.state.status,'Playing AI voice.');
  h.controller.stop();
});

test('retired clip callbacks and rejected play cannot interrupt a later queue segment',async()=>{
  const pending=[];
  const h=harness(()=>new Promise(resolve=>pending.push(resolve)));
  let rejectFirst;
  h.player.play=()=>new Promise((_,reject)=>{rejectFirst=reject;});
  const speechPart={ok:true,headers:new Headers({'Content-Type':'audio/mpeg'}),blob:async()=>new Blob(['audio'])};
  h.controller.speak([{text:'First segment'},{text:'Second segment'},{text:'Third segment'}]);
  pending.shift()(speechPart);await tick();
  const oldEnd=h.player.onended,oldError=h.player.onerror,oldPlaying=h.player.onplaying;
  oldEnd();assert.equal(h.player.hidden,true);
  assert.match(h.state.status,/Preparing/);
  oldEnd();oldError();oldPlaying();
  assert.equal(h.requests.length,2);assert.match(h.state.status,/Preparing/);
  rejectFirst(new Error('First clip interrupted'));await tick();
  assert.equal(h.state.speaking,true);
  h.player.play=()=>Promise.resolve();
  pending.shift()(speechPart);await tick();
  assert.equal(h.state.status,'Playing AI voice.');
  oldEnd();oldError();assert.equal(h.requests.length,2);assert.equal(h.state.speaking,true);
  h.player.onended();pending.shift()(speechPart);await tick();
  h.player.onended();assert.equal(h.state.status,'Finished.');assert.equal(h.requests.length,3);
});

test('a stale native play rejection after Chet-to-Lamed switch cannot reset the new selection',async()=>{
  const h=harness();let rejectChet,attempts=0;
  h.player.play=()=>++attempts===1?new Promise((_,reject)=>{rejectChet=reject;}):Promise.resolve();
  h.controller.speak([{kind:'pattern',letter:'ח',vowel:'patach'}]);await tick();
  const retiredPlaying=h.player.onplaying;
  h.controller.speak([{kind:'pattern',letter:'ל',vowel:'patach'}]);await tick();
  const source=h.player.src;
  rejectChet(new Error('Chet clip replaced'));retiredPlaying();await tick();
  assert.equal(h.player.src,source);assert.equal(h.state.speaking,true);
  assert.equal(JSON.parse(h.requests[1][1].body).letter,'ל');
  h.controller.stop();
});

test('ownership identifies the currently active audio queue and is cleared on stop or finish',async()=>{
  const h=harness(),reader=Symbol('reader'),lab=Symbol('lab');
  h.controller.speak([{text:'Page text'}],{owner:reader});await tick();
  assert.equal(h.state.owner,reader);assert.equal(h.controller.owns(reader),true);
  h.controller.speak([{text:'Lab sound'}],{owner:lab});await tick();
  assert.equal(h.controller.owns(reader),false);assert.equal(h.controller.owns(lab),true);
  h.player.onended();assert.equal(h.state.owner,null);assert.equal(h.controller.owns(lab),false);
  h.controller.speak([{text:'Ordinary audio'}]);await tick();
  assert.equal(h.controller.owns(null),false);h.controller.stop();
  assert.equal(h.state.owner,null);
});

const responseFixture=()=>({ok:true,headers:new Headers({'Content-Type':'audio/mpeg'}),blob:async()=>new Blob(['audio'])});
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
test('a hung fetch expires, aborts, ignores late bytes and allows explicit retry',async()=>{
  let late,attempts=0;const h=harness(()=>++attempts===1?new Promise(resolve=>late=resolve):Promise.resolve(responseFixture()),{requestTimeoutMs:20});
  h.controller.speak([{text:'First reading'},{text:'Unstarted next chunk'}]);
  await wait(45);
  assert.match(h.state.status,/took too long/);
  assert.equal(h.state.speaking,false);assert.equal(h.player.hidden,true);
  assert.equal(h.requests.length,1);assert.equal(h.requests[0][1].signal.aborted,true);
  late(responseFixture());await tick();assert.equal(h.player.src,undefined);
  h.controller.speak([{text:'First reading'}]);await tick();
  assert.equal(h.requests.length,2);assert.equal(h.state.status,'Playing AI voice.');
  await wait(45);assert.equal(h.state.status,'Playing AI voice.');h.controller.stop();
});
test('a timeout also covers a stalled response body',async()=>{
  let finish;const h=harness(async()=>({...responseFixture(),blob:()=>new Promise(resolve=>finish=resolve)}),{requestTimeoutMs:20});
  h.controller.speak([{text:'Stalled audio body'}]);await tick();
  assert.equal(typeof finish,'function');await wait(45);
  assert.match(h.state.status,/took too long/);assert.equal(h.requests[0][1].signal.aborted,true);
  finish(new Blob(['ignored']));await tick();assert.equal(h.player.src,undefined);
});
test('the retired request timer cannot interrupt a new queue',async()=>{
  let late;const h=harness(()=>new Promise(resolve=>late=resolve),{requestTimeoutMs:20});
  h.controller.speak([{text:'Old'}]);const oldResolve=late;
  h.controller.speak([{text:'New'}]);const newResolve=late;
  assert.equal(h.requests[0][1].signal.aborted,true);
  newResolve(responseFixture());await tick();
  oldResolve(responseFixture());await wait(45);
  assert.equal(h.state.speaking,true);assert.equal(h.state.status,'Playing AI voice.');
  assert.equal(h.requests[1][1].signal.aborted,false);h.controller.stop();
});
test('explicit Stop retires an unfinished request without a delayed timeout notice',async()=>{
  const h=harness(()=>new Promise(()=>{}),{requestTimeoutMs:15});
  h.controller.speak([{text:'Stop now'}]);h.controller.stop();await wait(40);
  assert.equal(h.state.status,'Stopped.');assert.equal(h.state.speaking,false);
  assert.equal(h.requests[0][1].signal.aborted,true);
});

test('speech chunks preserve marked Hebrew and full graphemes at the 450-unit boundary',()=>{
  const fixtures=[
    ['א'.repeat(449),'שָׁ'],
    ['א'.repeat(448),'מִ֖'],
    ['a'.repeat(449),'😀'],
    ['a'.repeat(448),'👩‍🔬'],
    ['a'.repeat(448),'🇮🇱'],
    ['a'.repeat(449),'👍🏽'],
  ];
  for(const [prefix,cluster] of fixtures){
    const chunks=speechChunks([{text:prefix+cluster+'Z'}]);
    assert.equal(chunks.map(x=>x.text).join(''),prefix+cluster+'Z');
    assert.equal(chunks[0].text,prefix);
    assert.equal(chunks[1].text,cluster+'Z');
    for(const chunk of chunks){assert.ok(chunk.text.length<=450);assert.doesNotThrow(()=>speechInput(chunk));}
  }
});
test('older browser fallback retains Hebrew marks, emoji, and CRLF where segmentation is unavailable',()=>{
  const old=Intl.Segmenter;
  try{
    Intl.Segmenter=undefined;
    const text='א'.repeat(449)+'שָׁ👩‍🔬🇮🇱👍🏽';
    assert.deepEqual(speechChunks([{text}]).map(x=>x.text),['א'.repeat(449),'שָׁ👩‍🔬🇮🇱👍🏽']);
  }finally{Intl.Segmenter=old;}
});
test('a pathological single grapheme rejects the entire queue without sending partial text',()=>{
  const h=harness();
  assert.equal(h.controller.speak([{text:'Prior safe text'},{text:'ש'+'ָ'.repeat(450)}]),false);
  assert.match(h.state.status,/too many marks/);
  assert.equal(h.state.speaking,false);assert.equal(h.requests.length,0);
});
