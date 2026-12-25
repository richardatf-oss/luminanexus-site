import test from "node:test";
import assert from "node:assert/strict";
import { createDictationController, appendDictation } from "../src/data/speech-recognition.js";
function fixture(timeoutMs=30000){
 const instances=[],states=[],finals=[];
 class Recognition {
  constructor(){instances.push(this);}
  start(){this.started=true;this.onstart?.();}
  stop(){this.stopped=true;}
  abort(){this.aborted=true;}
  result(...pairs){this.onresult?.({results:pairs.map(([transcript,isFinal])=>Object.assign([{transcript}],{isFinal}))});}
  end(){this.onend?.();}
 }
 const controller=createDictationController({Recognition,onState:s=>states.push(s),onFinal:t=>finals.push(t),timeoutMs});
 return {controller,instances,states,finals};
}
test("requires an explicit start, selects Hebrew or English and commits final text only once on end",()=>{
 const {controller,instances,states,finals}=fixture();
 assert.equal(instances.length,0);assert.equal(controller.start("he-IL"),true);
 const r=instances[0];assert.equal(r.lang,"he-IL");assert.equal(r.continuous,false);
 assert.equal(controller.start("en-US"),false);
 r.result(["שָׁלוֹם",false]);assert.equal(finals.length,0);assert.equal(states.at(-1).interim,"שָׁלוֹם");
 r.result(["שלום",true],[" חבר",false]);r.result(["שלום",true],["חבר",true]);
 controller.stop();assert.equal(r.stopped,true);assert.equal(finals.length,0);r.end();r.end();
 assert.deepEqual(finals,["שלום חבר"]);assert.equal(controller.isListening(),false);
});
test("cancellation discards partials and stale events cannot alter a new session",()=>{
 const {controller,instances,finals}=fixture();
 controller.start("en-US");const old=instances[0];old.result(["old text",true]);controller.cancel();assert.ok(old.aborted);
 controller.start("he-IL");const fresh=instances[1];old.end();old.result(["late",true]);old.onerror({error:"network"});
 assert.equal(controller.isListening(),true);fresh.result(["אור",true]);fresh.end();assert.deepEqual(finals,["אור"]);
});
test("browser permission, service, silence, and network errors retain the typed question",()=>{
 for(const error of ["not-allowed","service-not-allowed","no-speech","network","audio-capture","language-not-supported"]){
  const {controller,instances,states,finals}=fixture();controller.start("en-US");const r=instances[0];r.result(["partial",false]);r.onerror({error});r.end();
  assert.equal(controller.isListening(),false);assert.deepEqual(finals,[]);assert.ok(states.at(-1).status);
 }
});
test("unsupported browser and invalid language never start a mic",()=>{
 const missing=createDictationController();assert.equal(missing.supported,false);assert.equal(missing.start("en-US"),false);
 const {controller,instances}=fixture();assert.equal(controller.start("xx"),false);assert.equal(instances.length,0);
});
test("bounded session timeout stops the microphone and ignores late finals",async()=>{
 const {controller,instances,states,finals}=fixture(5);controller.start("en-US");const r=instances[0];await new Promise(r=>setTimeout(r,20));assert.ok(r.aborted);assert.equal(controller.isListening(),false);r.result(["late",true]);r.end();assert.deepEqual(finals,[]);assert.match(states.at(-1).status,/timed out/);
});
test("append speech without replacing draft and cap to the existing question limit",()=>{
 assert.equal(appendDictation("Study Genesis","1:1"),"Study Genesis 1:1");
 assert.equal(appendDictation("שלום ","עולם"),"שלום עולם");
 assert.equal(appendDictation("A".repeat(1199),"extra").length,1200);
 assert.equal(appendDictation("draft",""),"draft");
});
