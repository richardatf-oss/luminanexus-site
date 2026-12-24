import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudyRequestSlot, fetchStudyAnswer } from '../src/data/chavruta-request.js';

test('superseded request has no ownership of a new context or request', async () => {
  const slot = createStudyRequestSlot();
  const old = slot.begin();
  assert.equal(slot.begin(), null);
  let release;
  const pending = fetchStudyAnswer({ question: 'Genesis 47:28' }, { controller: old, fetcher: () => new Promise(r => {release = r;}) });
  slot.cancel();
  const next = slot.begin();
  assert.equal(old.signal.aborted, true);
  await assert.rejects(pending, /cancelled/);
  release(Response.json({answer: 'old response'}));
  assert.equal(slot.owns(old), false);
  assert.equal(slot.finish(old), false);
  assert.equal(slot.owns(next), true);
  assert.equal(slot.finish(next), true);
});

test('network failure, malformed response and non-string answer fail without raw HTML', async () => {
  const run = fetcher => fetchStudyAnswer({}, {controller:new AbortController(),fetcher});
  await assert.rejects(run(async()=>{throw Error('private details');}), /Check your connection/);
  await assert.rejects(run(async()=>new Response('<html>proxy internal detail</html>',{status:502})), /unreadable response/);
  await assert.rejects(run(async()=>Response.json({answer:{bad:true}})), /no answer text/);
  await assert.rejects(run(async()=>Response.json({error:'Weekly calendar temporarily unavailable'},{status:503})), /Weekly calendar temporarily unavailable/);
  assert.equal(await run(async()=>Response.json({answer:'Study answer'})), 'Study answer');
});

test('timeout aborts even a transport that ignores cancellation and permits a retry', async () => {
  const slot = createStudyRequestSlot();
  const request = slot.begin();
  await assert.rejects(fetchStudyAnswer({}, {controller:request,timeoutMs:5,fetcher:()=>new Promise(()=>{})}), /too long.*question is still here/);
  assert.equal(request.signal.aborted, true);
  assert.equal(slot.finish(request), true);
  assert.equal(await fetchStudyAnswer({}, {controller:slot.begin(),fetcher:async()=>Response.json({answer:'Retry worked'})}), 'Retry worked');
});
