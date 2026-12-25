// Shared AI audio queue: no dependency on voices installed on the learner's device.
export function splitSpeechText(text) {
  return [{text:String(text).replace(/[*#_`]/g,'').trim()}].filter(part=>part.text);
}
// Browser speech requests are capped in UTF-16 units by the endpoint.
// Prefer the Unicode grapheme algorithm; older browsers still keep Hebrew
// niqqud/cantillation, surrogate pairs, emoji modifiers and joined emoji intact.
function speechGraphemes(text) {
  if(typeof Intl.Segmenter==='function')return [...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(x=>x.segment);
  const graphemes=[];
  const regional=/^\p{Regional_Indicator}$/u;
  for(const point of text){
    const previous=graphemes.at(-1);
    if(previous && (/^[\p{Mark}\p{Emoji_Modifier}\u200d]$/u.test(point)||previous.endsWith('\u200d')||(regional.test(previous)&&regional.test(point))))graphemes[graphemes.length-1]+=point;
    else if(previous==='\r' && point==='\n')graphemes[graphemes.length-1]+=point;
    else graphemes.push(point);
  }
  return graphemes;
}
export function speechChunks(segments) {
  return segments.flatMap(segment=>{
    if(segment.kind==='pattern')return [segment];
    const graphemes=speechGraphemes(String(segment.text||''));
    const chunks=[];let start=0;
    const whitespace=part=>/^\s+$/u.test(part);
    while(start<graphemes.length){
      while(start<graphemes.length && whitespace(graphemes[start]))start++;
      if(start===graphemes.length)break;
      let end=start,length=0,lastSpace=-1;
      while(end<graphemes.length && length+graphemes[end].length<=450){
        if(whitespace(graphemes[end]) && length>200)lastSpace=end;
        length+=graphemes[end].length;end++;
      }
      if(end===start)throw new Error('One written character has too many marks for AI voice. Choose a shorter passage or correct the text.');
      if(end<graphemes.length && lastSpace>start)end=lastSpace;
      let trimmedEnd=end;
      while(trimmedEnd>start && whitespace(graphemes[trimmedEnd-1]))trimmedEnd--;
      if(trimmedEnd>start)chunks.push({kind:'text',text:graphemes.slice(start,trimmedEnd).join('')});
      start=end;
    }
    return chunks;
  });
}
// The server allows up to 45 seconds for provider generation. Leave delivery
// headroom, but do not hold a learner in Preparing indefinitely.
export const SPEECH_REQUEST_TIMEOUT_MS=55000;
export function createAISpeechController({fetchAudio,player,createURL,revokeURL,requestTimeoutMs=SPEECH_REQUEST_TIMEOUT_MS}) {
  const supported=Boolean(fetchAudio && player && createURL && revokeURL);
  const listeners=new Set(),cache=new Map();
  let generation=0, clipGeneration=0, speaking=false,status='',aborter=null,url=null,queue=[],rate=1,owner=null;
  const notify=()=>{for(const listener of listeners)listener({supported,speaking,status,owner});};
  function clearPlayer(){
    clipGeneration++;
    if(!player)return;
    player.onended=null;player.onerror=null;player.onplaying=null;player.pause();player.removeAttribute('src');player.load?.();player.hidden=true;
    if(url){revokeURL(url);url=null;}
  }
  function stop(message='Stopped.'){
    generation++;aborter?.abort();aborter=null;queue=[];speaking=false;owner=null;clearPlayer();status=message;notify();
  }
  async function resume(){
    if(!supported||!url||!player.src)return false;
    const current=generation,source=url,clip=clipGeneration;
    try{await player.play();return current===generation && source===url && clip===clipGeneration;}
    catch(error){
      if(current!==generation || source!==url || clip!==clipGeneration)return false;
      if(error.name==='NotAllowedError'){status='Audio is ready. Tap Play audio or use the audio controls.';notify();return false;}
      stop('Audio could not play. Please try again.');return false;
    }
  }
  async function fetchClip(key){
    const controller=new AbortController();
    aborter=controller;
    let timeout,aborted,timedOut=false;
    const timeoutMessage='AI voice took too long. Choose Read or Hear again, or try a shorter passage.';
    // Race the entire transport, including body reading: even a transport
    // that ignores abort must not ever return audio to an expired queue.
    const cancellation=new Promise((_,reject)=>{
      aborted=()=>reject(new Error(timedOut?timeoutMessage:'Audio request cancelled.'));
      controller.signal.addEventListener('abort',aborted,{once:true});
      timeout=setTimeout(()=>{timedOut=true;controller.abort();},requestTimeoutMs);
    });
    async function load(){
      const response=await fetchAudio('/.netlify/functions/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:key,signal:controller.signal});
      if(controller.signal.aborted)throw new Error('Audio request cancelled.');
      if(!response.ok){
        let data;try{data=await response.json();}catch{}
        throw new Error(data?.error || (response.status===429?'AI voice is busy. Wait a minute and try again.':response.status===504?'AI voice took too long. Please try again.':'AI voice is unavailable. Please try again.'));
      }
      if(!response.headers.get('content-type')?.includes('audio/'))throw new Error('AI voice returned no playable audio. Please try again.');
      return await response.blob();
    }
    try{return await Promise.race([cancellation,load()]);}
    catch(error){if(timedOut)throw new Error(timeoutMessage);throw error;}
    finally{
      clearTimeout(timeout);controller.signal.removeEventListener('abort',aborted);
      if(aborter===controller)aborter=null;
    }
  }
  async function next(current){
    if(current!==generation)return;
    // Retire the preceding clip before any asynchronous fetch. Old media
    // callbacks or play() promises must not skip or interrupt the new clip.
    clearPlayer();
    const part=queue.shift();
    if(!part){speaking=false;owner=null;clearPlayer();status='Finished.';notify();return;}
    const key=JSON.stringify(part);
    status='Preparing AI voice…';notify();
    if(current!==generation)return;
    try{
      let blob=cache.get(key);
      if(!blob){
        blob=await fetchClip(key);
        if(current!==generation)return;
        if(!blob.size || blob.size>4000000)throw new Error('AI voice returned no playable audio. Please try again.');
        if(cache.size>=24)cache.delete(cache.keys().next().value);
        cache.set(key,blob);
      }
      if(current!==generation)return;
      clearPlayer();url=createURL(blob);player.src=url;player.playbackRate=rate;player.preservesPitch=true;player.hidden=false;
      const clip=clipGeneration;
      const active=()=>current===generation && clip===clipGeneration;
      player.onended=()=>{if(active())next(current);};
      player.onerror=()=>{if(active())stop('Audio could not play. Please try again.');};
      player.onplaying=()=>{if(active()){status='Playing AI voice.';notify();}};
      status='Playing AI voice.';notify();
      try{await player.play();}catch(error){
        if(!active())return;
        if(error.name==='NotAllowedError'){status='Audio is ready. Tap Play audio or use the audio controls.';notify();}
        else stop('Audio could not play. Please try again.');
      }
    }catch(error){if(current===generation)stop(error.message || 'AI voice is temporarily unavailable.');}
  }
  return {supported,hasVoice:()=>supported,stop,resume,
    owns(candidate){return speaking && candidate!=null && owner===candidate;},
    mountPlayer(container){if(player&&container?.appendChild)container.appendChild(player);},
    speak(segments,options={}){
      stop('');if(!supported){status='Audio playback is unavailable in this browser.';notify();return false;}
      try{queue=speechChunks(segments);}catch(error){status=error.message;notify();return false;}if(!queue.length)return false;
      rate=Math.max(.6,Math.min(1.2,options.rate ?? 1));owner=options.owner ?? null;speaking=true;next(generation);return true;
    },
    subscribe(listener){listeners.add(listener);listener({supported,speaking,status,owner});return()=>listeners.delete(listener);}
  };
}
let shared;
export function getSpeech(){
  if(!shared){
    const player=typeof document!=='undefined'?document.createElement('audio'):null;
    if(player){player.controls=true;player.hidden=true;player.className='ln-audio-playback';player.dataset.speechIgnore='';player.setAttribute('aria-label','AI voice playback');document.body.append(player);}
    shared=createAISpeechController({fetchAudio:globalThis.fetch?.bind(globalThis),player,createURL:globalThis.URL?.createObjectURL?.bind(URL),revokeURL:globalThis.URL?.revokeObjectURL?.bind(URL)});
    globalThis.addEventListener?.('pagehide',()=>shared.stop(''));
  }
  return shared;
}
