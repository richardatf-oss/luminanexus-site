import { getSpeech, splitSpeechText } from './speech.js';

const rateKey='ln-reader-rate';
function readRate(){try{return localStorage.getItem(rateKey)==='0.75'?'0.75':'1';}catch{return '1';}}
const ignored='[hidden],[aria-hidden="true"],[inert],[data-speech-ignore],nav,textarea,script,style,[role="status"],[role="alert"],[aria-live]';
// innerText reflects CSS visibility, but still includes visually rendered
// aria-hidden or inert descendants. Do not send those decorative or inactive
// fragments to speech. Preserve spaces and line breaks between visible words.
function readableText(element){
  if(!element.querySelector(ignored))return element.innerText;
  function visit(node){
    if(node.nodeType===3)return node.nodeValue||'';
    if(node.nodeType!==1 || node.matches(ignored))return '';
    const style=getComputedStyle(node);
    if(style.display==='none'||style.visibility!=='visible')return '';
    if(node.tagName==='BR')return '\n';
    const children=node.tagName==='DETAILS'&&!node.open
      ? [...node.children].filter(child=>child.tagName==='SUMMARY')
      : [...node.childNodes];
    const text=children.map(visit).join('');
    return /^(block|flow-root|flex|grid|table|list-item)/.test(style.display)?' '+text+' ':text;
  }
  return visit(element).replace(/\s+/gu,' ').trim();
}
export function readingSegments(main) {
  if(!main)return [];
  const blocks=[...main.querySelectorAll('h1,h2,h3,p,li,legend')].filter(element=>{
    if(element.closest(ignored))return false;
    if(element.closest('details:not([open])') && element.tagName!=='SUMMARY')return false;
    if(element.querySelector('h1,h2,h3,p,li,legend'))return false;
    return element.getClientRects().length>0 && getComputedStyle(element).visibility==='visible';
  });
  return blocks.flatMap(element=>splitSpeechText(readableText(element)));
}

export function mountPageReader(host) {
  if(host.querySelector('.ln-reader'))return ()=>{};
  const speech=getSpeech(),owner=Symbol('page-reader');
  const panel=document.createElement('details');panel.className='ln-reader';panel.dataset.speechIgnore='';
  panel.innerHTML='<summary>Listen</summary><div class="ln-reader-panel"><p><strong>Listen to this page</strong></p><p>Read visible lesson text with an AI-generated voice. Changing the reading or leaving this lesson stops the current reading.</p><label>Reading speed <select data-rate><option value="1">Normal</option><option value="0.75">Slow</option></select></label><label>Read <select data-section><option value="">Whole page</option></select></label><div class="ln-reader-actions"><button type="button" data-read>Read this page</button><button type="button" data-resume hidden>Play audio</button><button type="button" data-stop disabled>Stop</button></div><p class="ln-reader-status" role="status" aria-live="polite"></p><p class="ln-reader-note">Speech is a practice aid. Follow your teacher for Hebrew pronunciation.</p></div>';
  host.append(panel);
  const start=panel.querySelector('[data-read]'),stop=panel.querySelector('[data-stop]'),resume=panel.querySelector('[data-resume]'),status=panel.querySelector('[role=status]');
  const rate=panel.querySelector('[data-rate]'),section=panel.querySelector('[data-section]');
  let choices=[],lost=false,snapshot=null;
  const lifecycle=new AbortController(),signal=lifecycle.signal;
  function stopReading(message='Reading changed. Choose Read to hear the current text.'){
    if(speech.owns(owner))speech.stop(message);
  }
  // This queue represents the visible text at the moment Read was pressed.
  // In-page navigation or rendered content changing must not narrate an old
  // root, lesson or passage. Other audio tools use the same player but own
  // their own queues, so a reader control must not stop their pronunciation.
  const observer=new MutationObserver(checkReading);
  function checkReading(){
    if(!snapshot || !speech.owns(owner))return;
    const {selected,text}=snapshot;
    if(!selected.isConnected || JSON.stringify(readingSegments(selected))!==text){stopReading();refresh();}
  }
  function clearSnapshot(){snapshot=null;observer.disconnect();}
  rate.value=readRate();
  rate.addEventListener('change',()=>{try{localStorage.setItem(rateKey,rate.value);}catch{}stopReading('Reading speed changed. Choose Read to start at the new speed.');});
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
  section.addEventListener('change',()=>{lost=false;start.textContent=section.value?'Read selected section':'Read this page';stopReading();});
  window.addEventListener('hashchange',()=>stopReading(),{signal});
  window.addEventListener('resize',checkReading,{signal});
  start.disabled=!speech.supported;
  start.addEventListener('click',()=>{
    if(lost){lost=false;status.textContent='Previous section unavailable. Confirm a new selection.';return;}
    const selected=section.value?choices[Number(section.value)-1]:document.querySelector('main');
    if(!selected?.isConnected){refresh();status.textContent='Choose an available reading section.';return;}
    const segments=readingSegments(selected);
    if(!segments.length){status.textContent='No visible lesson text is ready to read yet.';return;}
    // Return the shared native controls to their normal page position. The
    // Letter Lab places them inline only when its own sound is requested.
    speech.mountPlayer(document.body);
    if(speech.speak(segments,{rate:rate.value==='0.75'?0.75:1,owner}) && speech.owns(owner)){
      snapshot={selected,text:JSON.stringify(segments)};
      observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','aria-hidden','inert','open','class','style','data-speech-ignore','aria-live','role']});
    }
  });
  stop.addEventListener('click',()=>stopReading('Stopped.'));
  resume.addEventListener('click',()=>{if(speech.owns(owner))speech.resume();});
  const unsubscribe=speech.subscribe(state=>{
    const ours=state.speaking && state.owner===owner;
    if(!ours)clearSnapshot();
    stop.disabled=!ours;
    resume.hidden=!ours || !state.status.startsWith('Audio is ready.');
    status.textContent=state.speaking&&!ours?'Another audio tool is playing.':state.status || (!state.supported?'Audio playback is unavailable in this browser.':'Press Read this page to begin.');
  });
  return ()=>{unsubscribe();clearSnapshot();lifecycle.abort();stopReading('Stopped.');panel.remove();};
}
