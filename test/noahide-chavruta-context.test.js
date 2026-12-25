import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {enforceNoahidePassageAccuracy} from '../netlify/functions/chavruta.js';

const source=readFileSync('public/noahide-parcha.js','utf8');
const functionSource=readFileSync('netlify/functions/chavruta.js','utf8');
const classroomSource=readFileSync('src/components/ChavrutaClassroom.jsx','utf8');

test('the Noahide Chavruta submit handler blocks duplicate in-flight requests',()=>{
  const start=classroomSource.indexOf('const request = requestSlot.current.begin();');
  const guard=classroomSource.indexOf('if (!request) return;',start);
  const awaitAnswer=classroomSource.indexOf('await fetchStudyAnswer(',guard);
  const owns=classroomSource.indexOf('if (!requestSlot.current.owns(request)) return;',awaitAnswer);
  const finish=classroomSource.indexOf('if (requestSlot.current.finish(request)) setLoading(false);',owns);
  assert.ok(start>=0 && guard>start && awaitAnswer>guard && owns>awaitAnswer && finish>owns,'only the owned request can set an answer or clear the loading state');
  assert.match(classroomSource,/type="submit" disabled=\{loading \|\| dictationState\.listening\}/);
});

test('the response handler returns the guarded answer',()=>{
  assert.match(functionSource,/body:\s*JSON\.stringify\(\{\s*answer:\s*guardedAnswer\s*\}\)/);
});

test('the global Chavruta header link receives the active Noahide study context',()=>{
  assert.match(source,/function chavrutaLink\(reference = ''\)/);
  assert.match(source,/new URLSearchParams\(\{chavrutaMode:'noahide-parcha', chavrutaQuestion:question, chavrutaRegion:region.value\}\)/);
  assert.match(source,/a\[href\*="chavrutaMode=noahide-parcha"\], \.ln-navigation \.ln-chavruta/);
  assert.match(source,/updateStudyLinks\(\);/);
});

test('the Hebrew classroom guidance separates geresh from dagesh by position',()=>{
  const source=readFileSync('netlify/functions/chavruta.js','utf8');
  assert.match(source,/geresh, sometimes called a chupchik/);
  assert.match(source,/geresh \(׳\).*after a letter, as in צ׳; dagesh \(ּ\).*inside a letter, as in בּ/);
});


test('a Genesis 36 answer with an unsupported Horite chronology falls back to a text-grounded summary',()=>{
  const generated='Verses 20-30 name Seir the Horite. The Horites lived in the land before the Edomites.';
  const answer=enforceNoahidePassageAccuracy('Study Genesis 36:20-43',generated);
  assert.match(answer,/Verses 20–30 name Seir the Horite and the Horite clans/);
  assert.match(answer,/הַחֹרִי/);
  assert.doesNotMatch(answer,/Horites lived in the land before the Edomites/);
});

test('Genesis 36 list requests always use the verified source-grounded response',()=>{
  const generated='Genesis 36:20–43 contains three lists, and no direct Seven Laws connection is apparent.';
  const answer=enforceNoahidePassageAccuracy('Study Genesis 36:20–43',generated);
  assert.match(answer,/Verses 20–30 name Seir the Horite and the Horite clans/);
  assert.match(answer,/I do not see a direct connection to one of the Seven Laws stated in these verses/);
  assert.notEqual(answer,generated);
  assert.equal(enforceNoahidePassageAccuracy('Study Genesis 33:1–20','Jacob meets Esau.'),'Jacob meets Esau.');
});


test('a list-based answer that invents a modern leadership lesson falls back to textual study',()=>{
  const generated='Practical step: Reflect on the significance of lineage and leadership in shaping communities. Reflection question: How do ancient leadership structures influence modern communities?';
  const answer=enforceNoahidePassageAccuracy('Study Genesis 36:20-43',generated);
  assert.match(answer,/Make three short notes/);
  assert.doesNotMatch(answer,/influence modern communities/i);
});
test('calendar refresh clears the previous portion link before requesting new verification',()=>{
  const start=source.indexOf('async function loadCalendar()');
  const end=source.indexOf('checks.forEach(check => check.addEventListener',start);
  const handler=source.slice(start,end);
  const resetLink=handler.indexOf("textLink.href = 'https://www.sefaria.org/calendars';");
  const resetLabel=handler.indexOf("textLink.textContent = 'Open the Sefaria weekly calendar';");
  const request=handler.indexOf('fetch(`/.netlify/functions/weekly-portion?');
  assert.ok(resetLink>=0 && resetLabel>resetLink && request>resetLabel,'the source link should not identify the prior portion while a new calendar is being verified');
});

test('a reflection cannot concede no explicit law connection and then invent a broader Seven Laws principle',()=>{
  const summary='**Passage summary:** Joseph shares his dreams with his family.';
  const practical='**Practical step:** Notice how each family member responds.';
  const answer=`${summary}\n\n**Noahide reflection (optional):** In this passage, we observe themes of family dynamics, favoritism, and the consequences of jealousy. While the text does not explicitly connect to a Noahide law, it does illustrate the importance of harmony within families and communities, which can be seen as a broader principle related to the Seven Laws.\n\n${practical}`;
  const guarded=enforceNoahidePassageAccuracy('Study Genesis 37:1-11',answer);
  assert.ok(guarded.includes(summary));
  assert.ok(guarded.includes(practical));
  assert.match(guarded,/No direct Seven Laws connection has been established/);
  assert.doesNotMatch(guarded,/broader principle related to the Seven Laws/);
});

test('plain-text reflection fields receive the same contradiction check',()=>{
  const answer='Noahide reflection: No clear connection to a Noahide law is present, but the underlying principle is related to the Seven Laws.\n\nPractical step: Compare the responses.';
  const guarded=enforceNoahidePassageAccuracy('Study Genesis 37',answer);
  assert.match(guarded,/No direct Seven Laws connection has been established/);
  assert.match(guarded,/Practical step: Compare the responses/);
  assert.doesNotMatch(guarded,/underlying principle/);
});

test('a direct cited connection and an honest no-connection answer remain unchanged',()=>{
  for(const answer of [
    '**Noahide reflection (optional):** Genesis 9:6 directly addresses shedding human blood and is relevant to the prohibition of murder.\n\n**Practical step:** Read the verse in context.',
    '**Noahide reflection (optional):** No direct Seven Laws connection is apparent in these verses.\n\n**Practical step:** Compare the names in the lists.',
    '**Passage summary:** No explicit law is stated here; the scene concerns general family relationships.\n\n**Reflection question:** How do the brothers respond?',
  ]) assert.equal(enforceNoahidePassageAccuracy('Study the selected passage',answer),answer);
});
