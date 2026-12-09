import { getSpeech, splitSpeechText } from './speech.js';

const rateKey='ln-reader-rate';
function readRate(){try{return localStorage.getItem(rateKey)==='0.75'?'0.75':'1';}catch{return '1';}}
export function readingSegments(main) {
  if(!main)return [];
  const blocks=[...main.querySelectorAll('h1,h2,h3,p,li,legend')].filter(element=>{
    if(element.closest('[hidden],[aria-hidden="true"],[inert],[data-speech-ignore],nav,textarea,script,style'))return false;
    if(element.closest('details:not([open])') && element.tagName!=='SUMMARY')return false;
    if(element.querySelector('h1,h2,h3,p,li,legend'))return false;
    return element.getClientRects().length>0;
  });
  return blocks.flatMap(element=>splitSpeechText(element.textContent));
}

export function mountPageReader(host) {
  if(host.querySelector('.ln-reader'))return ()=>{};
  const speech=getSpeech();
  const panel=document.createElement('details');panel.className='ln-reader';panel.dataset.speechIgnore='';
  panel.innerHTML='<summary>Listen</summary><div class="ln-reader-panel"><p><strong>Listen to this page</strong></p><p>Read visible lesson text with an AI-generated voice.</p><label>Reading speed <select data-rate><option value="1">Normal</option><option value="0.75">Slow</option></select></label><label>Read <select data-section><option value="">Whole page</option></select></label><div class="ln-reader-actions"><button type="button" data-read>Read this page</button><button type="button" data-stop disabled>Stop</button></div><p class="ln-reader-status" role="status" aria-live="polite"></p><p class="ln-reader-note">Speech is a practice aid. Follow your teacher for Hebrew pronunciation.</p></div>';
  host.append(panel);
  const start=panel.querySelector('[data-read]'),stop=panel.querySelector('[data-stop]'),status=panel.querySelector('[role=status]');
  const rate=panel.querySelector('[data-rate]'),section=panel.querySelector('[data-section]');
  rate.value=readRate();
  rate.addEventListener('change',()=>{try{localStorage.setItem(rateKey,rate.value);}catch{}});
  let choices=[],lost=false;
  function refresh(){
    const previous=choices[Number(section.value)-1];
    choices=[...(document.querySelector('main')?.querySelectorAll('section,article')||[])].filter(el=>el.querySelector(':scope > h2,:scope > h3')&&readingSegments(el).length);
    section.replaceChildren(new Option('Whole page',''),...choices.map((el,i)=>new Option(el.querySelector(':scope > h2,:scope > h3').textContent.trim(),String(i+1))));
    const index=choices.indexOf(previous);
    if(previous&&index<0)lost=true;
    section.value=index<0?'':String(index+1);
    start.textContent=section.value?'Read selected section':'Read this page';
  }
  panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
  section.addEventListener('focus',refresh);
  section.addEventListener('change',()=>{lost=false;start.textContent=section.value?'Read selected section':'Read this page';});
  start.disabled=!speech.supported;
  start.addEventListener('click',()=>{
    if(lost){lost=false;status.textContent='Previous section unavailable. Confirm a new selection.';return;}
    const selected=section.value?choices[Number(section.value)-1]:document.querySelector('main');
    if(!selected?.isConnected){refresh();status.textContent='Choose an available reading section.';return;}
    const segments=readingSegments(selected);
    if(!segments.length){status.textContent='No visible lesson text is ready to read yet.';return;}
    speech.speak(segments,{rate:rate.value==='0.75'?0.75:1});
  });
  stop.addEventListener('click',()=>speech.stop());
  const unsubscribe=speech.subscribe(state=>{
    stop.disabled=!state.speaking;
    status.textContent=state.status || (!state.supported?'Audio playback is unavailable in this browser.':'Press Read this page to begin.');
  });
  return ()=>{unsubscribe();panel.remove();};
}
