import {validateReaderResponse,readerLanguageEvidence,safeSourceUrl,readerSegmentReferences} from './source-reader-evidence.js?v=20261226-2';
(() => {
  const panel=document.getElementById('source-reader'); if(!panel)return;
  const select=document.getElementById('reader-reference'),form=document.getElementById('reader-form'),status=document.getElementById('reader-status'),body=document.getElementById('reader-text'),external=document.getElementById('reader-external');
  const references=[
    'Genesis 1:1-3','Genesis 2:1-3','Exodus 20:8-11','Leviticus 23:4-8','Numbers 6:24-26','Deuteronomy 6:4-9','Psalms 119:105','Psalms 145:1-3','Mishnah Berakhot 1:1','Mishnah Berakhot 6:1','Pirkei Avot 1:1','Pirkei Avot 1:6','Mishneh Torah, Repentance 2:2','Sefer Yetzirah Gra Version 2:4'
  ];
  for(const ref of references){const option=document.createElement('option');option.value=ref;option.textContent=ref;select.append(option);}
  let controller=null,sequence=0;
  function setLink(){external.href='https://www.sefaria.org/'+select.value.replaceAll(' ','_').replaceAll(':','.');external.textContent=`Open ${select.value} on Sefaria`;}
  function cleanText(value){
    const decode=document.createElement('textarea');
    decode.innerHTML=value.replace(/<[^>]*>/g,'');return decode.value.trim();
  }
  function editionLabel(element,edition){
    element.replaceChildren(document.createTextNode(
      edition?.title?`Edition: ${edition.title} · License: ${edition.license||'not specified'}.`:'Edition and reuse license not supplied.'));
    const href=safeSourceUrl(edition?.source);
    if(href){const a=document.createElement('a');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Edition source';element.append(document.createTextNode(' '),a);}
  }
  function renderLanguage(id,editionId,value,edition,expected,language,refs){
    const result=readerLanguageEvidence(value,edition,expected,cleanText),element=document.getElementById(id);
    const available=result.status==='ready'||result.status==='partial';
    element.replaceChildren();
    element.lang='en';element.dir='ltr';
    element.classList.remove('reader-hebrew');
    if(available){
      const list=document.createElement('ol');list.className='reader-segments';
      for(const [index,segment] of result.segments.entries()){
        const row=document.createElement('li');row.className='reader-segment';
        const cite=document.createElement('span');cite.className='reader-coordinate';cite.lang='en';cite.dir='ltr';cite.textContent=refs[index];
        const text=document.createElement('p');text.lang=segment.missing?'en':language;text.dir=!segment.missing&&language==='he'?'rtl':'ltr';
        text.textContent=segment.missing?'Text missing in this edition.':segment.text;
        text.className=segment.missing?'reader-missing':language==='he'?'reader-hebrew':'';
        row.append(cite,text);list.append(row);
      }
      element.append(list);
    }else element.textContent=
      result.status==='license'?'This edition has no clearly reusable license. Open the passage on Sefaria.':
      result.status==='shape'?'The returned segment structure is incomplete or unexpected. Open Sefaria for the exact passage.':
      language==='he'?'No Hebrew text is available for this edition.':'No English translation is available for this edition. Open Sefaria to choose another version.';
    editionLabel(document.getElementById(editionId),edition);
    return result.status;
  }
  async function read(){
    const request=++sequence;controller?.abort();controller=new AbortController();const current=controller;
    const ref=select.value;setLink();form.setAttribute('aria-busy','true');status.textContent=`Opening ${ref}…`;body.hidden=true;
    const timeout=setTimeout(()=>current.abort(),12000);
    try {
      const response=await fetch('/.netlify/functions/sefaria?'+new URLSearchParams({ref}),{signal:current.signal});
      if(!response.ok)throw Error('source unavailable');
      const data=await response.json();if(request!==sequence)return;
      const expected=validateReaderResponse(data,ref),refs=readerSegmentReferences(ref);
      if(refs.length!==expected)throw Error('The provider returned a passage without usable segment coordinates.');
      document.getElementById('reader-title').textContent=data.returnedRef;
      const he=renderLanguage('reader-hebrew','reader-he-edition',data.he,data.heEdition,expected,'he',refs);
      const en=renderLanguage('reader-english','reader-en-edition',data.en,data.enEdition,expected,'en',refs);
      body.hidden=false;
      status.textContent=he==='ready'&&en==='ready'?`${ref} is ready. Read the passage before drawing a conclusion.`:
        `${ref}: partial or unavailable inline text. The source link remains available; see the edition notes below.`;
    } catch(error) {
      if(request===sequence)status.textContent=error.message?.startsWith('The provider returned')?
        `${error.message} No text displayed. Open the source link below.`:
        'This passage could not load here. The Sefaria link below still opens the source; you can use the study prompts on this page.';
    } finally {clearTimeout(timeout);if(request===sequence)form.setAttribute('aria-busy','false');}
  }
  form.addEventListener('submit',event=>{event.preventDefault();read();});
  select.addEventListener('change',()=>{sequence++;controller?.abort();form.setAttribute('aria-busy','false');body.hidden=true;setLink();status.textContent='Choose Read this passage to open the selected text.';});
  const cardRefs={'creation-light':'Genesis 1:1-3','letters-in-tanakh':'Genesis 1:1-3','blessing':'Numbers 6:24-26','shema':'Deuteronomy 6:4-9','psalm-light':'Psalms 119:105','231-gates':'Sefer Yetzirah Gra Version 2:4'};
  for(const card of document.querySelectorAll('.source-card[data-study-id]')) {
    const ref=cardRefs[card.dataset.studyId];if(!ref)continue;
    const button=document.createElement('button');button.type='button';button.className='read-source';button.textContent='Read a passage here';
    button.addEventListener('click',()=>{select.value=ref;read();panel.scrollIntoView({block:'start'});document.getElementById('reader-heading').focus({preventScroll:true});});
    card.querySelector('[data-completion]').before(button);
  }
  const requested=new URLSearchParams(location.search).get('ref');
  if(requested&&references.includes(requested)){select.value=requested;read();}else{setLink();if(requested)status.textContent='That reference is not in this short reader. Choose a passage below, or use the source links in the study cards.';}
})();
