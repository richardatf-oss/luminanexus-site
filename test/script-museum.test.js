import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {letters,scripts,words,consonants,spellInScript,regularLetter,trails} from '../public/script-museum-model.js';

test('all 27 selectable forms cover the 22 historical positions and five final forms',()=>{
  assert.equal(letters.length,27);assert.equal(scripts.length,7);
  const regular=letters.filter(item=>!item.name.startsWith('Final '));
  const finals=letters.filter(item=>item.name.startsWith('Final '));
  assert.equal(regular.length,22);assert.equal(finals.length,5);
  for(const script of scripts.filter(item=>item.start)){
    const mapped=spellInScript(regular.map(item=>item.letter).join(''),script.id);
    assert.equal(Array.from(mapped).length,22);
    assert.deepEqual(Array.from(mapped,char=>char.codePointAt(0)),Array.from({length:22},(_,i)=>script.start+i));
    for(const item of finals)assert.equal(spellInScript(item.letter,script.id),spellInScript(regularLetter(item.letter),script.id));
  }
  assert.equal(spellInScript('ךםןףץ','modern'),'ךםןףץ');
  assert.equal(spellInScript('ךםןףץ','sacred'),'ךםןףץ');
  for(const style of ['rashi','hebrew-cursive'])assert.equal(spellInScript('ךםןףץ',style),'ךםןףץ');
  assert.equal(spellInScript('אב','ancient'),'𐤀𐤁');
});
test('museum page includes labeled examples, the Ktav Ashurit proof, and timeline specimens',()=>{
  const html=readFileSync(new URL('../public/script-museum.html',import.meta.url),'utf8');
  const examples=html.split('<section class="page-section" id="script-examples"')[1]?.split('</section>')[0];
  assert.ok(examples,'quick-look script examples section exists');
  for(const label of ['Modern square Hebrew','Ktav Ashurit · Shlomo Stam','Phoenician','Imperial Aramaic','Samaritan'])assert.ok(examples.includes(label),`missing quick-look example: ${label}`);
  assert.ok(examples.includes('𐤀')&&examples.includes('𐡀')&&examples.includes('ࠀ'),'quick look includes historical Unicode glyphs');
  assert.ok(html.includes('Seven Hebrew Ktav Ashurit letters, each with three tagin'),'crowned specimen has an accessible Ktav Ashurit description');
  assert.ok(existsSync(new URL('../public/images/tagin-ktav-ashurit-proof.png',import.meta.url)),'crowned proof image is present');
  assert.ok(html.includes('<details id="tagin-practice" hidden>'),'crown-recognition exercise stays hidden until the scribal font loads');
  const museumScript=readFileSync(new URL('../public/script-museum.js',import.meta.url),'utf8');
  assert.ok(museumScript.includes('taginPractice.hidden=false')&&museumScript.includes('taginPractice.hidden=true'),'crown-recognition exercise follows the font-load result');
  const timeline=html.split('<section class="page-section" id="timeline"')[1]?.split('<section class="page-section" id="tagin"')[0];
  assert.ok(timeline,'script timeline section exists');
  for(const glyph of ['𐤀','𐡀','ࠀ','בְּרֵאשִׁית'])assert.ok(timeline.includes(glyph),`timeline specimen is missing: ${glyph}`);
  const extended=html.split('<section class="page-section" id="extended-scripts"')[1]?.split('</section>')[0];
  assert.ok(extended,'extended script examples section exists');
  for(const sample of ['𐎀','𐢁','משנה','שלום','Sinai 345 Proto-Sinaitic inscription'])assert.ok(extended.includes(sample),`extended script example is missing: ${sample}`);
  for(const style of ['id="rashi"','id="hebrew-cursive"','id="word-rashi"','id="word-hebrew-cursive"'])assert.ok(html.includes(style),`missing interactive type-style specimen: ${style}`);
  assert.ok(html.includes('Rashi and cursive are type styles for Hebrew characters, not separate ancient scripts.'),'type styles are distinguished from historical scripts');
  for(const section of ['compare','word-desk']){
    const content=html.split(`id="${section}"`)[1]?.split('</section>')[0];
    assert.ok(content?.includes('Hebrew forms and type styles')&&content.includes('Related historical script correspondences'),`${section} separates Hebrew type styles from historical scripts`);
  }
  for(const asset of ['NotoSansUgaritic-Regular.ttf','NotoSansNabataean-Regular.ttf','NotoRashiHebrew-Regular.ttf','GveretLevin-Regular.ttf','GveretLevin-OFL.txt'])assert.ok(existsSync(new URL(`../public/fonts/${asset}`,import.meta.url)),`missing specimen font asset: ${asset}`);
});
test('reading marks belong to Hebrew type-style views; final forms map to ordinary historical alphabet positions',()=>{
  assert.equal(consonants('שָׁלוֹם'),'שלום');
  assert.equal(spellInScript('מֶלֶךְ','modern',{showVowels:true}),'מֶלֶךְ');
  assert.equal(spellInScript('מֶלֶךְ','modern'),'מלך');
  assert.equal(spellInScript('מֶלֶךְ','ancient'),'𐤌𐤋𐤊');
  assert.equal(spellInScript('מלכ','ancient'),spellInScript('מלך','ancient'));
  for(const word of words){
    for(const script of scripts.filter(item=>item.start)){
      const spelling=spellInScript(word.pointed,script.id,{showVowels:true});
      assert.doesNotMatch(spelling,/[\u0590-\u05ff]/u);
      assert.equal(Array.from(spelling).length,consonants(word.pointed).length);
    }
  }
  for(const [final,normal] of Object.entries({'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'}))assert.equal(regularLetter(final),normal);
});
test('unknown input is rejected, spaces are preserved, and visit trails target real museum activities',()=>{
  assert.throws(()=>spellInScript('abc','ancient'));assert.throws(()=>spellInScript('','modern'));assert.throws(()=>spellInScript('אב','missing'));
  assert.equal(spellInScript('אב אם','ancient'),'𐤀𐤁 𐤀𐤌');
  assert.equal(new Set(words.map(word=>word.id)).size,words.length);
  const html=readFileSync(new URL('../public/script-museum.html',import.meta.url),'utf8');
  const sections=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>'#'+match[1]));
  for(const trail of trails){assert.equal(trail.steps.length,3);assert.ok(trail.steps.every(step=>sections.has(step.href)));}
});

test('Word Desk examples include all five final forms using the existing classroom spellings',async()=>{
  const {finals}=await import('../public/letter-lab-model.js');
  for(const final of finals){
    const example=words.find(w=>consonants(w.pointed).endsWith(final.letter));
    assert.ok(example,`missing example for ${final.name}`);
    if(['ן','ף','ץ'].includes(final.letter))assert.equal(example.pointed.normalize('NFC'),final.word.normalize('NFC'));
    assert.equal(spellInScript(final.letter,'modern'),final.letter);
    assert.equal(spellInScript(final.letter,'sacred'),final.letter);
    for(const script of scripts.filter(item=>item.start)){
      assert.equal(spellInScript(final.letter,script.id),spellInScript(final.normal,script.id));
    }
  }
});
