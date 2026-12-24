// Generate a read-only, pinned evidence adapter from built companion repositories.
// Usage: node scripts/generate-gate-comparison.mjs <built-IvritCode-checkout> <QEC-checkout>
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const [ivritPath,qecPath]=process.argv.slice(2).map(p=>resolve(p));
assert.ok(ivritPath&&qecPath,'Provide both companion checkouts');
const git=(p,...args)=>execFileSync('git',['-C',p,...args],{encoding:'utf8'}).trimEnd();
const ivritHead='118fa8e14fe6d8a96426c345a7f08368979dc11c';
const qecHead='d278ff99789797336fce2b76ac17f7e764391920';
assert.equal(git(ivritPath,'rev-parse','HEAD'),ivritHead,'Unexpected IvritCode base; review/update generator before regenerating');
assert.equal(git(qecPath,'rev-parse','HEAD'),qecHead,'Unexpected QEC base; review/update generator before regenerating');
// Reject source changes to any package used to generate this evidence.
assert.equal(git(ivritPath,'status','--porcelain','--','packages/analysis','packages/core','packages/unicode','packages/gates-231','packages/qec-spec'),'','IvritCode evidence packages must match the pinned source');
const rulePath='specifications/qec-gate-rules-v0.1.json';
assert.equal(git(qecPath,'status','--porcelain','--',rulePath),'','QEC rule profile must match the pinned source');
const registryPath='packages/gates-231/src/registry.json';
const registryText=readFileSync(resolve(ivritPath,registryPath),'utf8');
const ruleText=readFileSync(resolve(qecPath,rulePath),'utf8');
const registry=JSON.parse(registryText), ruleProfile=JSON.parse(ruleText);
const sha256=text=>createHash('sha256').update(text).digest('hex');
const {HEBREW_LETTERS,executeProgram,createNumericSeed}=await import(pathToFileURL(resolve(ivritPath,'packages/core/dist/index.js')));
const {analyzeGates}=await import(pathToFileURL(resolve(ivritPath,'packages/analysis/dist/index.js')));
const {GATE_PAIRS,computeGateChecksum}=await import(pathToFileURL(resolve(ivritPath,'packages/gates-231/dist/index.js')));
assert.equal(computeGateChecksum(GATE_PAIRS),registry.checksum);
assert.deepEqual(GATE_PAIRS,registry.pairs);
assert.equal(ruleProfile.alphabet,HEBREW_LETTERS.join(''));
assert.equal(registry.pairs.length,231);
let expectedIndex=0;
for(let a=0;a<22;a++)for(let b=a+1;b<22;b++){
  assert.deepEqual(registry.pairs[expectedIndex],{id:HEBREW_LETTERS[a]+'-'+HEBREW_LETTERS[b],left:HEBREW_LETTERS[a],right:HEBREW_LETTERS[b],index:expectedIndex++});
}
const programs=ruleProfile.evidencePrograms.map(({id,source,normalizedProgram,seed,profile})=>{
  // A separate local classical IvritCode VM run on each QEC-declared program.
  const result=executeProgram(source,{initialState:createNumericSeed(seed),deterministicSeed:seed,trace:'summary',maxSteps:1024});
  const executedLetters=result.trace.map(row=>row.instruction.letter);
  assert.equal(result.context.engineVersion,'1.0.0');
  assert.equal(executedLetters.join(''),normalizedProgram);
  assert.equal(result.stepsExecuted,executedLetters.length);
  const analysis=analyzeGates(executedLetters,{directed:true,circular:false,includeRepeatedLetters:false});
  return {id,source,seed,profile,executedLetters:executedLetters.join(''),steps:result.stepsExecuted,occurrences:analysis.occurrences};
});
const explicitDirections={};
for(const rule of ruleProfile.rules){
  const [a,b]=rule.letters.map(l=>HEBREW_LETTERS.indexOf(l)+1);
  assert.ok(a>0&&a<b);
  assert.equal(rule.id,`gate-${a}-${b}`);
  for(const direction of rule.directions){
    const key=`${direction.from}→${direction.to}`;
    assert.ok(!explicitDirections[key]);
    assert.equal(direction.executable,direction.status==='approved');
    if(direction.evidence){
      const program=programs.find(item=>item.id===direction.evidence.programId);
      assert.ok(program);
      assert.equal(program.executedLetters[direction.evidence.gateIndex],direction.from);
      assert.equal(program.executedLetters[direction.evidence.gateIndex+1],direction.to);
    }else assert.notEqual(direction.status,'approved');
    explicitDirections[key]={status:direction.status,executable:direction.executable,composition:direction.composition,evidence:direction.evidence};
  }
}
const snapshot={
  schema:'lumina-gate-comparison-0.1',
  alphabet:ruleProfile.alphabet,
  ivrit:{commit:ivritHead,engine:'1.0.0',registryChecksum:registry.checksum,registrySha256:sha256(registryText),method:'Seeded classical VM summary trace; analyzeGates directed, non-circular, distinct adjacent executed letters; separate runs never concatenated.'},
  qec:{commit:qecHead,profile:ruleProfile.id,profileSha256:sha256(ruleText),defaultRule:ruleProfile.defaultRule,explicitDirections},
  programs
};
const output=new URL('../public/gate-comparison-snapshot.js',import.meta.url);
writeFileSync(output,'// Derived from pinned MIT-licensed IvritCode and QuantumEtzChaim repositories. See scripts/generate-gate-comparison.mjs.\nexport const GATE_COMPARISON_SNAPSHOT = '+JSON.stringify(snapshot,null,2)+';\n');
console.log(`Verified ${registry.pairs.length} canonical pairs; ${programs.length} separate local IvritCode runs; ${Object.values(explicitDirections).filter(d=>d.status==='approved').length} QEC-approved directions.`);
