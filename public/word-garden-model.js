import { shuffled } from './hebrew-challenge-model.js';
export const GARDEN_MODES=Object.freeze({
  read:{name:'Read Hebrew → meaning',choices:3,length:5},
  reverse:{name:'Meaning → Hebrew',choices:4,length:10},
  mixed:{name:'Mixed reading + recall',choices:5,length:15}
});
const normalized=s=>String(s).normalize('NFC');
export function gardenDirection(mode,index){return mode==='mixed'?(index%2?'reverse':'read'):mode==='reverse'?'reverse':'read';}
export function gardenChoices(cards,card,direction,count,rng=Math.random){
  const answer=direction==='reverse'?card.hebrew:card.meaning;
  const pool=new Map();
  for(const item of cards){
    if(normalized(item.hebrew)===normalized(card.hebrew)||item.meaning===card.meaning)continue;
    const label=direction==='reverse'?item.hebrew:item.meaning;
    if(!pool.has(normalized(label)))pool.set(normalized(label),{label,correct:false});
  }
  const selected=shuffled([...pool.values()],rng).slice(0,Math.max(2,count-1));
  if(selected.length<2)throw Error('This lesson range needs more distinct vocabulary to make a round.');
  return shuffled([{label:answer,correct:true},...selected],rng);
}
export function gardenDeck(cards,length,rng=Math.random){
 const distinct=new Map();
 for(const c of cards){const key=normalized(c.hebrew)+' / '+c.meaning;if(!distinct.has(key))distinct.set(key,c);}
 return shuffled([...distinct.values()],rng).slice(0,length);
}
