import test from 'node:test';
import assert from 'node:assert/strict';
import { readLessonContext } from '../src/data/chavruta-navigation.js';

const read = (href,skill='Sample skill') => readLessonContext('?' + new URLSearchParams({chavrutaLesson:href,chavrutaSkill:skill}));
test('clean and explicit paths return exactly the same bounded canonical lesson context',()=>{
  for(const [track,total] of [['aleph',40],['bet',36],['gimel',36]]) for(const lesson of [1,total]){
    const clean=read('/'+track+'-track#lesson-'+lesson);
    const explicit=read('/'+track+'-track.html#lesson-'+lesson);
    assert.deepEqual(clean,explicit);
    assert.equal(clean.lesson,lesson);
    assert.equal(clean.lessonHref,'/'+track+'-track.html#lesson-'+lesson);
    assert.equal(clean.currentSkill,'Sample skill');
    assert.equal(clean.track,track[0].toUpperCase()+track.slice(1));
  }
});
test('only exact internal track aliases and known lesson numbers qualify',()=>{
  for(const path of ['https://evil.test/aleph-track#lesson-1','//evil.test/aleph-track#lesson-1','/other/aleph-track#lesson-1','/aleph-track/#lesson-1','/aleph-track.xhtml#lesson-1','/aleph-track?private=1#lesson-1','/aleph-track#lesson-41','/bet-track#lesson-37','/gimel-track.html#lesson-37','/aleph-track#lesson-0','/aleph-track#lesson-01','/aleph-track#lesson-1#extra','/Aleph-track#lesson-1'])assert.deepEqual(read(path),{},path);
  assert.equal(read('/aleph-track#lesson-1','A'.repeat(300)).currentSkill.length,160);
});
