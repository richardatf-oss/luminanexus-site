import test from 'node:test';
import assert from 'node:assert/strict';
import {letters,finals,vowels,makeSample,canUseVowel} from '../public/letter-lab-model.js';

// Exercise the actual lab handlers without a network, audio device or layout engine.
class Element {
  children=[]; dataset={}; attrs={}; value='1';
  append(child){this.children.push(child);}
  replaceChildren(){this.children=[];}
  querySelectorAll(){return this.children;}
  addEventListener(type,fn){this[type]=fn;}
  setAttribute(key,value){this.attrs[key]=value;}
  removeAttribute(key){delete this.attrs[key];}
  pause(){}
  focus(){document.activeElement=this;}
}
test('lab selection, abort, availability, keyboard return and shuffled practice',async t=>{
  const nodes=new Map();
  const get=id=>{
    if(!nodes.has(id))nodes.set(id,new Element());
    return nodes.get(id);
  };
  let pending;
  const env={
    document:{getElementById:get,createElement:()=>new Element(),body:new Element()},
    location:new URL('https://example.org/letter-lab.html?letter=Chet&vowel=patach#practice'),
    history:{replaceState(state,title,url){globalThis.location=url;}},
    fetch:(url,opts)=>{pending=opts;return new Promise(()=>{});}
  };
  for(const [key,value] of Object.entries(env)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    t.after(()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key]);
    globalThis[key]=value;
  }
  await import('../public/letter-lab.js');
  assert.equal(get('vowel-heading').textContent,'2. Explore vowels with Chet');
  assert.equal(get('vowel-shape').textContent,'חַ');
  get('hear-pattern').click();
  assert.equal(JSON.parse(pending.body).letter,'ח');
  get('letters').children[11].click();
  assert.ok(pending.signal.aborted);
  assert.equal(get('vowel-shape').textContent,'לַ');
  assert.equal(location.hash,'#practice');
  for(const [i,[glyph]] of letters.entries()){
    get('letters').children[i].click();
    assert.equal(location.searchParams.get('letter'),glyph);
    for(const [j,vowel] of vowels.entries()){
      const old=get('vowel-shape').textContent;
      get('vowels').children[j].click();
      if(canUseVowel(glyph,vowel.id)){
        assert.equal(get('vowel-shape').textContent,makeSample(glyph,vowel.id).display);
        assert.equal(location.searchParams.get('vowel'),vowel.id);
      }else{
        assert.equal(get('vowel-shape').textContent,old);
        assert.match(get('combination-status').textContent,/kept/);
      }
    }
  }
  for(const [i,item] of finals.entries()){
    get('finals').children[i].click();
    assert.equal(get('vowel-shape').textContent,item.word);
    get('regular-letter').click();
    assert.equal(document.activeElement.textContent,item.normal);
  }
  let last=-1;
  for(let round=0;round<3;round++){
    const seen=new Set();
    for(const _ of finals){
      const answer=finals.find(f=>get('quiz-question').textContent.includes('('+f.normal+')'));
      seen.add(answer);
      const choices=get('answers').children;
      const slot=choices.findIndex(b=>b.textContent===answer.letter);
      assert.notEqual(slot,last);
      last=slot;
      choices[slot].click();
      assert.match(get('feedback').textContent,/Correct!/);
      get('next').click();
      assert.equal(document.activeElement,get('quiz-question'));
    }
    assert.equal(seen.size,5);
  }
});
