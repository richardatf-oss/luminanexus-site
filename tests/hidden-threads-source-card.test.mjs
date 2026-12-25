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
  assert.ok(records.length>=31);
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
test('all 12 Word Lab cards preserve the exact selected form and its distinction from the alternate reading',()=>{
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
  assert.equal(count,12);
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
