import test from 'node:test';
import assert from 'node:assert/strict';
import { MAM_GATE_AUDIT } from '../public/torah-mam-gates-audit.js';
test('four pinned matrices, 231 pair counts plus diagonal; eligible totals reconcile',()=>{
  const expected={'Torah-qere':224824,'Torah-ketiv':224825,'Tanakh-qere':891249,'Tanakh-ketiv':891454};
  assert.deepEqual(Object.keys(MAM_GATE_AUDIT),Object.keys(expected));
  for(const [key,{stats,counts}] of Object.entries(MAM_GATE_AUDIT)){
    assert.equal(counts.length,22);assert.ok(counts.every(r=>r.length===22&&r.every(x=>Number.isSafeInteger(x)&&x>=0)));
    const total=counts.flat().reduce((a,b)=>a+b,0),diagonal=counts.reduce((n,r,i)=>n+r[i],0);
    assert.equal(total,expected[key]);assert.equal(total,stats.eligible_transitions);
    assert.equal(diagonal,stats.repeated_letter_transitions);assert.equal(total-diagonal,stats.distinct_pair_transitions);
    assert.equal(stats.independent_recount,'PASS');
  }
});
