import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('public/noahide-parcha.js','utf8');

test('the global Chavruta header link receives the active Noahide study context',()=>{
  assert.match(source,/function chavrutaLink\(reference = ''\)/);
  assert.match(source,/new URLSearchParams\(\{chavrutaMode:'noahide-parcha', chavrutaQuestion:question\}\)/);
  assert.match(source,/a\[href\*="chavrutaMode=noahide-parcha"\], \.ln-navigation \.ln-chavruta/);
  assert.match(source,/updateStudyLinks\(\);/);
});

test('the Hebrew classroom guidance separates geresh from dagesh by position',()=>{
  const source=readFileSync('netlify/functions/chavruta.js','utf8');
  assert.match(source,/geresh, sometimes called a chupchik/);
  assert.match(source,/geresh \(׳\).*after a letter, as in צ׳; dagesh \(ּ\).*inside a letter, as in בּ/);
});
