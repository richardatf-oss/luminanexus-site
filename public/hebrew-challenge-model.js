import { letters, finals, vowels, makeSample, letterVariants } from './letter-lab-model.js';

export const MODES = Object.freeze({
  study: { name: 'Guided learning', rounds: 8, choices: 4, scored: false },
  identify: { name: 'Recognition challenge', rounds: 10, choices: 4, scored: true },
  transfer: { name: 'Mixed challenge', rounds: 12, choices: 6, scored: true },
  expert: { name: 'Pattern expert', rounds: 16, choices: 6, scored: true },
});
const BASIC_VOWELS=['qamatz','patach','hiriq','segol','tsere','holam','qubutz'];
const COMBINATION_LETTERS=letters.filter(([letter])=>letter!=='ו');
const shapeDescriptions = {
  'א':'diagonal stroke with two angled arms', 'ב':'three-sided form open on the left with a foot extending left',
  'ג':'upright stroke with two lower legs', 'ד':'horizontal roof extending past a right upright',
  'ה':'roof and right upright with a separate short left leg', 'ו':'short upright with a small head',
  'ז':'upright with a wider crossbar at its top', 'ח':'two connected uprights forming a doorway',
  'ט':'rounded bowl with an inward-curving left stroke', 'י':'small suspended stroke',
  'כ':'rounded three-sided form open on the left', 'ל':'curved lower form with a tall rising stroke',
  'מ':'angular closed-looking shape with a small lower opening', 'נ':'upright with a leftward bottom foot',
  'ס':'rounded closed loop', 'ע':'two branches meeting in a lower stroke',
  'פ':'rounded form with an inward curl', 'צ':'branching diagonal above a broad bottom foot',
  'ק':'roof and curved right stroke with a separate descending left leg', 'ר':'rounded roof and right upright',
  'ש':'three upward branches joined at the bottom', 'ת':'roof joining two uprights with a left foot',
  'ך':'roof and long descending right stroke', 'ם':'closed square shape', 'ן':'long descending upright',
  'ף':'rounded upper form with a long descending stroke', 'ץ':'two upper branches with a long descending stroke',
};
const markDescriptions={
  '\u05b0':'two vertically stacked dots below', '\u05b1':'three-dot group plus two vertical dots below',
  '\u05b2':'horizontal line plus two vertical dots below', '\u05b3':'line and short stem plus two vertical dots below',
  '\u05b4':'one dot below', '\u05b5':'two horizontal dots below', '\u05b6':'three triangular dots below',
  '\u05b7':'horizontal line below', '\u05b8':'short line with a descending stem below',
  '\u05b9':'dot above', '\u05ba':'dot above', '\u05bb':'three diagonal dots below',
  '\u05bc':'dot inside', '\u05c1':'dot at upper right', '\u05c2':'dot at upper left',
};
// Mnemonic names are the game vocabulary, not positional explanations.
export const GAME_VOWEL_NAMES=Object.freeze({"qamatz": "ahh vowel (the stick has a handle)", "patach": "ahh vowel (the stick)", "hiriq": "eee vowel (the pea)", "segol": "eh vowel (the eggs)", "tsere": "ay vowel (the brake)", "holam": "oh vowel (the dot)", "qubutz": "ooo vowel (the staircase)", "vav-holam": "oh vowel (Vav carries the dot)", "shuruk": "ooo vowel (the ball)", "sheva": "tiny lights vowel (short or silent)", "hataf-patach": "quick ahh vowel (stick and tiny lights)", "hataf-segol": "quick eh vowel (eggs and tiny lights)", "hataf-qamatz": "quick oh vowel (handled stick and tiny lights)"});
const aliases={"Qamatz": "ahh vowel (the stick has a handle)", "Patach": "ahh vowel (the stick)", "Hiriq": "eee vowel (the pea)", "Segol": "eh vowel (the eggs)", "Tsere": "ay vowel (the brake)", "Holam": "oh vowel (the dot)", "Qubutz": "ooo vowel (the staircase)", "Vav with Holam": "Vav with the oh vowel (Vav carries the dot)", "Shuruk": "ooo vowel (the ball)", "Sheva": "tiny lights vowel (short or silent)", "Hataf Patach": "quick ahh vowel (stick and tiny lights)", "Hataf Segol": "quick eh vowel (eggs and tiny lights)", "Hataf Qamatz": "quick oh vowel (handled stick and tiny lights)", "Vav with Cholam": "Vav with the oh vowel (Vav carries the dot)", "Vav with Shuruk": "Vav with the ooo vowel (the ball)", "Hiriq (Chirik)": "eee vowel (the pea)", "Chirik": "eee vowel (the pea)", "Cholam": "oh vowel (the dot)", "Kubutz": "ooo vowel (the staircase)", "Tzere": "ay vowel (the brake)"};
const formalPattern=new RegExp('(?:with )?\\b(?:'+Object.keys(aliases).sort((a,b)=>b.length-a.length).map(v=>v.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|')+')(?=\\W|$)','gi');
export function childPatternName(text){return String(text).replace(formalPattern,match=>{const withPrefix=/^with /i.test(match),name=withPrefix?match.slice(5):match;const alias=Object.keys(aliases).find(a=>a.toLowerCase()===name.toLowerCase());return (withPrefix?'with the ':'')+(aliases[alias]??name);});}
export function describePattern(glyph) {return Array.from(glyph.normalize('NFD')).map(ch=>shapeDescriptions[ch]??markDescriptions[ch]??'additional mark').join(', ');}
// Scored options have neutral geometry and never announce vowel position or name.
export function describeScoredPattern(glyph){const marks={'\u05b0':'two dots in a vertical pair','\u05b1':'three-dot group and two-dot pair','\u05b2':'line and two-dot pair','\u05b3':'line with stem and two-dot pair','\u05b4':'single dot','\u05b5':'two dots in a horizontal pair','\u05b6':'three dots in a triangle','\u05b7':'short line','\u05b8':'short line with stem','\u05b9':'single dot','\u05ba':'single dot','\u05bb':'three dots in a diagonal group','\u05bc':'single dot','\u05c1':'single dot','\u05c2':'single dot'};return Array.from(glyph.normalize('NFD')).map(ch=>shapeDescriptions[ch]??marks[ch]??'additional mark').join(', ');}
export const PRACTICE_HINT='Compare the entire patterns carefully. This is practice rather than an unaided point.';
export function shuffled(items,rng=Math.random) {
  const out=[...items];
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
const vowelById = Object.fromEntries(vowels.map(v=>[v.id,v]));
const letterName = Object.fromEntries(letters.map(([g,n])=>[g,n]));
export const patterns=Object.freeze(COMBINATION_LETTERS.flatMap(([letter,name])=>BASIC_VOWELS.map(vowel=>{
  const sample=makeSample(letter,vowel);
  return {id:letter+':'+vowel,letter,vowel, glyph:sample.display, label:name+' with '+vowelById[vowel].name,variant:'primary'};
})));
const patternMap=new Map(patterns.map(p=>[p.id,p]));
const variantPatterns=Object.freeze(['ב','כ','פ','ש'].flatMap(letter=>letterVariants(letter).flatMap(([variant,name])=>['qamatz','patach','hiriq','segol'].map(vowel=>({
  id:letter+':'+variant+':'+vowel,letter,vowel,variant,glyph:makeSample(letter,vowel,variant).display,label:name.split(' (')[0]+' with '+vowelById[vowel].name,
})))));
export const CHILD_CUES=Object.freeze({
  qamatz:"AH · doctor’s T-shaped stick with a handle below",patach:"AH · doctor’s tongue-depressor stick below",
  hiriq:"EEE · pea under the letter",segol:"EH · three eggs below",
  tsere:"AY as in brake · two side-by-side dots below",holam:"OH · dot OVER the letter",
  qubutz:"OOO · three-dot staircase below","vav-holam":"OH · dot OVER Vav",shuruk:"OOO · ball in Vav’s belly",
  sheva:"Stacked dots · two tiny lights, sometimes silent (shape only)",
  "hataf-patach":"Quick AH · stick with two tiny lights",
  "hataf-segol":"Quick EH · three eggs with two tiny lights",
  "hataf-qamatz":"Quick O · handled stick with two tiny lights",
});
const markHint=id=>id==='patach'?'AH: imagine the doctor holding a tongue depressor and saying “ahh.” One horizontal stick.':id==='qamatz'?'AH in these practice patterns: a doctor’s stick with a small handle below. Some complete words with qamatz have an O sound.':id==='tsere'?'Tsere: two side-by-side dots; AY as in brake is our classroom cue.':id==='segol'?'Segol: Three Eggs, eh as in egg.':vowelById[id]?.cue||'Compare the marks carefully.';
const confusable={ 'א':'ע','ע':'א','ב':'כ','כ':'ב','ד':'ר','ר':'ד','ה':'ח','ח':'ה','ו':'ן','ז':'ו','ט':'ס','ס':'ט','י':'ל','ל':'י','מ':'ס','נ':'ג','ג':'נ','פ':'כ','צ':'ע','ק':'ה','ש':'מ','ת':'ח' };
function options(target,pool,count,rng) {
  const unique=new Map([[target.glyph??target.id,target]]);
  for(const p of pool) if(!unique.has(p.glyph??p.id)&&unique.size<count)unique.set(p.glyph??p.id,p);
  if(unique.size!==count)throw Error('Not enough distinct options');
  return shuffled([...unique.values()],rng);
}
function cueLabel(p,formal){return formal?p.label:letterName[p.letter]+' with the '+GAME_VOWEL_NAMES[p.vowel];}
function childOption(option,formal){return option.glyph&&!formal&&option.vowel?{...option,label:cueLabel(option,formal)}:option;}
function recognition(target,count,rng,formal){
  const sameLetter=shuffled(patterns.filter(p=>p.letter===target.letter&&p.vowel!==target.vowel),rng);
  const lookalike=patternMap.get(confusable[target.letter]+':'+target.vowel);
  const similar=[...sameLetter.slice(0,2),...lookalike?[lookalike]:[],...shuffled(patterns.filter(p=>p.vowel===target.vowel&&p.letter!==target.letter),rng),...sameLetter];
  return {kind:'recognition',prompt:'Find '+cueLabel(target,formal)+'.',answer:target.id,options:options(target,similar,count,rng).map(o=>childOption(o,formal)),explanation:target.label+' is '+target.glyph+'. '+markHint(target.vowel),hint:markHint(target.vowel)};
}
function identifyMark(target,count,rng,formal){
  const correct={id:target.vowel,label:formal?vowelById[target.vowel].name:GAME_VOWEL_NAMES[target.vowel]};
  const rest=shuffled(BASIC_VOWELS.filter(id=>id!==target.vowel).map(id=>({id,label:formal?vowelById[id].name:GAME_VOWEL_NAMES[id]})),rng);
  return {kind:'mark',prompt:'Which vowel mark is attached to this letter?',promptGlyph:target.glyph,answer:correct.id,options:options(correct,rest,count,rng),explanation:target.label+'. '+markHint(target.vowel),hint:'Look at the mark above or below the letter, rather than the letter itself.'};
}
function transferMark(target,count,rng,formal){
  const other=shuffled(COMBINATION_LETTERS.map(([letter])=>letter).filter(l=>l!==target.letter),rng)[0];
  const correct=patternMap.get(other+':'+target.vowel);
  const distractors=shuffled(patterns.filter(p=>p.letter===other&&p.vowel!==target.vowel),rng);
  return {kind:'transfer',prompt:'Which '+letterName[other]+' has the same vowel mark as this pattern?',promptGlyph:target.glyph,answer:correct.id,options:options(correct,distractors,count,rng).map(o=>childOption(o,formal)),explanation:target.glyph+' and '+correct.glyph+' share '+vowelById[target.vowel].name+'. '+markHint(target.vowel),hint:'Compare where the vowel sits and its shape. The consonant changes.'};
}
function identifyVariant(target,count,rng,formal){
  const rest=shuffled(variantPatterns.filter(p=>p.letter===target.letter&&p.id!==target.id),rng);
  return {kind:'variant',prompt:'Find '+(formal?target.label:target.label.split(' with ')[0]+' with the '+GAME_VOWEL_NAMES[target.vowel])+'.',answer:target.id,options:options(target,rest,count,rng),explanation:target.glyph+' is '+target.label+'. Both the vowel and the consonant dot pattern matter.',hint:'Compare the inside dot or right/left top dot as well as the vowel.'};
}
function finalQuestion(target,rng){
  const correct={id:target.letter,glyph:target.letter,label:'Final '+target.name};
  return {kind:'final',prompt:'Find the final form of '+target.name+'.',promptGlyph:target.normal,answer:correct.id,options:options(correct,finals.filter(f=>f!==target).map(f=>({id:f.letter,glyph:f.letter,label:'Final '+f.name})),5,rng),explanation:target.normal+' becomes '+target.letter+' at the end of a word, as in '+target.word+' ('+target.meaning+').',hint:'Look for the ending form used at the end of a word.'};
}
function carrierQuestion(id,count,rng,formal){
  const target={id,letter:'ו',vowel:id,glyph:id==='shuruk'?'וּ':'וֹ',label:id==='shuruk'?'Shuruk':'Vav with Holam'};
  const pool=[{id:'vav-holam',letter:'ו',vowel:'vav-holam',glyph:'וֹ',label:'Vav with Holam'},
    {id:'shuruk',letter:'ו',vowel:'shuruk',glyph:'וּ',label:'Shuruk'},
    ...['qamatz','patach','hiriq','segol'].map(vowel=>({id:vowel,letter:'ו',vowel,glyph:makeSample('ו',vowel).display,label:'Vav with '+vowelById[vowel].name}))].filter(p=>p.id!==id);
  const label=formal?target.label:GAME_VOWEL_NAMES[id];
  return {kind:'carrier',prompt:'Find '+label+'.',answer:id,options:options(target,shuffled(pool,rng),count,rng).map(p=>childOption(p,formal)),explanation:target.glyph+' carries the vowel itself. '+(id==='shuruk'?'OOO: the ball is in Vav’s belly.':'OH: the dot is OVER Vav.')+' ('+target.label+'.)',hint:CHILD_CUES[id]};
}
function extraMarkQuestion(id,rng,formal){
  const p={id,letter:'א',vowel:id,glyph:makeSample('א',id).display,label:'Aleph with '+vowelById[id].name};
  const ids=['sheva','hataf-patach','hataf-segol','hataf-qamatz','patach','segol','qamatz'];
  const others=shuffled(ids.filter(v=>v!==id),rng).map(v=>({id:v,letter:'א',vowel:v,glyph:makeSample('א',v).display,label:'Aleph with '+vowelById[v].name}));
  return {kind:'extra-mark',prompt:'Find Aleph with '+(formal?vowelById[id].name:'the '+GAME_VOWEL_NAMES[id])+'.',answer:id,
    options:options(p,others,6,rng).map(o=>childOption(o,formal)),explanation:p.glyph+' is '+vowelById[id].name+'. '+CHILD_CUES[id]+'. '+vowelById[id].cue+'. Use your teacher’s model for complete words.',hint:'Compare the tiny stacked dots and any adjacent mark. These reduced signs are a shape exercise.'};
}
export function makeRound(mode='identify',rng=Math.random,formal=false){
  const config=MODES[mode];if(!config)throw Error('Choose a known mode');
  // Start the first practice round with the familiar exact example; the answer slot is shuffled.
  const first=patternMap.get('א:qamatz');
  const rest=shuffled(patterns.filter(p=>p!==first),rng);
  if(mode==='study'||mode==='identify'){const questions=[...[first,...rest.slice(0,config.rounds-3)].map(p=>recognition(p,config.choices,rng,formal)),carrierQuestion('shuruk',config.choices,rng,formal),carrierQuestion('vav-holam',config.choices,rng,formal)];return questions.map(q=>!formal?{...q,explanation:childPatternName(q.explanation),hint:childPatternName(q.hint)}:q).map(q=>mode==='study'?{...q,options:q.options.map(o=>!formal&&o.vowel?{...o,label:o.label+' · '+CHILD_CUES[o.vowel]}:o)}:{...q,hint:PRACTICE_HINT});}
  const variants=shuffled(variantPatterns,rng),endings=shuffled(finals,rng);
  const mixed=[recognition(first,6,rng,formal),identifyMark(rest[0],6,rng,formal),transferMark(rest[1],6,rng,formal),
    identifyVariant(variants[0],6,rng,formal),finalQuestion(endings[0],rng),transferMark(rest[2],6,rng,formal),
    carrierQuestion('shuruk',6,rng,formal),carrierQuestion('vav-holam',6,rng,formal),identifyVariant(variants[1],6,rng,formal),
    finalQuestion(endings[1],rng),transferMark(rest[5],6,rng,formal),identifyMark(rest[6],6,rng,formal)];
  return (mode==='expert'?[...mixed,...shuffled(['sheva','hataf-patach','hataf-segol','hataf-qamatz'],rng).map(id=>extraMarkQuestion(id,rng,formal))]:mixed).map(q=>({...q,explanation:formal?q.explanation:childPatternName(q.explanation),hint:PRACTICE_HINT}));
}
// Revisit only questions that needed help, with the same correct pattern but
// freshly shuffled answer positions. Never carry a guided positional hint over.
export function makePracticeRound(questions,rng=Math.random) {
  return shuffled(questions,rng).map(q=>({...q,options:shuffled(q.options,rng),hint:PRACTICE_HINT}));
}
export function resultFor({answer,selected,hintUsed,scored}) {
  return {correct:answer===selected,point:Boolean(scored&&!hintUsed&&answer===selected)};
}
