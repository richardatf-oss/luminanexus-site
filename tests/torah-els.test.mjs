import test from 'node:test';
import assert from 'node:assert/strict';
import {poissonUpper,elsPlan,scanElsHypothesis} from '../public/torah-els.js';

const verse=(letters,ref='Fixture 1:1')=>({letters,text:letters,ref,source:{title:'Synthetic fixture'}});
test('direction-specific positions, opportunities and counts',()=>{
  const rows=[verse('אבגדה')],plan=elsPlan(rows,'אג',2,'both');
  assert.deepEqual(plan.hypotheses,[{skip:2,direction:'forward'},{skip:2,direction:'backward'}]);
  const [forward,backward]=plan.hypotheses.map(h=>scanElsHypothesis(rows,'אג',h,plan.phraseProb));
  assert.equal(forward.matches,1);assert.equal(backward.matches,0);
  assert.equal(forward.opportunities,3);assert.equal(backward.opportunities,3);
  assert.deepEqual(forward.shown[0].positions,[1,3]);
  assert.deepEqual(scanElsHypothesis(rows,'גא',plan.hypotheses[1],plan.phraseProb).shown[0].positions,[3,1]);
  assert.deepEqual(elsPlan(rows,'אג',2,'backward').hypotheses,[{skip:2,direction:'backward'}]);
});
test('no crossings of verses; impossible skip is not a hypothesis, final cap is exact',()=>{
  const rows=[verse('אב'),verse('גדה')];
  assert.equal(elsPlan(rows,'אג',100,'both').maxSkip,2);
  assert.equal(scanElsHypothesis(rows,'אג',{skip:2,direction:'forward'},.04).matches,0);
  assert.equal(elsPlan(rows,'אבגד',100,'both').hypotheses.length,0);
  const r=scanElsHypothesis([verse('א'.repeat(150))],'אא',{skip:2,direction:'forward'},1,3);
  assert.equal(r.matches,148);assert.equal(r.shown.length,3);
  assert.equal(scanElsHypothesis([verse('אאא')],'אא',{skip:2,direction:'backward'},1).matches,1);
});
test('stable upper-tail values against scipy.stats.poisson.sf(k-1,lambda), SciPy 1.17.0',()=>{
  const cases=[[1,1e-12,9.999999999995026e-13],[20,1,1.5875276010732616e-19],[100,100,.5132987982791487],[1000,1000,.5042052441802155],[1001,1000,.491590632831494],[1100,1000,.0009626304058665587],[1200,1000,4.684203855872292e-10],[1500,1000,3.1520793370541912e-49],[10000,10000,.5013298083399552],[100000,100000,.5004205221103651],[101000,100000,.0007998010415545408],[110000,100000,7.423770475719507e-213],[1000000,1000000,.5001329807608725],[1001000,1000000,.1587762191377736]];
  for(const [k,l,expected] of cases)assert.ok(Math.abs(poissonUpper(k,l)/expected-1)<1e-8,`k=${k}, lambda=${l}: ${poissonUpper(k,l)} vs ${expected}`);
  assert.equal(poissonUpper(0,1000),1);assert.equal(poissonUpper(2,0),0);
  assert.throws(()=>poissonUpper(1,-1));assert.throws(()=>poissonUpper(1.5,1));
});
