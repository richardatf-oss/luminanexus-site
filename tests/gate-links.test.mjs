import test from 'node:test';
import assert from 'node:assert/strict';
import {GATE_ALPHABET,canonicalGateIdentity,parseCanonicalGateId,readGateLink,gateAtlasHref,gateAuditHref,PINNED_GATE_DATASETS} from '../public/gate-links.js';
import {GATE_COMPARISON_SNAPSHOT} from '../public/gate-comparison-snapshot.js';
import {describeGateComparison} from '../public/gate-comparison.js';

test('all 231 canonical gate identities round-trip through order-independent share links',()=>{
  assert.equal(GATE_ALPHABET.join(''),GATE_COMPARISON_SNAPSHOT.alphabet);
  let count=0;
  for(let a=0;a<22;a++)for(let b=a+1;b<22;b++){
    const left=GATE_ALPHABET[a],right=GATE_ALPHABET[b],pair=canonicalGateIdentity(left,right);
    assert.equal(pair.atlasNumber,++count);
    assert.deepEqual(parseCanonicalGateId(pair.id),pair);
    const route=gateAtlasHref(right,left);
    assert.equal(route,gateAtlasHref(left,right));
    const url=new URL(route,'https://luminanexus.org');
    assert.equal(url.pathname,'/231-gates.html');assert.equal(url.hash,'#gate-comparison');
    assert.deepEqual(readGateLink(url.search),{status:'valid',identity:pair});
    for(const dataset of PINNED_GATE_DATASETS){
      const audit=new URL(gateAuditHref(right,left,dataset),'https://luminanexus.org');
      assert.equal(audit.pathname,'/torah-engine.html');assert.equal(audit.hash,'#gates');
      assert.deepEqual(readGateLink(audit.search,{withDataset:true}),{status:'valid',identity:pair,dataset});
    }
  }
  assert.equal(count,231);
});
test('fail closed on invalid, repeated, future, duplicate or noncanonical link inputs',()=>{
  for(const value of ['', '1', 'gate-0-6','gate-1-23','gate-1-1','gate-6-1','gate-01-6','gate-1-06','GATE-1-6','gate-1-6\n','gate-1-6x','gate-1-6<script>','gate-א-ו','gate-１-６']){
    assert.equal(parseCanonicalGateId(value),null);
    assert.deepEqual(readGateLink('?gate='+encodeURIComponent(value)),{status:'invalid'});
  }
  assert.deepEqual(readGateLink('?gate=gate-1-6&gate=gate-1-6'),{status:'invalid'});
  assert.deepEqual(readGateLink('?foo=gate-1-6'),{status:'none'});
  assert.equal(gateAtlasHref('א','א'),null);
  assert.equal(gateAuditHref('א','ו','live'),null);
  assert.deepEqual(readGateLink('?gate=gate-1-6&gateDataset=live',{withDataset:true}),{status:'invalid'});
  assert.deepEqual(readGateLink('?gate=gate-1-6&gateDataset=Torah-qere&gateDataset=Torah-ketiv',{withDataset:true}),{status:'invalid'});
  assert.deepEqual(readGateLink('?gateDataset=Torah-qere',{withDataset:true}),{status:'none'});
});
test('pinned source return is exact and preserves distinct projection counts, not user data',()=>{
  const pair=describeGateComparison('ו','א');
  assert.equal(pair.directions[0].torah.qere,1110);
  assert.equal(pair.directions[1].torah.qere,3053);
  assert.equal(pair.directions[1].torah.ketiv,3054);
  assert.equal(gateAuditHref('א','ו','Torah-ketiv'),'/torah-engine.html?gate=gate-1-6&gateDataset=Torah-ketiv#gates');
  assert.deepEqual(readGateLink('?gate=gate-1-6',{withDataset:true}),{status:'valid',identity:pair.identity,dataset:'Torah-qere'});
});
