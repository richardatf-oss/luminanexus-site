// Shared AI audio queue: no dependency on voices installed on the learner's device.
export function splitSpeechText(text) {
  return [{text:String(text).replace(/[*#_`]/g,'').trim()}].filter(part=>part.text);
}
export function speechChunks(segments) {
  return segments.flatMap(segment=>{
    if(segment.kind==='pattern')return [segment];
    const text=String(segment.text||'').trim();
    const chunks=[];let remaining=text;
    while(remaining){
      let end=Math.min(450,remaining.length);
      if(end<remaining.length){const space=remaining.lastIndexOf(' ',end);if(space>200)end=space;}
      chunks.push({kind:'text',text:remaining.slice(0,end)});remaining=remaining.slice(end).trimStart();
    }
    return chunks;
  });
}
export function createAISpeechController({fetchAudio,player,createURL,revokeURL}) {
  const supported=Boolean(fetchAudio && player && createURL && revokeURL);
  const listeners=new Set(),cache=new Map();
  let generation=0, clipGeneration=0, speaking=false,status='',aborter=null,url=null,queue=[],rate=1;
  const notify=()=>{for(const listener of listeners)listener({supported,speaking,status});};
  function clearPlayer(){
    clipGeneration++;
    if(!player)return;
    player.onended=null;player.onerror=null;player.onplaying=null;player.pause();player.removeAttribute('src');player.load?.();player.hidden=true;
    if(url){revokeURL(url);url=null;}
  }
  function stop(message='Stopped.'){
    generation++;aborter?.abort();aborter=null;queue=[];speaking=false;clearPlayer();status=message;notify();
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
  async function next(current){
    if(current!==generation)return;
    // Retire the preceding clip before any asynchronous fetch. Old media
    // callbacks or play() promises must not skip or interrupt the new clip.
    clearPlayer();
    const part=queue.shift();
    if(!part){speaking=false;clearPlayer();status='Finished.';notify();return;}
    const key=JSON.stringify(part);
    status='Preparing AI voice…';notify();
    try{
      let blob=cache.get(key);
      if(!blob){
        aborter=new AbortController();
        const response=await fetchAudio('/.netlify/functions/speech',{method:'POST',headers:{'Content-Type':'application/json'},body:key,signal:aborter.signal});
        if(current!==generation)return;
        if(!response.ok){let data;try{data=await response.json();}catch{}throw new Error(data?.error || (response.status===429?'AI voice is busy. Wait a minute and try again.':'AI voice is unavailable. Please try again.'));}
        if(!response.headers.get('content-type')?.includes('audio/'))throw new Error('AI voice returned no playable audio. Please try again.');
        blob=await response.blob();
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
    mountPlayer(container){if(player&&container?.appendChild)container.appendChild(player);},
    speak(segments,options={}){
      stop('');if(!supported){status='Audio playback is unavailable in this browser.';notify();return false;}
      queue=speechChunks(segments);if(!queue.length)return false;
      rate=Math.max(.6,Math.min(1.2,options.rate ?? 1));speaking=true;next(generation);return true;
    },
    subscribe(listener){listeners.add(listener);listener({supported,speaking,status});return()=>listeners.delete(listener);}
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
