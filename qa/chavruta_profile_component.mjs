// Real React 18 component event regression; no browser/answer service.
// External dependencies installed only in a temporary test directory:
// pnpm add --save-exact react@18.3.1 react-test-renderer@18.3.1
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const testRoot=process.env.REACT_TEST_ROOT;
assert.ok(testRoot,'set REACT_TEST_ROOT to temporary React test dependency directory');
const root=process.cwd();
const require=createRequire(import.meta.url);
const viteRequire=createRequire(require.resolve('vite/package.json'));
const esbuild=viteRequire('esbuild');
const testRequire=createRequire(resolve(testRoot,'package.json'));
const React=testRequire('react');
const {create,act}=testRequire('react-test-renderer');
const componentPath='src/components/ChavrutaClassroom.jsx';
for(const [label,source] of [
  ['baseline',execFileSync('git',['show','HEAD:'+componentPath],{encoding:'utf8'})],
  ['candidate',readFileSync(componentPath,'utf8')],
]) {
  esbuild.buildSync({stdin:{contents:source,resolveDir:resolve(root,'src/components'),loader:'jsx'},bundle:true,
    external:['react','react/jsx-runtime'],jsx:'automatic',format:'esm',outfile:resolve(testRoot,label+'.mjs')});
  const Component=(await import(pathToFileURL(resolve(testRoot,label+'.mjs')))).default;
  const asks=[], confirmations=[];
  let accept=true, held=null;
  const win=new EventTarget();
  win.location={search:'?chavrutaMode=hebrew-classroom&chavrutaLesson=%2Fbet-track.html%23lesson-12&chavrutaSkill=Meet+Zayin'};
  win.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
  win.confirm=msg=>{confirmations.push(msg);return accept};
  globalThis.window=win;
  const doc=new EventTarget();doc.hidden=false;doc.getElementById=()=>({focus(){}});
  globalThis.document=doc;
  globalThis.requestAnimationFrame=callback=>{callback();return 0};
  globalThis.fetch=async (_url,opts)=>{
    const payload=JSON.parse(opts.body);asks.push(payload);
    if(payload.question==='Pending prior learner question') return await new Promise(resolve=>{held=resolve});
    return {ok:true,json:async()=>({answer:'Synthetic response '+asks.length})};
  };
  let tree;
  await act(async()=>{tree=create(React.createElement(Component));});
  const find=id=>tree.root.findByProps({id});
  const logs=()=>tree.root.findAllByProps({role:'log'});
  const aside=()=>tree.root.findAllByProps({'aria-label':'Current lesson'});
  const change=async(id,value)=>{await act(async()=>find(id).props.onChange({target:{value}}));};
  const ask=async()=>{await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}));};
  await change('grade-band','Adult / Teacher');
  await change('chavruta-question','Previous learner question');
  await ask();
  assert.equal(asks[0].profile.track,'Bet');
  assert.equal(logs().length,1);
  await change('chavruta-question','Unsent שָׁלוֹם draft');
  if(label==='baseline') {
    await change('track','Aleph');
    assert.equal(aside().length,1,'baseline still shows Bet lesson');
    assert.equal(logs().length,1,'baseline preserves old learner transcript');
    await ask();
    assert.equal(asks[1].history[0].content,'Previous learner question');
    assert.equal(asks[1].profile.track,'Aleph');
    console.log('BASELINE REPRODUCED: Bet lesson remains; old conversation sent with new Aleph track.');
  } else {
    accept=false;
    await change('track','Aleph');
    assert.equal(find('track').props.value,'Bet');
    assert.equal(logs().length,1);
    assert.equal(aside().length,1);
    assert.ok(confirmations.at(-1).includes('draft will stay'));
    accept=true;
    await change('track','Aleph');
    assert.equal(find('track').props.value,'Aleph');
    assert.equal(aside().length,0);
    assert.equal(logs().length,0);
    assert.equal(find('chavruta-question').props.value,'Unsent שָׁלוֹם draft');
    await change('grade-band','K-2');
    await change('current-skill','Aleph and Ayin');
    await ask();
    assert.deepEqual(asks[1].history,[]);
    assert.deepEqual(asks[1].profile,{gradeBand:'K-2',track:'Aleph',currentSkill:'Aleph and Ayin'});
    await change('chavruta-question','Pending prior learner question');
    let pending;
    await act(async()=>{pending=tree.root.findByType('form').props.onSubmit({preventDefault(){}});});
    assert.ok(held);
    assert.equal(find('chavruta-question').props.disabled,true);
    await change('grade-band','6-8');
    assert.equal(find('chavruta-question').props.disabled,false);
    assert.equal(find('chavruta-question').props.value,'Pending prior learner question');
    assert.equal(logs().length,0);
    await act(async()=>{held({ok:true,json:async()=>({answer:'STALE'})});await pending;});
    assert.equal(logs().length,0);
    await change('chavruta-question','Fresh learner question');await ask();
    assert.deepEqual(asks[3].history,[]);
    assert.equal(asks[3].profile.gradeBand,'6-8');
    await change('student-name','Different learner fixture');
    assert.equal(logs().length,0);
    assert.equal('displayName' in asks[3].profile,false);
    console.log('CANDIDATE PASS: decline preserves old session; accept clears lesson/history, keeps draft, aborts pending stale answer, new payload isolated.');
  }
  await act(async()=>tree.unmount());
}
