import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const origin='https://luminanexus.org';
const listeners=new Map();
const shell=new Response('Offline shell');
runInNewContext(readFileSync('public/app-sw.js','utf8'),{
  self:{location:{origin},addEventListener:(name,fn)=>listeners.set(name,fn)},
  URL,Response,Set,Error,
  fetch:async()=>{throw new Error('Offline');},
  caches:{open:async()=>({match:async name=>name==='/offline-app.html'?shell:undefined})},
});
function dispatch(url,{method='GET',mode='navigate',auth=false}={}){
  let response;
  listeners.get('fetch')({request:{method,mode,url:new URL(url,origin).href,headers:new Headers(auth?{authorization:'Bearer example'}:{})},respondWith:p=>{response=p;}});
  return response;
}
test('explicit and clean public routes receive the same offline-only response',async()=>{
  for(const path of ['/','/index.html','/install-app.html','/install-app','/noahide-parcha.html','/noahide-parcha','/study.html','/study','/hidden-threads.html','/hidden-threads']){
    const response=dispatch(path);
    assert.ok(response,`${path} should be intercepted`);
    assert.equal(await response,shell,path);
  }
});
test('clean aliases do not expand cache or interception to unknown and private requests',()=>{
  for(const path of ['/study?private=1','/study/other','/study/','/unknown','/chavruta','/.netlify/functions/chavruta','/download.zip','https://www.sefaria.org/study'])assert.equal(dispatch(path),undefined,path);
  for(const options of [{method:'POST'},{mode:'cors'},{auth:true}])assert.equal(dispatch('/study',options),undefined,JSON.stringify(options));
});
