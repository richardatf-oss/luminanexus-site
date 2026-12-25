import {letters as alphabet,finals as alphabetFinals} from './letter-lab-model.js';

export const letters=[
  ...alphabet.map(([letter,name])=>({letter,name})),
  ...alphabetFinals.map(({letter,name})=>({letter,name:'Final '+name})),
];
export const scripts=[
  {id:'modern',name:'Modern square Hebrew',className:'',start:null},
  {id:'sacred',name:'Ktav Ashurit · Shlomo Stam',className:'sacred',start:null},
  {id:'rashi',name:'Rashi Hebrew print',className:'rashi',start:null},
  {id:'hebrew-cursive',name:'Modern Hebrew handwriting type',className:'hebrew-cursive',start:null},
  {id:'ancient',name:'Phoenician block',className:'ancient',start:0x10900},
  {id:'aramaic',name:'Imperial Aramaic',className:'aramaic',start:0x10840},
  {id:'samaritan',name:'Samaritan',className:'samaritan',start:0x800},
];
const finalForms={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
// Reuse Letter Lab's already reviewed final-form vocabulary rather than
// maintaining a second spelling/pronunciation list.
function finalExample(id,letter,notice){
  const entry=alphabetFinals.find(item=>item.letter===letter);
  return {id,pointed:entry.word,say:entry.say,meaning:entry.meaning,notice};
}

export const words=[
  {id:'light',pointed:'אוֹר',say:'or',meaning:'light',notice:'Vav stays in the spelling when the vowel points are hidden. A consonant letter and a vowel mark are different things.'},
  {id:'peace',pointed:'שָׁלוֹם',say:'shalom',meaning:'peace',notice:'Notice the final Mem in modern Hebrew. The corresponding historical characters use their ordinary Mem forms.'},
  {id:'king',pointed:'מֶלֶךְ',say:'melekh',meaning:'king',notice:'Final Kaf becomes the ordinary Kaf alphabet position in the other columns. These are letter correspondences, not ancient pronunciation recordings.'},
  {id:'father',pointed:'אָב',say:'av',meaning:'father',notice:'Two consonant letters can form a word. Hiding the points removes reading marks without changing the consonant spelling.'},
  {id:'mother',pointed:'אֵם',say:'em',meaning:'mother',notice:'Compare this word with av. The first consonant is Aleph in both, while the vowel and final consonant differ.'},
  finalExample('son','ן','Notice Final Nun in modern Hebrew. Select it below to compare its written final form with the ordinary historical alphabet position.'),
  finalExample('silver','ף','Notice Final Peh in modern Hebrew. The historical columns correspond to the regular Peh alphabet position, not a separate final letter.'),
  finalExample('tree','ץ','Notice Final Tsadi in modern Hebrew. Compare the final shape with the letter’s ordinary position in the historical scripts.'),

];
export function consonants(text){return String(text).normalize('NFD').replace(/[\u0591-\u05c7]/gu,'').normalize('NFC');}
export function spellInScript(text,scriptId,{showVowels=false}={}){
  const script=scripts.find(item=>item.id===scriptId);
  if(!script)throw new Error('Unknown script');
  const plain=consonants(text);
  if(!plain || !Array.from(plain).every(char=>char===' ' || letters.some(item=>item.letter===(finalForms[char]||char))))throw new Error('Use Hebrew consonants and spaces.');
  if(['modern','sacred','rashi','hebrew-cursive'].includes(scriptId))return showVowels?String(text).normalize('NFC'):plain;
  return Array.from(plain,char=>{
    if(char===' ')return char;
    const index=letters.findIndex(item=>item.letter===(finalForms[char]||char));
    return String.fromCodePoint(script.start+index);
  }).join('');
}
export const regularLetter=letter=>finalForms[letter]||letter;
export const trails=[
  {id:'first-look',title:'First look · about 5 minutes',intro:'Start with shapes. No Hebrew reading experience is needed.',steps:[
    {href:'#compare',text:'Choose Aleph, then Bet. Describe one visible difference in two columns.'},
    {href:'#word-desk',text:'Choose “light.” Count its consonant letters from right to left.'},
    {href:'#artifacts',text:'Find something written on stone and something written on a portable object.'},
  ]},
  {id:'word-reader',title:'Follow a word · about 10 minutes',intro:'Look at spelling, final forms, and reading marks.',steps:[
    {href:'#word-desk',text:'Choose “peace.” Hide and show the modern vowel marks. Which letters remain?'},
    {href:'#word-desk',text:'Choose “king.” Find the final Kaf and inspect its ordinary alphabet position.'},
    {href:'#timeline',text:'Find the manuscript stop. Explain why a vowel mark is not a new consonant letter.'},
  ]},
  {id:'curator',title:'Think like a curator · about 15 minutes',intro:'Build a careful claim from an object and its source.',steps:[
    {href:'#artifacts',text:'Filter for manuscripts. Open a source and compare its real writing with a digital character.'},
    {href:'#reading-room',text:'Name the object, writing material, script evidence, and one unanswered question.'},
    {href:'#curator-challenge',text:'Try the challenge. Explain why script alone does not establish language or an exact date.'},
  ]},
];

// Pass only the explicitly selected public spelling, not notes or reading history.
export function ivritCodeWordUrl(source){
  if(typeof source!=='string'||!source||source.length>128||!/^\p{Script=Hebrew}+$/u.test(source)||!/[א-ת]/u.test(source))throw new Error('Choose a short Hebrew word.');
  return 'https://ivritcode.org/?source='+encodeURIComponent(source)+'#try';
}
