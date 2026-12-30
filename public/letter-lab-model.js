export const letters = [
  ['א','Aleph',''],['ב','Bet','b'],['ג','Gimel','g'],['ד','Dalet','d'],
  ['ה','Hei','h'],['ו','Vav','v'],['ז','Zayin','z'],['ח','Chet','kh'],
  ['ט','Tet','t'],['י','Yod','y'],['כ','Kaf','k'],['ל','Lamed','l'],
  ['מ','Mem','m'],['נ','Nun','n'],['ס','Samekh','s'],['ע','Ayin',''],
  ['פ','Peh','p'],['צ','Tsadi','ts'],['ק','Qof','k'],['ר','Resh','r'],
  ['ש','Shin','sh'],['ת','Tav','t'],
];
export const finals = [
  {letter:'ך',normal:'כ',name:'Kaf',word:'מֶלֶךְ',say:'melekh',meaning:'king'},
  {letter:'ם',normal:'מ',name:'Mem',word:'יָם',say:'yam',meaning:'sea'},
  {letter:'ן',normal:'נ',name:'Nun',word:'בֵּן',say:'ben',meaning:'son'},
  {letter:'ף',normal:'פ',name:'Peh',word:'כֶּסֶף',say:'kesef',meaning:'silver; money'},
  {letter:'ץ',normal:'צ',name:'Tsadi',word:'עֵץ',say:'ets',meaning:'tree'},
];
export const vowels = [
  {id:'qamatz',name:'Qamatz',mark:'ָ',sound:'a',cue:'ah in these practice examples; qamatz can sound o in particular words'},
  {id:'patach',name:'Patach',mark:'ַ',sound:'a',cue:'ah · Stick Vowel'},
  {id:'hiriq',name:'Hiriq (Chirik)',mark:'ִ',sound:'i',cue:'ee · Pea Vowel'},
  {id:'segol',name:'Segol',mark:'ֶ',sound:'e',cue:'eh · Three Eggs'},
  {id:'tsere',name:'Tsere',mark:'ֵ',sound:'e',cue:'AY as in brake, our classroom mnemonic; many modern speakers use EH'},
  {id:'holam',name:'Holam',mark:'ֹ',sound:'o',cue:'oh · dot over the letter'},
  {id:'qubutz',name:'Qubutz',mark:'ֻ',sound:'u',cue:'OOO · staircase vowel'},
  {id:'vav-holam',name:'Vav with Holam',mark:'וֹ',sound:'o',carrier:true,cue:'oh · Vav carries the vowel'},
  {id:'shuruk',name:'Shuruk',mark:'וּ',sound:'u',carrier:true,cue:'oo · the inside dot belongs to Vav'},
  {id:'sheva',name:'Sheva',mark:'ְ',sound:'',contextual:true,cue:'very short or silent, depending on the word; use a word and your teacher’s model'},
  {id:'hataf-patach',name:'Hataf Patach',mark:'ֲ',sound:'a',reduced:true,cue:'reduced ah; practice with a guttural letter'},
  {id:'hataf-segol',name:'Hataf Segol',mark:'ֱ',sound:'e',reduced:true,cue:'reduced eh; practice with a guttural letter'},
  {id:'hataf-qamatz',name:'Hataf Qamatz',mark:'ֳ',sound:'o',reduced:true,cue:'reduced o in this classroom model; pronunciation traditions differ'},
];
const variants = {
  'ב':[['primary','Bet (b)','בּ','b'],['alternate','Vet (v)','ב','v']],
  'כ':[['primary','Kaf (k)','כּ','k'],['alternate','Khaf (kh)','כ','kh']],
  'פ':[['primary','Peh (p)','פּ','p'],['alternate','Feh (f)','פ','f']],
  'ש':[['primary','Shin (sh)','שׁ','sh'],['alternate','Sin (s)','שׂ','s']],
};
export const letterVariants = letter => variants[letter] || [];
export function vowelAvailability(letter, vowelId) {
  const vowel = vowels.find(item=>item.id===vowelId);
  const entry = letters.find(item=>item[0]===letter);
  const final = finals.find(item=>item.letter===letter);
  if (!vowel) return {allowed:false,message:'Choose one of the vowel signs in this lab.'};
  if (final) return {allowed:false,message:`Final ${final.name} is shown at the end of a word. Choose “Practice regular ${final.name}” to try vowels.`};
  if (!entry) return {allowed:false,message:'Choose a Hebrew letter first.'};
  if (vowel.reduced && !'אהחע'.includes(letter)) return {allowed:false,message:`${vowel.name} with ${entry[1]} is not used in this lab’s beginner exercises. Try Aleph, Hei, Chet, or Ayin. Complete words and reading traditions can include exceptions.`};
  return {allowed:true,message:''};
}
export const canUseVowel = (letter,vowelId) => vowelAvailability(letter,vowelId).allowed;
export function makeSample(letter, vowelId='qamatz', variant='primary') {
  const final = finals.find(item=>item.letter===letter);
  if(final) return {display:final.word,letterName:'Final '+final.name,say:final.say,canHear:true,final,
    note:`Final ${final.name} belongs at the end of a word. Here is ${final.say}, meaning ${final.meaning}. Switch to its regular form to practice vowels.`};
  const entry=letters.find(item=>item[0]===letter);
  if(!entry) throw new Error('Unknown Hebrew letter');
  if(!canUseVowel(letter,vowelId)) throw new Error('Choose a supported letter and vowel practice pattern');
  const vowel=vowels.find(item=>item.id===vowelId);
  const choice=letterVariants(letter).find(item=>item[0]===variant) || letterVariants(letter)[0];
  const base=choice?.[2] || letter;
  const consonant=choice?.[3] ?? entry[2];
  let display=(base+vowel.mark).normalize('NFC');
  let say=consonant+vowel.sound;
  let note=vowel.cue;
  if(letter==='ו' && ['holam','vav-holam','shuruk'].includes(vowelId)) {
    display=vowelId==='shuruk'?'וּ':'וֹ';say=vowel.sound;
    note='Here Vav carries the vowel itself. Read '+say+'; do not add a separate v sound.';
  }
  return {display,letterName:choice?.[1] || entry[1],say:vowel.contextual?'Use a word-level model':say,
    canHear:!vowel.contextual,note,vowel};
}
