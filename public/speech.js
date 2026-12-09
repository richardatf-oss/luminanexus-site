// One speech queue for the page reader and individual learning controls.
export function chooseVoice(voices, language) {
  const lang=language.toLowerCase().split('-')[0];
  const matches=voices.filter(voice=>{
    const prefix=voice.lang.toLowerCase().replace('_','-').split('-')[0];
    return prefix===lang || (lang==='he' && prefix==='iw');
  });
  return matches.find(voice=>voice.localService) || matches.find(voice=>voice.default) || matches[0] || null;
}
export function splitSpeechText(text) {
  return (String(text).match(/[\u0590-\u05ff]+(?:[ \t]+[\u0590-\u05ff]+)*|[^\u0590-\u05ff]+/gu)||[])
    .map(part=>({text:part.trim(),lang:/[\u0590-\u05ff]/u.test(part)?'he':'en'}))
    .filter(part=>/[A-Za-z\u0590-\u05ff0-9]/u.test(part.text));
}
export function createSpeechController(synthesis, Utterance) {
  const supported=Boolean(synthesis && Utterance);
  const listeners=new Set();
  let token=0, speaking=false, status='', activeUtterance=null;
  const voices=()=>supported?synthesis.getVoices():[];
  function notify(){for(const listener of listeners)listener({supported,speaking,status,voices:voices()});}
  function stop(message='Stopped.'){
    token++;speaking=false;activeUtterance=null;
    if(supported)synthesis.cancel();
    status=message;notify();
  }
  function speak(segments,{rate=.85}={}) {
    stop('');
    if(!supported){status='This browser does not provide speech playback.';notify();return false;}
    const requested=segments.filter(segment=>segment.text?.trim());
    const available=voices();
    const missing=new Set();
    const queue=[];
    for(const segment of requested){
      const voice=chooseVoice(available,segment.lang);
      if(!voice){missing.add(segment.lang);continue;}
      // Short utterances avoid browser limits on long pages.
      for(const text of segment.text.match(/.{1,180}(?:\s|$)|\S{1,180}/gu)||[])queue.push({text:text.trim(),voice,lang:segment.lang});
    }
    if(!queue.length){status=missing.has('he')?'No Hebrew voice is available on this device. Visual practice still works.':'No matching voice is available yet. Try again after voices load.';notify();return false;}
    const current=token;
    const skipped=missing.has('he')?' Hebrew text needs a Hebrew voice on this device.':'';
    speaking=true;status='Reading aloud.'+skipped;notify();
    function next(){
      if(current!==token)return;
      const part=queue.shift();
      if(!part){speaking=false;activeUtterance=null;status='Finished.'+skipped;notify();return;}
      const utterance=new Utterance(part.text);activeUtterance=utterance;
      utterance.voice=part.voice;utterance.lang=part.voice.lang;
      utterance.rate=Math.min(1.2,Math.max(.5,rate));
      utterance.onend=next;
      utterance.onerror=event=>{
        if(current!==token)return;
        stop(event.error==='not-allowed'?'Press a Listen button to allow playback.':'Playback is unavailable. Try another device voice or read with your teacher.');
      };
      try{synthesis.speak(utterance);}catch{stop('Playback is unavailable on this device.');}
    }
    next();return true;
  }
  synthesis?.addEventListener?.('voiceschanged',notify);
  return {supported,voices,hasVoice:language=>Boolean(chooseVoice(voices(),language)),speak,stop,
    subscribe(listener){listeners.add(listener);listener({supported,speaking,status,voices:voices()});return()=>listeners.delete(listener);}};
}
let shared;
export function getSpeech(){
  if(!shared){
    shared=createSpeechController(globalThis.speechSynthesis,globalThis.SpeechSynthesisUtterance);
    globalThis.addEventListener?.('pagehide',()=>shared.stop(''));
  }
  return shared;
}
