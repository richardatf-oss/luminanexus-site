import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {EVIDENCE_KIND_DESCRIPTIONS,LABS} from '../public/hidden-threads/study-data.js';
import {catalogProvenance,displayedHebrew,curatedSourceLinks,createDiscoveryStudyCard,createWordLabStudyCard,serializeSourceStudyCard,formatSourceStudyCard,studyCardDownload,SOURCE_STUDY_CARD_SCHEMA} from '../public/hidden-threads/source-study-card.js';

const bytes=readFileSync(new URL('../public/hidden-threads/gems.json',import.meta.url));
const records=JSON.parse(bytes);
const provenance=await catalogProvenance(bytes);

test('all curated discovery cards preserve exact curated classification, verse labels, blocks and catalog bytes deterministically',()=>{
  assert.equal(provenance.digestStatus,'computed');
  assert.equal(provenance.sha256,createHash('sha256').update(bytes).digest('hex'));
  assert.equal(provenance.byteLength,bytes.length);
  assert.ok(records.length>=32);
  for(const gem of records){
    const card=createDiscoveryStudyCard(gem,provenance),d=card.discovery;
    assert.equal(card.schema,SOURCE_STUDY_CARD_SCHEMA);
    assert.equal(card.cardType,'discovery-source-study');
    assert.equal(d.id,gem.id);assert.equal(d.title,gem.title);assert.equal(d.verseOrReferenceLabel,gem.verse);
    assert.equal(d.displayedWord.exactDisplay,gem.word);
    assert.equal(d.evidenceClassification.label,gem.kind);
    assert.equal(d.evidenceClassification.description,EVIDENCE_KIND_DESCRIPTIONS[gem.kind]);
    assert.deepEqual(d.evidenceClassification.explicitClassificationNotes,gem.blocks.filter(b=>b.heading==='Classification').map(b=>b.body));
    assert.deepEqual(d.sourceWitnesses.blocks.map(b=>({heading:b.heading,body:b.bodyMarkdown})),gem.blocks);
    assert.equal(d.studyPath,`/hidden-threads.html#gem-${gem.id}`);
    for(const token of d.displayedWord.normalization.hebrewTokens)assert.equal(gem.word.slice(token.startUTF16,token.endUTF16),token.exact);
    assert.equal(serializeSourceStudyCard(card),serializeSourceStudyCard(createDiscoveryStudyCard(gem,provenance)));
    const text=formatSourceStudyCard(card);
    assert.ok(text.includes(d.verseOrReferenceLabel)&&text.includes(d.displayedWord.exactDisplay)&&text.includes(provenance.sha256));
    assert.ok(text.includes('CURATED SOURCE WITNESSES'));
    assert.equal(studyCardDownload(card,'json').filename,`hidden-thread-${gem.id}-source-card.json`);
    assert.equal(studyCardDownload(card,'text').filename,`hidden-thread-${gem.id}-source-card.txt`);
  }
});
test('all 17 Word Lab cards preserve the exact selected form and its distinction from the alternate reading',()=>{
  let count=0;
  for(const lab of LABS){
    const gem=records.find(g=>g.id===lab.id);
    for(let idx=0;idx<lab.options.length;idx++){
      const card=createWordLabStudyCard(gem,lab,idx,provenance);
      assert.equal(card.cardType,'word-lab-source-study');
      assert.equal(card.wordLab.selectedIndex,idx);
      assert.equal(card.wordLab.selectedReading.displayedReading.exactDisplay,lab.options[idx].he);
      assert.equal(card.wordLab.selectedReading.readingStatus,lab.options[idx].actual);
      assert.equal(card.wordLab.selectedReading.note,lab.options[idx].note);
      assert.equal(card.wordLab.comparisonReadings.length,lab.options.length);
      assert.equal(card.discovery.verseOrReferenceLabel,gem.verse);
      assert.ok(formatSourceStudyCard(card).includes(lab.options[idx].actual));
      assert.equal(studyCardDownload(card,'json').filename,`hidden-thread-${gem.id}-lab-reading-${idx+1}-source-card.json`);
      count++;
    }
  }
  assert.equal(count,17);
  const fire=LABS.find(lab=>lab.id==='02'),gem=records.find(g=>g.id==='02');
  const experimental=createWordLabStudyCard(gem,fire,1,provenance);
  assert.equal(experimental.wordLab.selectedReading.readingStatus,'Experimental revocalization');
  assert.equal(experimental.wordLab.comparisonReadings[0].readingStatus,'Attested Hebrew word');
  assert.equal(experimental.discovery.evidenceClassification.label,'Coincidence');
});
test('Hebrew comparison tokens preserve final forms, maqaf boundaries, mixed scripts, and exact differing vowel labels',()=>{
  const input='𐤀 · בִּלְעָם בֶּן־בְּעֹר · ἄχι · שֵׁם · שָׁם';
  const comparison=displayedHebrew(input);
  assert.equal(comparison.exactDisplay,input);
  assert.deepEqual(comparison.normalization.hebrewTokens.map(token=>token.normalizedConsonants),['בלעם','בן','בער','שם','שם']);
  for(const token of comparison.normalization.hebrewTokens)assert.equal(input.slice(token.startUTF16,token.endUTF16),token.exact);
  assert.equal(comparison.normalization.hebrewTokens[3].exact,'שֵׁם');
  assert.equal(comparison.normalization.hebrewTokens[4].exact,'שָׁם');
  assert.deepEqual(displayedHebrew('מֶלֶךְ׃ אָב׀אֵם').normalization.hebrewTokens.map(t=>t.normalizedConsonants),['מלך','אב','אם']);
  assert.deepEqual(displayedHebrew('𐤀 · ἄχι · ash').normalization.hebrewTokens,[]);
});
test('source links remain curated references and manuscript evidence does not become a reconstructed or certain original',()=>{
  const gem=records.find(g=>g.id==='26'),card=createDiscoveryStudyCard(gem,provenance);
  assert.ok(card.discovery.sourceWitnesses.blocks.some(b=>b.links.some(l=>l.url==='https://commons.wikimedia.org/wiki/File:Raised_Nun_in_Judges_18.30.jpg')));
  assert.ok(card.discovery.evidenceClassification.explicitClassificationNotes.some(n=>n.includes('uncertainty about original reading/historical motive')));
  assert.deepEqual(curatedSourceLinks('[safe](https://example.com/book#page=2) [unsafe](javascript:alert(1)) [nonhttps](http://example.com/)'),[{label:'safe',url:'https://example.com/book#page=2'}]);
  assert.deepEqual(records.find(g=>g.id==='05').blocks.filter(b=>b.heading==='Classification'),[]);
  const other=createDiscoveryStudyCard(records.find(g=>g.id==='05'),provenance);
  assert.deepEqual(other.discovery.evidenceClassification.explicitClassificationNotes,[]);
});
test('card is public-data-only with explicit hash unavailability, no personal notebook state or arbitrary input values',()=>{
  const gem={...records[0],notes:{private:'SECRET'},saved:['SECRET'],history:['SECRET'],blocks:records[0].blocks.map(b=>({...b,personalNote:'SECRET'}))};
  const card=createDiscoveryStudyCard(gem,{...provenance,sha256:null,notes:'SECRET'});
  assert.equal(card.catalog.digestStatus,'unavailable');
  assert.equal(card.catalog.sha256,null);
  assert.ok(!serializeSourceStudyCard(card).includes('SECRET'));
  assert.ok(formatSourceStudyCard(card).includes('unavailable in this browser'));
  assert.throws(()=>createDiscoveryStudyCard(records[0],{...provenance,sha256:'invalid'}));
  assert.throws(()=>createWordLabStudyCard(records[0],LABS[0],0,provenance));
  assert.throws(()=>createWordLabStudyCard(records.find(g=>g.id===LABS[0].id),LABS[0],2,provenance));
  assert.throws(()=>studyCardDownload(card,'html'));
});

test('December 25 additions retain stable identity, evidence classifications, and resolved reading trails',()=>{
  const ids=records.map(g=>g.id);
  assert.equal(new Set(ids).size,records.length);
  assert.deepEqual(records.slice(28,31).map(g=>[g.id,g.kind]),[['29','Documentary'],['30','Coincidence'],['31','Historical']]);
  for(const g of records){
    assert.ok(g.blocks.length);
    assert.ok(g.related.every(id=>ids.includes(id)&&id!==g.id));
  }
});

test('Mirrors of Prophecy keeps pointed forms, independent sources and evidence boundaries',()=>{
  const gem=records.find(g=>g.id==='32'),lab=LABS.find(x=>x.id==='32');
  assert.equal(gem.kind,'Traditional');
  assert.equal(lab.options.length,3);
  const card=createWordLabStudyCard(gem,lab,2,provenance);
  assert.equal(card.wordLab.selectedReading.displayedReading.exactDisplay,'מַרְאֹת');
  assert.deepEqual(displayedHebrew('מַרְאָה · מַרְאֶה').normalization.hebrewTokens.map(x=>x.normalizedConsonants),['מראה','מראה']);
  assert.equal(card.wordLab.comparisonReadings.length,3);
  const sourceLinks=gem.blocks.flatMap(b=>curatedSourceLinks(b.body).map(l=>l.url));
  for(const url of ['https://mechon-mamre.org/p/pt/pt0412.htm','https://mechon-mamre.org/p/pt/pt0146.htm','https://mechon-mamre.org/p/pt/pt0238.htm','https://www.sefaria.org/Yevamot.49b.10','https://sahd-online.com/words/mar2ah/','https://dle.rae.es/mirar'])assert.ok(sourceLinks.includes(url));
  assert.ok(gem.blocks.find(b=>b.heading==='Classification').body.includes('phonetic and semantic coincidence'));
});

test('Job and enemy preserve pointed spelling and traditional evidence, not a textual variant',()=>{
  const gem=records.find(g=>g.id==='33'),lab=LABS.find(x=>x.id==='33');
  assert.equal(gem.kind,'Traditional');
  assert.equal(gem.theme,'Letters That Changed the Story');
  assert.deepEqual(displayedHebrew(gem.word).normalization.hebrewTokens.map(x=>x.normalizedConsonants),['איוב','אויב']);
  assert.equal(lab.options.length,2);
  assert.equal(createWordLabStudyCard(gem,lab,1,provenance).wordLab.selectedReading.displayedReading.exactDisplay,'אוֹיֵב');
  const links=gem.blocks.flatMap(b=>curatedSourceLinks(b.body).map(x=>x.url));
  for(const url of ['https://mechon-mamre.org/p/pt/pt2713.htm','https://mechon-mamre.org/p/pt/pt2709.htm','https://mechon-mamre.org/p/pt/pt2738.htm','https://www.sefaria.org/Bava_Batra.16a.8?lang=bi','https://www.sefaria.org/BDB%2C_%D7%90%D6%B8%D7%99%D6%B7%D7%91'])assert.ok(links.includes(url));
  assert.ok(gem.blocks.find(b=>b.heading==='Classification').body.includes('Neither a scribal variant'));
});

test('new cross-cultural title gems preserve inscription witnesses, historical labels and limits',()=>{
  const [judges,courtier]=records.slice(-2);
  assert.deepEqual([judges.id,courtier.id],['34','35']);
  for(const gem of [judges,courtier]){
    assert.equal(gem.kind,'Historical');assert.equal(gem.theme,'Words That Traveled');
    const card=createDiscoveryStudyCard(gem,provenance);assert.equal(card.discovery.evidenceClassification.label,'Historical');
    assert.equal(card.discovery.evidenceClassification.explicitClassificationNotes.length,1);
  }
  assert.deepEqual(displayedHebrew(judges.word).normalization.hebrewTokens.map(t=>t.normalizedConsonants),['שפטים','שפט','משפט']);
  assert.deepEqual(displayedHebrew(courtier.word).normalization.hebrewTokens.map(t=>t.normalizedConsonants),['סריס','סריס','רב','סריס']);
  const links=g=>g.blocks.flatMap(b=>curatedSourceLinks(b.body).map(l=>l.url));
  assert.ok(links(judges).includes('https://livres.louvre.fr/steles-puniques-carthage/catalogue/502/'));
  assert.ok(links(courtier).includes('https://sepoa.fr/wp/wp-content/uploads/2012/06/2008-1.pdf#page=9'));
  assert.match(judges.blocks.find(b=>b.heading==='Classification').body,/Nothing here demonstrates that Carthage borrowed/);
  assert.match(courtier.blocks.find(b=>b.heading==='Classification').body,/not a direct archaeological attestation of Potiphar/);
});
