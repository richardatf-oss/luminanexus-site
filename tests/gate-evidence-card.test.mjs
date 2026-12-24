import test from 'node:test';
import assert from 'node:assert/strict';
import {GATE_ALPHABET,canonicalGateIdentity} from '../public/gate-links.js';
import {describeGateComparison} from '../public/gate-comparison.js';
import {MAM_GATE_AUDIT} from '../public/torah-mam-gates-audit.js';
import {GATE_COMPARISON_SNAPSHOT as snapshot} from '../public/gate-comparison-snapshot.js';
import {createGateEvidenceCard,serializeGateEvidenceCard,formatGateStudyCard,gateEvidenceDownload,GATE_EVIDENCE_CARD_SCHEMA} from '../public/gate-evidence-card.js';

test('all 231 identities export deterministic, direction-scoped cards with both evidence directions',()=>{
  let count=0;
  for(let a=0;a<22;a++)for(let b=a+1;b<22;b++){
    const left=GATE_ALPHABET[a],right=GATE_ALPHABET[b],comparison=describeGateComparison(left,right);
    for(const focus of ['forward','reverse']){
      const card=createGateEvidenceCard(left,right,focus);
      assert.equal(card.schema,GATE_EVIDENCE_CARD_SCHEMA);
      assert.deepEqual(card.identity,canonicalGateIdentity(left,right));
      assert.equal(card.selectedDirection.from,focus==='forward'?left:right);
      assert.equal(card.selectedDirection.to,focus==='forward'?right:left);
      assert.equal(card.selectedDirection.focus,focus);
      assert.equal(serializeGateEvidenceCard(card),serializeGateEvidenceCard(createGateEvidenceCard(right,left,focus)));
      const {torahText:torah,ivritCode:ivrit,qec}=card.evidenceClasses;
      assert.equal(torah.evidenceClass,'observed-pinned-torah-adjacency');
      assert.equal(ivrit.evidenceClass,'sampled-local-classical-executed-instruction-adjacency');
      assert.equal(qec.evidenceClass,'pinned-symbolic-directional-rule-status');
      assert.equal(torah.corpusSha256,comparison.source.torah.corpusSha256);
      assert.equal(torah.sourceCommit,comparison.source.torah.pin);
      for(const projection of torah.projections){
        assert.deepEqual(projection.corpusStats,MAM_GATE_AUDIT[projection.dataset].stats);
        assert.deepEqual(projection.directions,comparison.directions.map(row=>({from:row.from,to:row.to,count:row.torah[projection.projection]})));
      }
      assert.deepEqual(ivrit.directions,comparison.directions.map(row=>({from:row.from,to:row.to,count:row.ivrit.count,witnesses:row.ivrit.occurrences})));
      assert.deepEqual(qec.directions,comparison.directions.map(row=>({from:row.from,to:row.to,status:row.qec.status,executable:row.qec.executable,composition:row.qec.composition,witness:row.qec.evidence})));
      assert.equal(ivrit.sampleRunCount,8);
      assert.equal(ivrit.registrySha256,comparison.source.ivrit.registrySha256);
      assert.equal(qec.profileSha256,snapshot.qec.profileSha256);
      assert.equal(card.researchContext.localStudyRoutes.gateAtlas,`/231-gates.html?gate=${card.identity.id}#gate-comparison`);
      assert.equal(gateEvidenceDownload(card,'json').filename,`${card.identity.id}-${focus}-evidence.json`);
      const text=gateEvidenceDownload(card,'text');
      assert.equal(text.filename,`${card.identity.id}-${focus}-evidence.txt`);
      assert.match(text.text,/TORAH TEXT — observed pinned text adjacency/u);
      assert.match(text.text,/IVRITCODE — sampled local classical instruction trace/u);
      assert.match(text.text,/QEC — pinned symbolic directional rule status/u);
      assert.ok(text.text.includes(`Selected study direction: ${card.selectedDirection.orderedPair}`));
      assert.ok(text.text.includes(torah.corpusSha256)&&text.text.includes(qec.profileSha256));
      assert.ok(!serializeGateEvidenceCard(card).includes('undefined'));
      count++;
    }
  }
  assert.equal(count,462);
});
test('example direction witnesses, projections and QEC approval remain independent',()=>{
  const card=createGateEvidenceCard('א','ו','reverse');
  const {torahText:torah,ivritCode:ivrit,qec}=card.evidenceClasses;
  assert.equal(card.identity.id,'gate-1-6');
  assert.deepEqual(card.selectedDirection,{focus:'reverse',from:'ו',to:'א',orderedPair:'ו→א'});
  assert.deepEqual(torah.projections.map(projection=>projection.directions.map(row=>row.count)),[[1110,3053],[1110,3054]]);
  assert.deepEqual(ivrit.directions.map(row=>row.count),[1,0]);
  assert.equal(ivrit.directions[0].witnesses[0].programId,'or-seed-09');
  assert.deepEqual(qec.directions.map(row=>row.status),['approved','reserved']);
  assert.equal(qec.directions[1].witness,null);
  assert.equal(qec.directions[1].executable,false);
  assert.match(formatGateStudyCard(card),/ו→א: 3053/u);
  assert.match(formatGateStudyCard(card),/ו→א: 3054/u);
  assert.match(formatGateStudyCard(card),/Rule witness: or-seed-09/u);
  assert.match(formatGateStudyCard(card),/No cited approved directional rule/u);
  const before=serializeGateEvidenceCard(createGateEvidenceCard('א','ו','reverse'));
  card.evidenceClasses.ivritCode.directions[0].witnesses[0].seed=-1;
  card.evidenceClasses.qec.directions[0].witness.gateIndex=-1;
  assert.equal(serializeGateEvidenceCard(createGateEvidenceCard('א','ו','reverse')),before);
});
test('invalid pair, direction or format cannot create an evidence download',()=>{
  for(const [a,b] of [['א','א'],['ך','א'],['bad','ו']])assert.throws(()=>createGateEvidenceCard(a,b));
  assert.throws(()=>createGateEvidenceCard('א','ו','random'));
  assert.throws(()=>gateEvidenceDownload(createGateEvidenceCard('א','ו'),'html'));
});
