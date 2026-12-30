import test from 'node:test';
import assert from 'node:assert/strict';
import { handler, resolveStudyReference, validateStudyRequest } from '../netlify/functions/chavruta.js';
test('accepts a bounded question without requiring a name',()=>assert.equal(validateStudyRequest({question:'Help me review Mem.'}),null));
test('rejects oversized questions and malformed profile fields',()=>{
 for(const body of [{question:'x'.repeat(1201)},{question:42},{question:'x',profile:null},{question:'x',profile:{name:[]}},{question:'x',profile:{track:'Other'}},{question:'x',profile:{currentSkill:'x'.repeat(201)}}]) assert.ok(validateStudyRequest(body));
});
test('accepts a short paired study history and rejects malformed or oversized turns',()=>{
 const pair=[{role:'user',content:'What does בָּא mean?'},{role:'assistant',content:'It means came.'}];
 assert.equal(validateStudyRequest({question:'Can you show me another example?',history:pair}),null);
 for(const history of [
  [{role:'assistant',content:'Start with an answer.'}],
  [{role:'user',content:'Question without a response'}],
  [{role:'user',content:'First'},{role:'user',content:'Second'}],
  [{role:'user',content:'x'.repeat(1201)},{role:'assistant',content:'Answer'}],
  Array.from({length:10},(_,index)=>({role:index%2?'assistant':'user',content:'turn'})),
 ]) assert.ok(validateStudyRequest({question:'Follow up',history}));
});
test('source-based follow-ups keep the last cited passage unless the student names another',()=>{
 const history=[{role:'user',content:'Study Genesis 36:20-43 with me.'},{role:'assistant',content:'Let us compare the three lists.'}];
 assert.equal(resolveStudyReference('What do verses 31-39 list?',history),'Genesis 36:20-43');
 assert.equal(resolveStudyReference('Now study Exodus 3:1-6.',history),'Exodus 3:1-6');
 assert.equal(resolveStudyReference('What is the next step?',[]),'');
 const later=[...history,{role:'user',content:'What does that mean?'},{role:'assistant',content:'It describes the three lists.'}];
 assert.equal(resolveStudyReference('Explain the last one.',later),'Genesis 36:20-43');
 assert.equal(resolveStudyReference('New topic: how do I read Hebrew?',later),'');
 assert.equal(resolveStudyReference('Study Isaiah 27:1.',later),'Isaiah 27:1');
});
test('the answer request includes recent turns before the new follow-up',async t=>{
 const previousKey=process.env.OPENAI_API_KEY;
 const previousFetch=globalThis.fetch;
 process.env.OPENAI_API_KEY='test-key';
 let sent;
 globalThis.fetch=async (_url,options)=>{
  sent=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:'Try reading the next example.'}}]})};
 };
 t.after(()=>{
  if(previousKey===undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=previousKey;
  globalThis.fetch=previousFetch;
 });
 const history=[{role:'user',content:'What does בָּא mean?'},{role:'assistant',content:'It means came.'}];
 const result=await handler({httpMethod:'POST',body:JSON.stringify({question:'Show another example.',history})});
 assert.equal(result.statusCode,200);
 assert.equal(sent.store,false);
 assert.deepEqual(sent.messages.slice(1),[
  ...history,
  {role:'user',content:'Show another example.'},
 ]);
});
test('Source Library fetches the cited Torah text and labels that evidence narrowly',async t=>{
 const previousKey=process.env.OPENAI_API_KEY;
 const previousFetch=globalThis.fetch;
 process.env.OPENAI_API_KEY='test-key';
 let sent;
 let fetchedSource=false;
 globalThis.fetch=async (url,options)=>{
  if(url.includes('/api/v3/texts/')){
   fetchedSource=true;
   return {ok:true,json:async()=>({ref:'Genesis 1:1',indexTitle:'Genesis',sections:['1','1'],toSections:['1','1'],isSpanning:false,warnings:[],versions:[
    {language:'he',text:['בְּרֵאשִׁית']},{language:'en',text:['In the beginning']},
   ]})};
  }
  sent=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:'**Hebrew word (optional):** בְּרֵאשִׁית'}}]})};
 };
 t.after(()=>{
  if(previousKey===undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=previousKey;
  globalThis.fetch=previousFetch;
 });
 const result=await handler({httpMethod:'POST',body:JSON.stringify({mode:'source-library',question:'Study Genesis 1:1 and explain the opening phrase.'})});
 assert.equal(result.statusCode,200);
 assert.equal(fetchedSource,true);
 assert.match(sent.messages[0].content,/Selected Tanakh passage text fetched from Sefaria/);
 assert.match(sent.messages[0].content,/This verifies the biblical passage text only, not a commentary/);
 assert.match(JSON.parse(result.body).answer,/בְּרֵאשִׁית/);
});
test('placement and teacher-planning modes give distinct, useful guidance',async t=>{
 const previousKey=process.env.OPENAI_API_KEY;
 const previousFetch=globalThis.fetch;
 process.env.OPENAI_API_KEY='test-key';
 const prompts=[];
 globalThis.fetch=async (_url,options)=>{
  prompts.push(JSON.parse(options.body).messages[0].content);
  return {ok:true,status:200,json:async()=>({choices:[{message:{content:'One practical next step.'}}]})};
 };
 t.after(()=>{
  if(previousKey===undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY=previousKey;
  globalThis.fetch=previousFetch;
 });
 for(const mode of ['track-placement','teacher-planning']) {
  const result=await handler({httpMethod:'POST',body:JSON.stringify({mode,question:'Help me get started.'})});
  assert.equal(result.statusCode,200);
 }
 assert.match(prompts[0],/Ask one brief, concrete demonstration at a time/);
 assert.match(prompts[0],/provisional recommendation/);
 assert.match(prompts[1],/learning goal, time and materials, teacher model/);
 assert.match(prompts[1],/observable and non-shaming/);
});
test('malformed JSON is a client error before any upstream call',async()=>{
 const result=await handler({httpMethod:'POST',body:'{'});assert.equal(result.statusCode,400);
});
