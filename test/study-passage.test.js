import test from 'node:test';
import assert from 'node:assert/strict';
import { selectedTorahReference, loadStudyPassage, checkHebrewWordField } from '../netlify/functions/lib/studyPassage.js';
import { handler } from '../netlify/functions/chavruta.js';

const source = {
  ref: 'Genesis 37:1-11',
  versions: [
    { language: 'he', text: ['יוֹסֵ֞ף', 'כְּתֹ֥נֶת פַּסִּֽים'] },
    { language: 'en', text: ['Joseph', 'An ornamented tunic'] },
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
  assert.deepEqual(evidence.en, ['Joseph', 'An ornamented tunic']);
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

function mockService(context, { sourceAvailable = true, calendarAvailable = true } = {}) {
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
    if (url.includes('/api/v3/texts/')) return { ok: sourceAvailable, json: async () => source };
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
