import { getSpeech, splitSpeechText } from './speech.js';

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
  const speech=getSpeech();
  const panel=document.createElement('details');panel.className='ln-reader';panel.dataset.speechIgnore='';
  panel.innerHTML='<summary>Listen</summary><div class="ln-reader-panel"><p><strong>Listen to this page</strong></p><p>Use your device’s voices to read visible lesson text. Hebrew needs a Hebrew voice.</p><div class="ln-reader-actions"><button type="button" data-read>Read this page</button><button type="button" data-stop disabled>Stop</button></div><p class="ln-reader-status" role="status" aria-live="polite"></p><p class="ln-reader-note">Speech is a practice aid. Follow your teacher for Hebrew pronunciation.</p></div>';
  host.append(panel);
  const start=panel.querySelector('[data-read]'),stop=panel.querySelector('[data-stop]'),status=panel.querySelector('[role=status]');
  start.disabled=!speech.supported;
  start.addEventListener('click',()=>{
    const segments=readingSegments(document.querySelector('main'));
    if(!segments.length){status.textContent='No visible lesson text is ready to read yet.';return;}
    speech.speak(segments);
  });
  stop.addEventListener('click',()=>speech.stop());
  const unsubscribe=speech.subscribe(state=>{
    stop.disabled=!state.speaking;
    status.textContent=state.status || (!state.supported?'This browser does not provide speech playback.':'Press Read this page to begin.');
  });
  return ()=>{unsubscribe();panel.remove();};
}
