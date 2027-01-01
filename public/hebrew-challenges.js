import { MODES, makeRound, makePracticeRound, describePattern, describeScoredPattern, resultFor } from './hebrew-challenge-model.js';
const byId=id=>document.getElementById(id);
let mode='identify',round=[],index=0,points=0,correct=0,attempted=false,hintUsed=false,review=[],practicing=false,originalSummary="";
const prompt=byId('challenge-prompt'),choices=byId('challenge-choices'),feedback=byId('challenge-feedback'),next=byId('challenge-next'),hint=byId('challenge-hint'),progress=byId('challenge-progress');
function hebrew(text){
 const span=document.createElement('bdi');span.lang='he';span.dir='rtl';span.className='challenge-glyph';span.textContent=text;return span;
}
function render(){
 const q=round[index],config=practicing?{scored:true}:MODES[mode];attempted=false;hintUsed=false;feedback.textContent='';feedback.removeAttribute('data-result');choices.replaceChildren();
 prompt.replaceChildren(document.createTextNode(q.prompt+' '));
 if(q.promptGlyph){const h=hebrew(q.promptGlyph);h.setAttribute('aria-label',(config.scored?describeScoredPattern:describePattern)(q.promptGlyph));prompt.append(h);}
 progress.textContent=config.scored?(practicing?'Practice ':'Question ')+(index+1)+' of '+round.length+' · unaided '+points:'Guided example '+(index+1)+' of '+round.length+' · not scored';
 next.hidden=true;hint.hidden=false;hint.disabled=false;hint.textContent='Show a hint';
 q.options.forEach((option,n)=>{
  const b=document.createElement('button');b.type='button';b.className='challenge-option';b.dataset.option=option.id;
  if(option.glyph){
   b.append(hebrew(option.glyph));
   if(!config.scored){const label=document.createElement('span');label.className='challenge-name';label.textContent=option.label;b.append(label);}
   b.setAttribute('aria-label','Option '+(n+1)+': '+(config.scored?describeScoredPattern(option.glyph):option.label));
  }else b.textContent=option.label;
  b.addEventListener('click',()=>choose(b,option,q,config));choices.append(b);
 });
 prompt.focus({preventScroll:true});
}
function choose(button,option,q,config){
 if(attempted)return;
 attempted=true;const result=resultFor({answer:q.answer,selected:option.id,hintUsed,scored:config.scored});
 if(result.correct)correct++;if(result.point)points++;
 if(!result.correct||hintUsed)review.push(q);
 for(const b of choices.querySelectorAll('button')){b.disabled=true;if(b.dataset.option===q.answer)b.dataset.result='correct';else if(b===button)b.dataset.result='try';}
 feedback.textContent=(result.correct?'Correct. ':'Keep practicing. ')+q.explanation+(config.scored&&hintUsed?' (Hint used; this question is practice, not an unaided point.)':'');
 feedback.dataset.result=result.correct?'correct':'try';
 progress.textContent=config.scored?(practicing?'Practice ':'Question ')+(index+1)+' of '+round.length+' · unaided '+points:'Guided learning · '+(index+1)+' of '+round.length+' · not scored';
 hint.hidden=true;next.hidden=false;next.textContent=index===round.length-1?'See results':'Next question';next.focus();
}
function finish(){
 byId('challenge-round').hidden=true;byId('challenge-results').hidden=false;
 const summary=practicing?'Practice: '+points+' of '+round.length+' correct without hints. Original round: '+originalSummary:MODES[mode].scored?points+' of '+round.length+' answered correctly without hints; '+correct+' correct overall.':'Guided round complete. You practiced '+round.length+' patterns.';
 if(!practicing)originalSummary=summary;
 byId('challenge-results-title').textContent=practicing?'Practice complete':'Round complete';
 byId('challenge-summary').textContent=summary;
 const list=byId('challenge-review');list.replaceChildren();
 for(const item of review){const li=document.createElement('li');li.textContent=item.explanation;list.append(li);}
 byId('challenge-review-heading').hidden=review.length===0;list.hidden=review.length===0;
 const practice=byId('challenge-practice');practice.hidden=review.length===0;
 practice.textContent='Practice '+review.length+' pattern'+(review.length===1?'':'s')+' again';
 byId('challenge-practice-note').hidden=review.length===0;
 byId('challenge-results-title').focus();
}
function begin(questions){round=questions;index=0;points=0;correct=0;review=[];byId('challenge-setup').hidden=true;byId('challenge-results').hidden=true;byId('challenge-round').hidden=false;render();}
function start(){mode=byId('challenge-mode').value;practicing=false;originalSummary='';begin(makeRound(mode,Math.random,byId('challenge-formal').checked));}
function practice(){if(!review.length)return;const questions=makePracticeRound(review);practicing=true;begin(questions);}
function setup(){byId('challenge-round').hidden=true;byId('challenge-results').hidden=true;byId('challenge-setup').hidden=false;byId('challenge-mode').focus();}
byId('challenge-start').addEventListener('click',start);
hint.addEventListener('click',()=>{if(attempted)return;hintUsed=true;feedback.textContent=round[index].hint;feedback.dataset.result='hint';hint.disabled=true;});
next.addEventListener('click',()=>{if(!attempted)return;if(index===round.length-1)finish();else{index++;render();}});
byId('challenge-exit').addEventListener('click',setup);
byId('challenge-replay').addEventListener('click',start);
byId('challenge-practice').addEventListener('click',practice);
byId('challenge-change').addEventListener('click',setup);
