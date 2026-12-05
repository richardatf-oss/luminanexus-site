"use strict";
const letters=Array.from("אבגדהוזחטיכלמנסעפצקרשת");
const names="Aleph Bet Gimel Dalet Hei Vav Zayin Chet Tet Yud Kaf Lamed Mem Nun Samech Ayin Pe Tsadi Qof Resh Shin Tav".split(" ");
const values=[1,2,3,4,5,6,7,8,9,10,20,30,40,50,60,70,80,90,100,200,300,400];
const finals={"ך":"כ","ם":"מ","ן":"נ","ף":"פ","ץ":"צ"};
const $=id=>document.getElementById(id);
const ph=i=>String.fromCodePoint(0x10900+i), sa=i=>String.fromCodePoint(0x0800+i);
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
const buttons=[];
function choose(i){
 buttons.forEach((b,j)=>b.setAttribute("aria-pressed",String(i===j)));
 $("selected").textContent=names[i]+" · Letter "+(i+1)+" of 22 · Numerical value "+values[i];
 $("comparison").replaceChildren();
 for(const [label,glyph,lang,cls] of [["Modern Hebrew",letters[i],"he","hebrew"],["Phoenician",ph(i),"phn",""],["Samaritan",sa(i),"smp",""]]){
  const card=node("article",undefined,"tile"),g=node("div",glyph,"glyph "+cls),codePoint="U+"+glyph.codePointAt(0).toString(16).toUpperCase().padStart(4,"0");
  g.lang=lang;g.dir="rtl";g.setAttribute("role","img");g.setAttribute("aria-label",label+" form corresponding to "+names[i]+" ("+codePoint+")");card.append(node("h3",label),g,node("p",codePoint,"muted"));$("comparison").append(card);
 }
}
letters.forEach((l,i)=>{const b=node("button");b.type="button";b.setAttribute("aria-label",names[i]);b.setAttribute("aria-pressed","false");b.append(node("b",l),node("small",names[i]));b.firstChild.lang="he";b.addEventListener("click",()=>choose(i));buttons.push(b);$("alphabet").append(b);});choose(0);
const catalog=[
["Frank Ruhl Libre","Modern Hebrew","Available · SIL Open Font License"],
["Proto-Sinaitic 13","Early alphabetic writing"],["Proto-Sinaitic 15","Early alphabetic writing"],["Ugaritic","Alphabetic cuneiform; different repertoire"],["Izbet Sartah","Early alphabetic inscription"],["Tel Zayit","Ancient abecedary"],["Gezer Calendar","Ancient agricultural inscription"],["Paleo Hebrew","General historical script style"],["Samaria Ostraca","Ancient Hebrew administrative inscriptions"],["Moabite Stone","Mesha Stele; Moabite"],["Tel Dan","Aramaic inscription"],["Siloam","Tunnel inscription"],["Hebrew Seals","Seal-inspired lettering"],["Ivory Pomegranate","Inscription-inspired lettering; authenticity disputed"],["Ketef Hinnom 2","Silver amulet inscription"],["Lachish 5","Ancient Hebrew ostracon"],["Yavneh Yam","Ostracon-inspired lettering"],["Isaiah Scroll","Dead Sea Scroll-inspired lettering"],["Nabataean","Aramaic writing tradition"],["Samaritan","Living Samaritan writing tradition"]];
for(const [name,context,status] of catalog){const a=node("article");a.append(node("h3",name),node("p",context),node("p",status||"Research catalog · verification pending","muted"));$("catalog").append(a);}
function convert(){let skipped=0;const map=$("script").value==="ph"?ph:sa;let out="";for(const ch of $("source").value.normalize("NFD")){const i=letters.indexOf(finals[ch]||ch);if(i>=0)out+=map(i);else if(/\s/u.test(ch))out+=ch;else if(/[\u0591-\u05c7]/u.test(ch))skipped++;else{out+=ch;}}$("converted").textContent=out;$("converted").lang=$("script").value==="ph"?"phn":"smp";$("lab-note").textContent=skipped?skipped+" Hebrew marks or punctuation omitted; final forms map to their base letters.":"Final forms map to their base letters; non-Hebrew characters are unchanged.";}
$("source").addEventListener("input",convert);$("script").addEventListener("change",convert);convert();
let current=-1,done=0,correct=0,solved=false;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function round(){let i;do{i=Math.floor(Math.random()*22);}while(i===current);current=i;solved=false;$("question").textContent=letters[i];$("question").setAttribute("aria-label","Hebrew letter "+names[i]);$("feedback").textContent="";$("next").disabled=true;$("answers").replaceChildren();const options=shuffle([i,...shuffle(letters.map((_,j)=>j).filter(j=>j!==i)).slice(0,3)]);for(const j of options){const b=node("button",ph(j));b.type="button";b.lang="phn";b.style.fontSize="2rem";b.setAttribute("aria-label","Phoenician letter corresponding to Hebrew "+names[j]);b.addEventListener("click",()=>{if(solved)return;if(j===i){solved=true;done++;correct++;$("feedback").textContent="Correct! "+names[i]+".";Array.from($("answers").children).forEach(x=>x.disabled=true);$("next").disabled=false;$("next").focus();$("score").textContent=correct+" letters matched";}else{$("feedback").textContent="Not quite. Try another shape.";b.disabled=true;$("answers").querySelector("button:not(:disabled)")?.focus();}});$("answers").append(b);}}
$("next").addEventListener("click",()=>{round();$("answers").firstChild.focus();});round();
