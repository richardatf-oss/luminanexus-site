import test from 'node:test';
import assert from 'node:assert/strict';
import {MAM_VERSION,MAM_TITLE,corpusKey,exactVersion,canonBook,validateShape,validateChapter,normalizeWithOffsets,findSpans,editionCitation,chapterHash,manifestHash} from '../public/torah-corpus-integrity.js';
const book={name:'Genesis',n:50};
const ctx={book,chapter:1,version:MAM_VERSION,expected:3,dataset:corpusKey('Torah',MAM_VERSION),retrievedAt:'2026-12-19T00:00:00Z',requestUrl:'https://example.invalid/text',shapeUrl:'https://example.invalid/shape'};
function fixture(){return {indexTitle:'Genesis',ref:'Genesis 1',sections:[1],toSections:[1],warnings:[],versions:[{versionTitle:MAM_TITLE,language:'he',versionSource:'https://he.wikisource.org/',license:'CC-BY-SA',text:['אָב־בֵּן׃','מֶלֶךְ','שָׁלוֹם']}]};}
test('explicit edition only; legacy datasets are isolated',()=>{assert.equal(exactVersion(MAM_VERSION),MAM_TITLE);assert.throws(()=>exactVersion('source'));assert.throws(()=>exactVersion('hebrew'));assert.notEqual(corpusKey('Torah',MAM_VERSION),corpusKey('Tanakh',MAM_VERSION));});
test('canonical combined books are mapped',()=>{assert.equal(canonBook('II Samuel'),'Samuel');assert.equal(canonBook('Ezra'),'Ezra–Nehemiah');assert.equal(canonBook('Malachi'),'The Twelve');assert.equal(canonBook('Genesis'),'Genesis');});
test('shape requires exact book and count',()=>{const row={title:'Genesis',book:'Genesis',length:50,chapters:Array(50).fill(3)};assert.equal(validateShape([row],book).length,50);assert.throws(()=>validateShape({...row,length:49},book));assert.throws(()=>validateShape({...row,chapters:[...row.chapters.slice(0,49),0]},book));assert.throws(()=>validateShape({...row,book:'Exodus'},book));assert.throws(()=>validateShape([row,row],book));});
test('exact edition, chapter, source and license; preserve delivered text',()=>{const r=validateChapter(fixture(),ctx);assert.equal(r.verses.length,3);assert.equal(r.verses[1].text,'מֶלֶךְ');assert.equal(r.verses[1].letters,'מלכ');assert.equal(r.verses[2].ref,'Genesis 1:3');assert.equal(r.verses[2].source.ref,'Genesis 1:3');assert.equal(r.verses[2].source.title,MAM_TITLE);assert.equal(r.rawSlots[0],'אָב־בֵּן׃');});
test('reject wrong book, chapter and verse-level response',()=>{for(const change of [{indexTitle:'Exodus'},{ref:'Genesis 2'},{sections:[1,2]},{toSections:[2]}])assert.throws(()=>validateChapter({...fixture(),...change},ctx));});
test('reject fallback or ambiguous Hebrew editions and non-Hebrew language',()=>{for(const change of [{versionTitle:'Different'},{language:'en'},{license:''},{versionSource:''},{license:'CC-BY-NC'}]){const f=fixture();Object.assign(f.versions[0],change);assert.throws(()=>validateChapter(f,ctx));}const f=fixture();f.versions.push(f.versions[0]);assert.throws(()=>validateChapter(f,ctx));});
test('reject provider warning',()=>assert.throws(()=>validateChapter({...fixture(),warnings:[{code:101}]},ctx)));
test('reject shortened, extra or nested chapter arrays',()=>{for(const text of [['אב','גד'],['אב','גד','הו','זח'],[['אב'],'גד','הו']]){const f=fixture();f.versions[0].text=text;assert.throws(()=>validateChapter(f,ctx));}});
test('blank verse remains numbered gap without shifting next citation',()=>{const f=fixture();f.versions[0].text[1]='';const r=validateChapter(f,ctx);assert.deepEqual(r.missingSegments,[2]);assert.deepEqual(r.verses.map(v=>v.verse),[1,3]);});
test('reject unexpected markup',()=>{const f=fixture();f.versions[0].text[1]='<b>אב</b>';assert.throws(()=>validateChapter(f,ctx));});
test('grapheme offsets preserve niqqud, accent, final forms, punctuation',()=>{const text='😀 אָֽב־בֵּן׃';const map=normalizeWithOffsets(text);assert.equal(map.letters,'אבבנ');const hits=findSpans(text,'בבן');assert.equal(hits.length,1);assert.equal(hits[0].text,'ב־בֵּן');assert.equal(text.slice(hits[0].start,hits[0].end),hits[0].text);});
test('overlapping matches and no-match',()=>{assert.equal(findSpans('אאא','אא').length,2);assert.deepEqual(findSpans('אב','ג'),[]);assert.deepEqual(findSpans('אב',''),[]);});
test('edition-specific verse link',()=>{const u=new URL(editionCitation('I Samuel 1:2',MAM_TITLE));assert.equal(decodeURIComponent(u.pathname),'/I_Samuel_1.2');assert.equal(u.searchParams.get('vhe'),'hebrew|Miqra_according_to_the_Masorah');});
test('content hash stable across retrieval timestamps and changes on text mutation',async()=>{const a=validateChapter(fixture(),ctx),b=validateChapter(fixture(),{...ctx,retrievedAt:'2026-12-20'});assert.equal(await chapterHash(a),await chapterHash(b));const f=fixture();f.versions[0].text[1]='מלך';assert.notEqual(await chapterHash(a),await chapterHash(validateChapter(f,ctx)));});
test('manifest SHA-256 is deterministic and changes for changed chapter',async()=>{const c={book:'Genesis',chapter:1,expected:3,hash:await chapterHash(validateChapter(fixture(),ctx)),missingSegments:[]};assert.equal((await manifestHash([c])).length,64);assert.equal(await manifestHash([c]),await manifestHash([{...c,updated:'new'}]));assert.notEqual(await manifestHash([c]),await manifestHash([{...c,hash:'changed'}]));});
test('declared canon maps 39 provider books to 24 canonical books and 929 chapter slots',async()=>{
 const {BOOKS,TORAH_BOOKS}=await import('../public/torah-corpus-integrity.js');
 assert.equal(BOOKS.length,39);assert.equal(new Set(BOOKS.map(b=>canonBook(b.name))).size,24);
 assert.equal(BOOKS.reduce((n,b)=>n+b.n,0),929);
 assert.equal(TORAH_BOOKS.length,5);assert.equal(TORAH_BOOKS.reduce((n,b)=>n+b.n,0),187);
});
test('pinned source has all 39 books, 929 chapters and 23206 slots',async()=>{
 const {MAM_EXPECTED_COUNTS,MAM_NATIVE_ABSENT}=await import('../public/torah-corpus-mam-manifest.js');
 const all=Object.values(MAM_EXPECTED_COUNTS);
 assert.equal(all.length,39);assert.equal(all.flat().length,929);assert.equal(all.flat().reduce((a,b)=>a+b,0),23206);
 assert.deepEqual(MAM_NATIVE_ABSENT,['Joshua 21:36','Joshua 21:37']);
});
test('live shape gate rejects drift even when chapter count remains valid',async()=>{
 const {MAM_EXPECTED_COUNTS}=await import('../public/torah-corpus-mam-manifest.js');
 const {validatePinnedShape}=await import('../public/torah-corpus-integrity.js');
 const row={title:'Genesis',book:'Genesis',length:50,chapters:[...MAM_EXPECTED_COUNTS.Genesis]};
 assert.deepEqual(validatePinnedShape(row,book,MAM_VERSION),row.chapters);
 row.chapters[0]--;
 assert.throws(()=>validatePinnedShape(row,book,MAM_VERSION),/differs from pinned/);
});
test('known Joshua placeholders preserve numbering and reject contradictory live Hebrew',()=>{
 const b={name:'Joshua',n:24};const f=fixture();f.indexTitle='Joshua';f.ref='Joshua 21';f.sections=[21];f.toSections=[21];f.versions[0].text=Array(45).fill('אב');
 f.versions[0].text[35]='—';f.versions[0].text[36]='';
 const c={...ctx,book:b,chapter:21,expected:45};
 const r=validateChapter(f,c);assert.deepEqual(r.declaredAbsent,[36,37]);assert.equal(r.verses.find(v=>v.verse===38).ref,'Joshua 21:38');assert.equal(r.missingSegments.length,0);
 f.versions[0].text[35]='אב';assert.throws(()=>validateChapter(f,c),/native-absent/);
});

test('live Sefaria v3 chapter coordinates are canonical strings',()=>{
 const f=fixture();f.sections=['1'];f.toSections=['1'];f.sectionRef='Genesis 1';f.isSpanning=false;
 assert.equal(validateChapter(f,ctx).verses.length,3);
 for(const bad of [{sections:['01']},{toSections:['2']},{sections:['1','1']},{sectionRef:'Genesis 1:1'},{isSpanning:true}])assert.throws(()=>validateChapter({...f,...bad},ctx));
});
test('live MAM spacing entities and parashah markers preserve raw audit text but do not contaminate verse letters',()=>{
 const f=fixture();const raw='אָב&thinsp;׀&thinsp;בֵּן׃&nbsp;{פ}';f.versions[0].text[0]=raw;
 const r=validateChapter(f,ctx);assert.equal(r.verses[0].rawText,raw);assert.equal(r.rawSlots[0],raw);
 assert.equal(r.verses[0].letters,'אבבנ');assert.equal(r.verses[0].text,'אָב\u2009׀\u2009בֵּן׃\u00a0');
 for(const bad of ['אב&unknown;','אב{ק}','<b>אב</b>']){f.versions[0].text[0]=bad;assert.throws(()=>validateChapter(f,ctx));}
});
