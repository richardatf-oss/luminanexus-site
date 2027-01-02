import {normalizeKleinQuery,lookupKleinViaSite} from './klein-reference.js';
const byId=id=>document.getElementById(id);
const form=byId('klein-form'), input=byId('klein-query'), status=byId('klein-status'), output=byId('klein-results');
if(form&&input&&status&&output){
  let generation=0,active;
  const abort=()=>{generation++;active?.abort();active=null;};
  const labels={exact:'Matching pointing',letters:'Same spelling',variant:'Other pointing or unpointed headword',related:'Related entry suggested by Sefaria'};
  function render(data){
    if(!data.entries.length){status.textContent='No Klein entry was returned for this search. Try a dictionary headword or browse the full dictionary; absence here does not prove a word never existed.';return;}
    const exact=data.entries.some(x=>x.kind==='exact');
    status.textContent=data.pointed&&!exact
      ?'No exact pointed Klein headword was returned. The results below have other pointing or are related entries; they do not establish this pronunciation.'
      :data.entries.length+' Klein reference'+(data.entries.length===1?'':'s')+' found. Open an entry to read Klein’s original discussion on Sefaria.';
    if(data.truncated)status.textContent+=' Showing the first 40.';
    for(const entry of data.entries){
      const item=document.createElement('li');item.className='klein-result';
      const label=document.createElement('bdi');label.lang='he';label.dir='rtl';label.className='klein-headword';label.textContent=entry.headword;
      const detail=document.createElement('span');detail.className='klein-match';detail.textContent=labels[entry.kind];
      const link=document.createElement('a');link.href=entry.href;link.target='_blank';link.rel='noopener noreferrer';link.className='klein-entry-link';link.textContent='Read in Klein ↗';link.setAttribute('aria-label','Read '+entry.headword+' in Klein Dictionary on Sefaria, opens in a new tab');
      item.append(label,detail,link);output.append(item);
    }
  }
  async function research(){
    abort();output.replaceChildren();
    const query=normalizeKleinQuery(input.value);
    if(!query){status.textContent='Enter one Hebrew word, with or without vowel marks. Use the Hebrew keyboard if needed.';return;}
    const current=generation; const controller=new AbortController();active=controller;
    status.textContent='Looking up this word in Klein…';
    const deadline=setTimeout(()=>controller.abort(),12000);
    try {
      const result=await lookupKleinViaSite(query,{signal:controller.signal});
      if(current===generation)render(result);
    } catch {
      if(current===generation)status.textContent='The live dictionary could not be reached. Your word is still here. Try again or open the full dictionary on Sefaria.';
    } finally {
      clearTimeout(deadline);
      if(current===generation)active=null;
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();research();});
  input.addEventListener('input',()=>{abort();output.replaceChildren();status.textContent='Select Look up in Klein to search this word.';});
  document.querySelectorAll('[data-klein-example]').forEach(button=>button.addEventListener('click',()=>{
    input.value=button.dataset.kleinExample;research();
  }));
  const requested=new URLSearchParams(location.search).get('klein');
  if(requested!==null){
    const word=normalizeKleinQuery(requested);
    if(word){input.value=word;research();}
    else status.textContent='Enter one Hebrew word, with or without vowel marks.';
  }
}
