import test from 'node:test';
import assert from 'node:assert/strict';
import { studyProfileChange } from '../src/data/study-profile-context.js';
import { createStudyRequestSlot } from '../src/data/chavruta-request.js';
const previous = Object.freeze({displayName:'A fixture',gradeBand:'Adult / Teacher',track:'Bet',currentSkill:'Meet Zayin'});
test('changing learner preferences identifies a fresh context and a stale linked lesson', () => {
  for (const [field,value,clearLesson] of [
    ['displayName','Another fixture',false],
    ['gradeBand','K-2',false],
    ['track','Aleph',true],
    ['currentSkill','Aleph and Ayin',true],
  ]) {
    const change=studyProfileChange(previous,field,value,{hasConversation:true});
    assert.equal(change.changed,true);
    assert.equal(change.confirmReset,true);
    assert.equal(change.clearLesson,clearLesson);
    assert.notEqual(change.profile,previous);
    assert.equal(change.profile[field],value);
    assert.deepEqual(Object.keys(change.profile),Object.keys(previous));
  }
});
test('changing an active request context demands confirmation, and invalidates its owned slot on acceptance', () => {
  const slot=createStudyRequestSlot();
  const stale=slot.begin();
  const change=studyProfileChange(previous,'gradeBand','6-8',{loading:true});
  assert.equal(change.confirmReset,true);
  // The component cancels the previous slot only after confirmation.
  assert.equal(slot.owns(stale),true);
  slot.cancel();
  assert.equal(stale.signal.aborted,true);
  assert.equal(slot.owns(stale),false);
  const fresh=slot.begin();
  assert.equal(slot.owns(fresh),true);
  assert.equal(slot.finish(stale),false);
  assert.equal(slot.owns(fresh),true);
});
test('unchanged values do not interrupt a session; new empty study does not prompt', () => {
  assert.deepEqual(studyProfileChange(previous,'track','Bet',{loading:true}),{
    changed:false,profile:previous,confirmReset:false,clearLesson:false
  });
  assert.equal(studyProfileChange(previous,'other','value').changed,false);
  assert.equal(studyProfileChange(previous,'track','Aleph').confirmReset,false);
  assert.equal(studyProfileChange(previous,'track','Aleph').clearLesson,true);
});
