import test from 'node:test';
import assert from 'node:assert/strict';
import {MAM_GATE_AUDIT} from '../public/torah-mam-gates-audit.js';
import {GATE_COMPARISON_SNAPSHOT as snapshot} from '../public/gate-comparison-snapshot.js';
import {GATE_ALPHABET,canonicalGateIdentity,describeGateComparison} from '../public/gate-comparison.js';

test('231 unordered IDs agree with both canonical companion conventions and reverse ordering',()=>{
  const ids=new Set(),numbers=new Set();let ordinal=0;
  for(let i=0;i<22;i++)for(let j=i+1;j<22;j++){
    const a=GATE_ALPHABET[i],b=GATE_ALPHABET[j],identity=canonicalGateIdentity(a,b);
    assert.deepEqual(identity,canonicalGateIdentity(b,a));
    assert.equal(identity.id,`gate-${i+1}-${j+1}`);
    assert.equal(identity.ivritPairId,`${a}-${b}`);
    assert.equal(identity.ivritIndex,ordinal++);
    assert.equal(identity.atlasNumber,ordinal);
    ids.add(identity.id);numbers.add(identity.atlasNumber);
  }
  assert.equal(ids.size,231);assert.equal(numbers.size,231);
  for(const a of GATE_ALPHABET)assert.equal(canonicalGateIdentity(a,a),null);
  assert.equal(canonicalGateIdentity('ך','ב'),null);
  assert.equal(describeGateComparison('a','ב'),null);
});

test('directional results reconcile all pinned distinct-letter corpus counts and QEC statuses separately',()=>{
  let qere=0,ketiv=0,approved=0,reserved=0,occurrences=0;
  for(let i=0;i<22;i++)for(let j=i+1;j<22;j++){
    const result=describeGateComparison(GATE_ALPHABET[i],GATE_ALPHABET[j]);
    const [forward,reverse]=result.directions;
    assert.deepEqual(forward.torah,{qere:MAM_GATE_AUDIT['Torah-qere'].counts[i][j],ketiv:MAM_GATE_AUDIT['Torah-ketiv'].counts[i][j]});
    assert.deepEqual(reverse.torah,{qere:MAM_GATE_AUDIT['Torah-qere'].counts[j][i],ketiv:MAM_GATE_AUDIT['Torah-ketiv'].counts[j][i]});
    for(const direction of result.directions){
      qere+=direction.torah.qere;ketiv+=direction.torah.ketiv;occurrences+=direction.ivrit.count;
      if(direction.qec.status==='approved'){
        approved++;assert.equal(direction.qec.executable,true);
        const witness=direction.qec.evidence;
        const program=snapshot.programs.find(row=>row.id===witness.programId);
        assert.equal(program.executedLetters[witness.gateIndex],direction.from);
        assert.equal(program.executedLetters[witness.gateIndex+1],direction.to);
      }else{
        reserved++;assert.equal(direction.qec.status,'reserved');assert.equal(direction.qec.executable,false);assert.equal(direction.qec.evidence,null);
      }
    }
  }
  assert.equal(qere,222460);
  assert.equal(ketiv,222455);
  assert.equal(approved,22);assert.equal(reserved,440);
  assert.equal(occurrences,snapshot.programs.reduce((total,row)=>total+row.occurrences.length,0));
});

test('trace records are within one program, non-circular and distinct; evidence is a finite sample',()=>{
  assert.equal(snapshot.programs.length,8);
  for(const program of snapshot.programs){
    const letters=[...program.executedLetters];
    assert.equal(program.steps,letters.length);
    const expected=[];
    for(let idx=0;idx<letters.length-1;idx++){
      if(letters[idx]!==letters[idx+1])expected.push({left:letters[idx],right:letters[idx+1],gate:`${letters[idx]}־${letters[idx+1]}`,startInstruction:idx,endInstruction:idx+1});
    }
    assert.deepEqual(program.occurrences,expected);
  }
  const ovo=describeGateComparison('ו','א');
  assert.equal(ovo.identity.id,'gate-1-6');
  assert.equal(ovo.directions[0].torah.qere,1110);
  assert.equal(ovo.directions[1].torah.qere,3053);
  assert.equal(ovo.directions[1].torah.ketiv,3054);
  assert.deepEqual(ovo.directions[0].ivrit.occurrences,[{programId:'or-seed-09',source:'אור',seed:9,fromStep:1,toStep:2}]);
  assert.equal(ovo.directions[0].qec.status,'approved');
  assert.equal(ovo.directions[1].ivrit.count,0);
  assert.equal(ovo.directions[1].qec.status,'reserved');
  // The abundant reverse textual direction does not become an approved rule.
  assert.ok(ovo.directions[1].torah.qere>ovo.directions[0].torah.qere);
});
