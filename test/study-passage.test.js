import test from 'node:test';
import assert from 'node:assert/strict';
import { selectedTorahReference, loadStudyPassage, checkHebrewWordField, passageShape, validateStudyPassage } from '../netlify/functions/lib/studyPassage.js';
import { handler } from '../netlify/functions/chavruta.js';

const source = {
  ref: 'Genesis 37:1-11', indexTitle:'Genesis', sections:['37','1'],toSections:['37','11'],isSpanning:false,warnings:[],
  versions: [
    { language: 'he', text: ['יוֹסֵ֞ף', 'כְּתֹ֥נֶת פַּסִּֽים', ...Array(9).fill('א')] },
    { language: 'en', text: ['Joseph', 'An ornamented tunic', ...Array(9).fill('Synthetic fixture')] },
  ],
};

test('a selected Torah range is normalized without expanding its boundaries', () => {
  assert.equal(selectedTorahReference('Help me study Genesis 37:1–37:11.'), 'Genesis 37:1-11');
  assert.equal(selectedTorahReference('Read Exodus 33:12-34:26'), 'Exodus 33:12-34:26');
  assert.equal(selectedTorahReference('Compare Isaiah 27:1.'), 'Isaiah 27:1');
  assert.equal(selectedTorahReference('Read 2 Samuel 1:3–5'), 'II Samuel 1:3-5');
  assert.equal(selectedTorahReference('Read Psalm 23:1'), 'Psalms 23:1');
  assert.equal(selectedTorahReference('This week’s portion'), '');
  assert.equal(selectedTorahReference('https://example.test'), '');
});

test('the exact range is fetched from the bilingual source and empty or mismatched results fail', async () => {
  let requested;
  const evidence = await loadStudyPassage('Genesis 37:1-11', { fetcher: async url => {
    requested = url; return { ok: true, json: async () => source };
  } });
  assert.match(requested, /api\/v3\/texts\/Genesis%2037%3A1-11/);
  assert.deepEqual(evidence.en, source.versions[1].text);
  assert.equal(evidence.verseRefs.length,11);
  assert.deepEqual(evidence.missing,{he:[],en:[]});
  assert.equal(evidence.reference, 'Genesis 37:1-11');
  for (const invalid of [null, { ...source, ref: 'Genesis 37:12-22' }, { ...source, versions: [] }]) {
    await assert.rejects(() => loadStudyPassage('Genesis 37:1-11', {
      fetcher: async () => ({ ok: true, json: async () => invalid }),
    }));
  }
});

test('Hebrew output must match source spelling and vowels; cantillation is optional', () => {
  const evidence = { he: source.versions[0].text };
  const exact = '**Hebrew word (optional):** יוֹסֵף (Joseph)';
  assert.equal(checkHebrewWordField(exact, evidence), exact);
  const invented = '**Hebrew word (optional):** כְּתוֹנת פסים (ketonet passim)';
  assert.match(checkHebrewWordField(invented, evidence), /Choose a word directly/);
  assert.doesNotMatch(checkHebrewWordField(invented, evidence), /כְּתוֹנת/);
  assert.match(checkHebrewWordField(exact, null), /Choose a word directly/);
});

function mockService(context, { sourceAvailable = true, calendarAvailable = true, payload = source } = {}) {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.OPENAI_API_KEY;
  context.after(() => {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });
  process.env.OPENAI_API_KEY = 'test-key';
  const state = { modelCalls: 0, prompt: '' };
  globalThis.fetch = async (url, options) => {
    if (url.includes('/api/v3/texts/')) return { ok: sourceAvailable, json: async () => payload };
    if (url.includes('/api/calendars')) {
      const params = new URL(url).searchParams;
      const date = `${params.get('year')}-${params.get('month')}-${params.get('day')}`;
      return { ok: calendarAvailable, json: async () => ({ date, calendar_items: [{
        title: { en: 'Parashat Hashavua' }, displayValue: { en: 'Vayeshev' }, ref: 'Genesis 37:1-40:23',
      }] }) };
    }
    state.modelCalls++;
    state.prompt = JSON.parse(options.body).messages[0].content;
    return { ok: true, json: async () => ({ choices: [{ message: {
      content: '**Passage summary:** Joseph tells his family about his dreams.\n\n**Hebrew word (optional):** כְּתוֹנת פסים (ketonet passim)',
    } }] }) };
  };
  return state;
}

test('the generated answer receives actual selected text and unchecked Hebrew is removed', async context => {
  const state = mockService(context);
  const response = await handler({ httpMethod: 'POST', body: JSON.stringify({
    question: 'Study Genesis 37:1-37:11', mode: 'noahide-parcha',
  }) });
  assert.equal(response.statusCode, 200);
  assert.equal(state.modelCalls, 1);
  assert.match(state.prompt, /Selected passage text from Sefaria/);
  assert.match(state.prompt, /An ornamented tunic/);
  assert.match(state.prompt, /Do not import events from later verses/);
  assert.doesNotMatch(JSON.parse(response.body).answer, /כְּתוֹנת/);
});

test('a source outage offers retry and never generates a selected-passage answer from memory', async context => {
  const state = mockService(context, { sourceAvailable: false });
  const response = await handler({ httpMethod: 'POST', body: JSON.stringify({
    question: 'Study Genesis 37:1-11', mode: 'noahide-parcha',
  }) });
  assert.equal(response.statusCode, 503);
  assert.match(JSON.parse(response.body).error, /Please retry/);
  assert.equal(state.modelCalls, 0);
});

test('a calendar outage still permits study of a loaded named passage without claiming a current portion', async context => {
  const state = mockService(context, { calendarAvailable: false });
  const response = await handler({ httpMethod: 'POST', body: JSON.stringify({
    question: 'Study Genesis 37:1-11', mode: 'noahide-parcha',
  }) });
  assert.equal(response.statusCode, 200);
  assert.match(state.prompt, /Selected passage text from Sefaria/);
  assert.match(state.prompt, /Calendar verification is unavailable/);
  assert.doesNotMatch(state.prompt, /Verified calendar data from Sefaria/);
});

test('reject mislabeled coordinates, truncation in either language, warnings and duplicate editions', () => {
  const variants = [
    {...source, sections:['37','12'],toSections:['37','22']},
    {...source, indexTitle:'Exodus'},
    {...source, isSpanning:true},
    {...source, warnings:[{message:'fixture warning'}]},
    {...source, warnings:undefined},
    {...source, versions:[{language:'he',text:['א','ב']},{language:'en',text:['one','two']}]},
    {...source, versions:[source.versions[0],{language:'en',text:['one']}]},
    {...source, versions:[...source.versions,source.versions[0]]},
  ];
  for(const value of variants) assert.throws(()=>validateStudyPassage(value,source.ref));
  assert.throws(()=>passageShape('Genesis 37:36-37'));
  assert.throws(()=>passageShape('Genesis 37:11-1'));
});

test('live-provider spanning geometry preserves chapter boundaries and rejects equal truncation',()=>{
  const ref='Genesis 36:41-37:2';
  const payload={ref,indexTitle:'Genesis',sections:['36','41'],toSections:['37','2'],isSpanning:true,warnings:[],
    versions:[{language:'he',text:[['א','ב','ג'],['ד','ה']]},{language:'en',text:[['first','second','third'],['fourth','fifth']]}]};
  const evidence=validateStudyPassage(payload,ref);
  assert.deepEqual(evidence.verseRefs,['Genesis 36:41','Genesis 36:42','Genesis 36:43','Genesis 37:1','Genesis 37:2']);
  assert.equal(evidence.he.length,5);
  const malformed={...payload,versions:[{language:'he',text:[['א','ב'],['ד','ה']]},{language:'en',text:[['first','second'],['fourth','fifth']]}]};
  assert.throws(()=>validateStudyPassage(malformed,ref));
  assert.throws(()=>validateStudyPassage({...payload,versions:[{language:'he',text:['א','ב','ג','ד','ה']}]},ref));
});

test('single-text provider response and explicit omissions retain actual source coordinates',()=>{
  const single={ref:'Psalms 23:1',indexTitle:'Psalms',sections:['23','1'],toSections:['23','1'],isSpanning:false,warnings:[],
    versions:[{language:'he',text:'מִזְמוֹר'}]};
  const evidence=validateStudyPassage(single,single.ref);
  assert.deepEqual(evidence.verseRefs,['Psalms 23:1']);
  assert.deepEqual(evidence.en,['']);
  assert.deepEqual(evidence.missing,{he:[],en:['Psalms 23:1']});
  const joshua={ref:'Joshua 21:35-38',indexTitle:'Joshua',sections:['21','35'],toSections:['21','38'],isSpanning:false,warnings:[],
    versions:[{language:'he',text:['א','—','—','ב']},{language:'en',text:['one','--','--','four']}]};
  const gaps=validateStudyPassage(joshua,joshua.ref);
  assert.deepEqual(gaps.he,['א','','','ב']);
  assert.deepEqual(gaps.en,['one','','','four']);
  assert.deepEqual(gaps.missing,{he:['Joshua 21:36','Joshua 21:37'],en:['Joshua 21:36','Joshua 21:37']});
  assert.equal(gaps.verseRefs.at(-1),'Joshua 21:38');
});

test('incomplete provider evidence returns a retry instead of an AI answer in both source-based entry points',async context=>{
  const payload={...source,versions:[{language:'he',text:['א','ב']},{language:'en',text:['one','two']}]};
  const state=mockService(context,{payload});
  for(const mode of ['noahide-parcha','source-library','judaism-study']){
    const response=await handler({httpMethod:'POST',body:JSON.stringify({question:'Study Genesis 37:1-11',mode})});
    assert.equal(response.statusCode,503,mode);
    assert.match(JSON.parse(response.body).error,/retry/i);
  }
  assert.equal(state.modelCalls,0);
});

test('source-based model prompt labels coordinate-preserving missing verses explicitly',async context=>{
  const payload={ref:'Joshua 21:35-38',indexTitle:'Joshua',sections:['21','35'],toSections:['21','38'],isSpanning:false,warnings:[],
    versions:[{language:'he',text:['א','—','—','ב']},{language:'en',text:['one','--','--','four']}]};
  const state=mockService(context,{payload});
  const response=await handler({httpMethod:'POST',body:JSON.stringify({question:'Study Joshua 21:35-38',mode:'source-library'})});
  assert.equal(response.statusCode,200);
  assert.equal(state.modelCalls,1);
  assert.match(state.prompt,/"verseRefs":\["Joshua 21:35","Joshua 21:36","Joshua 21:37","Joshua 21:38"\]/);
  assert.match(state.prompt,/"missing":\{"he":\["Joshua 21:36","Joshua 21:37"\],"en":\["Joshua 21:36","Joshua 21:37"\]\}/);
  assert.match(state.prompt,/never reconstruct or quote missing verse content/);
});
