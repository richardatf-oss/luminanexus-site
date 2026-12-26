import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { studyWeek } from '../netlify/functions/lib/weeklyPortion.js';

import { MAM_EXPECTED_COUNTS } from '../public/torah-corpus-mam-manifest.js';

// The browser loads this ES module; run its same controller in the DOM adapter with the real pinned manifest.
const source = readFileSync('public/noahide-parcha.js', 'utf8').replace(/^import \{ MAM_EXPECTED_COUNTS \} from '\.\/torah-corpus-mam-manifest\.js';\n/, '');
const html = readFileSync('public/noahide-parcha.html', 'utf8');

// A small DOM adapter runs the unmodified page controller and its event handlers.
// It tests request/storage behavior, not browser layout or assistive technology.
class Element {
  constructor(tag = 'div') {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.listeners = {};
    this.attributes = {};
    this.hidden = false;
    this.disabled = false;
    this.checked = false;
    this.textContent = '';
    this._value = '';
    this.classList = { add() {} };
  }
  get value() {
    return this.tagName === 'SELECT' && this.children.length
      ? this.children[this.selectedIndex]?.value || '' : this._value;
  }
  set value(value) {
    this._value = value;
    if (this.tagName === 'SELECT' && this.children.length) {
      this.selectedIndex = this.children.findIndex(child => child.value === value);
    }
  }
  set innerHTML(value) { this._value = value; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) {
    this.children = children.flatMap(child => child.tagName === 'FRAGMENT' ? child.children : [child]);
    this.selectedIndex = this.children.length ? 0 : -1;
  }
  setAttribute(key, value) { this.attributes[key] = value; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  async fire(type) { await Promise.all((this.listeners[type] || []).map(fn => fn({ target: this }))); }
  focus() {}
  scrollIntoView() {}
}

function page({ timezone = 'America/Phoenix', now = '2026-11-29T19:00:00Z', storageFails = false, sharedStorage, fetcher } = {}) {
  const elements = new Map();
  for (const match of html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
    const element = new Element(match[1]);
    element.id = match[2];
    element.hidden = /\bhidden\b/.test(match[0]);
    elements.set(element.id, element);
  }
  const get = id => elements.get(id);
  get('calendar-region').value = '1';
  const journalFields = [...html.matchAll(/<(input|textarea|select)\b[^>]*\bid="(journal-[^"]+)"/g)].map(match => get(match[2]));
  get('reflection-journal').querySelectorAll = () => journalFields;
  const checks = Array.from({ length: 7 }, () => new Element('input'));
  const links = [new Element('a'), new Element('a')];
  const document = new Element();
  document.hidden = false;
  document.querySelector = selector => get(selector.slice(1));
  document.querySelectorAll = selector => selector === '#daily-plan input[type=checkbox]' ? checks
    : selector.includes('chavrutaMode') ? links : [];
  document.createElement = tag => new Element(tag);
  document.createDocumentFragment = () => new Element('fragment');
  const storage = sharedStorage || new Map();
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem(key, value) { if (storageFails) throw Error('Storage blocked'); storage.set(key, value); },
    removeItem: key => storage.delete(key),
  };
  const window = new Element();
  const timers = new Map();
  let timerId = 0;
  const setTimeout = (fn, delay) => { timers.set(++timerId, { fn, delay }); return timerId; };
  const clearTimeout = id => timers.delete(id);
  const intervals = [];
  Object.assign(window, { setTimeout, clearTimeout, setInterval: fn => intervals.push(fn) });
  let clock = new Date(now);
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [clock.getTime()])); } }
  const intl = { DateTimeFormat: function (locale, options) {
    return new Intl.DateTimeFormat(locale, { timeZone: timezone, ...options });
  } };
  const calls = [];
  const payload = (url) => {
    const params = new URL(url, 'https://example.test').searchParams;
    return { ...studyWeek(clock, timezone), diaspora: params.get('diaspora'), timezone,
      name: 'Vayeshev', ref: 'Genesis 37:1-40:23', readings: ['Genesis 37:1-37:11'], description: '' };
  };
  const passage = { ref: 'Genesis 37:1-11', he: Array(11).fill('שָׁלוֹם'), en: Array(11).fill('Peace'), sections: [37, 1], toSections: [37, 11] };
  const ok = data => ({ ok: true, json: async () => data });
  const fetch = async (url, options) => {
    calls.push({ url, options });
    const data = url.includes('weekly-portion') ? payload(url) : passage;
    return fetcher ? fetcher(url, options, data, ok) : ok(data);
  };
  vm.runInNewContext(source, { document, window, localStorage, fetch, Intl: intl, Date: Clock,
    URLSearchParams, AbortController, setTimeout, clearTimeout, MAM_EXPECTED_COUNTS });
  return { get, document, window, calls, links, storage, checks,
    setNow: value => { clock = new Date(value); },
    async tick() { intervals.forEach(fn => fn()); await settle(); },
    async flushSave() {
      for (const [id, timer] of timers) if (timer.delay === 300) { timers.delete(id); timer.fn(); }
      await settle();
    },
  };
}

async function settle() { await new Promise(resolve => setImmediate(resolve)); }

test('invalid or stale calendar responses never become verified and manual refresh recovers', async () => {
  for (const invalid of [null, { date: '2026-11-28' }, { shabbat: '2026-12-12' },
    { studyDay: 9 }, { diaspora: '0' }, { readings: ['not a Torah reference'] }]) {
    let fail = true;
    const ui = page({ fetcher: (url, options, data, ok) => ok(url.includes('weekly-portion') && fail
      ? invalid === null ? null : { ...data, ...invalid } : data) });
    await settle();
    assert.match(ui.get('portion-status').textContent, /could not be verified/);
    assert.equal(ui.get('weekly-study').hidden, true);
    assert.equal(ui.get('refresh-weekly-portion').disabled, false);
    assert.doesNotMatch(decodeURIComponent(ui.links[0].href), /calendar.verified.Vayeshev/);
    fail = false;
    await ui.get('refresh-weekly-portion').fire('click');
    await settle();
    assert.match(ui.get('portion-status').textContent, /Verified for Shabbat 2026-12-05/);
    assert.equal(ui.get('weekly-study').hidden, false);
    assert.equal(ui.get('weekly-passage').hidden, false);
  }
});

test('passage failure retries in place without another calendar lookup; missing Hebrew is labeled English', async () => {
  let passageFails = true;
  const ui = page({ fetcher: (url, options, data, ok) => url.includes('weekly-portion') ? ok(data)
    : passageFails ? { ok: false } : ok({ ...data, he: [] }) });
  await settle();
  assert.equal(ui.get('retry-weekly-passage').hidden, false);
  assert.equal(ui.get('weekly-passage').hidden, true);
  passageFails = false;
  await ui.get('retry-weekly-passage').fire('click');
  assert.equal(ui.calls.filter(call => call.url.includes('weekly-portion')).length, 1);
  assert.equal(ui.get('retry-weekly-passage').hidden, true);
  assert.equal(ui.get('weekly-passage').hidden, false);
  const row = ui.get('weekly-verses').children[0];
  assert.equal(row.children[0].tagName, 'H3');
  const missing = row.children[1].children[1];
  assert.match(missing.textContent, /Hebrew text is unavailable/);
  assert.equal(missing.lang, 'en');
  assert.equal(missing.dir, 'ltr');
  assert.equal(ui.get('weekly-verses').attributes['aria-busy'], 'false');
});

test('an open journal survives refresh and region round trips when local storage fails', async () => {
  const ui = page({ storageFails: true });
  await settle();
  ui.get('journal-observation').value = 'Keep my unfinished observation.';
  await ui.get('journal-observation').fire('input');
  await ui.get('refresh-weekly-portion').fire('click');
  await settle();
  assert.equal(ui.get('journal-observation').value, 'Keep my unfinished observation.');
  assert.match(ui.get('journal-status').textContent, /could not save/);
  ui.get('calendar-region').value = '0';
  await ui.get('calendar-region').fire('change');
  await settle();
  assert.equal(ui.get('journal-observation').value, '');
  ui.get('calendar-region').value = '1';
  await ui.get('calendar-region').fire('change');
  await settle();
  assert.equal(ui.get('journal-observation').value, 'Keep my unfinished observation.');
  await ui.get('clear-journal').fire('click');
  await ui.get('refresh-weekly-portion').fire('click');
  await settle();
  assert.equal(ui.get('journal-observation').value, '');
});

test('typing while the first calendar lookup is pending is retained and saved when it completes', async () => {
  let release;
  const ui = page({ fetcher: (url, options, data, ok) => url.includes('weekly-portion')
    ? new Promise(resolve => { release = () => resolve(ok(data)); }) : ok(data) });
  ui.get('journal-observation').value = 'Written before the calendar finished.';
  await ui.get('journal-observation').fire('input');
  release();
  await settle();
  assert.equal(ui.get('journal-observation').value, 'Written before the calendar finished.');
  const saved = [...ui.storage.entries()].find(([key]) => key.endsWith(':journal'));
  assert.equal(JSON.parse(saved[1])['journal-observation'], 'Written before the calendar finished.');
});

test('leaving the page flushes a journal edit before the delayed autosave', async () => {
  const ui = page();
  await settle();
  ui.get('journal-observation').value = 'Last keystroke before navigation.';
  await ui.get('journal-observation').fire('input');
  await ui.window.fire('pagehide');
  const saved = [...ui.storage.entries()].find(([key]) => key.endsWith(':journal'));
  assert.equal(JSON.parse(saved[1])['journal-observation'], 'Last keystroke before navigation.');
});

test('Sunday rollover advances the week and retains the previous journal in storage', async () => {
  const ui = page({ now: '2026-11-29T06:59:00Z' }); // Saturday in Phoenix.
  await settle();
  assert.match(ui.get('journal-portion').textContent, /2026-11-28/);
  ui.get('journal-observation').value = 'Saturday journal';
  await ui.get('journal-observation').fire('input');
  ui.setNow('2026-11-29T07:01:00Z');
  await ui.tick();
  assert.match(ui.get('journal-portion').textContent, /2026-12-05/);
  assert.equal(ui.get('journal-observation').value, '');
  const old = [...ui.storage.entries()].find(([key]) => key.includes('2026-11-28') && key.endsWith(':journal'));
  assert.equal(JSON.parse(old[1])['journal-observation'], 'Saturday journal');
  assert.equal(ui.calls.filter(call => call.url.includes('weekly-portion')).length, 2);
  await ui.tick();
  assert.equal(ui.calls.filter(call => call.url.includes('weekly-portion')).length, 2);
});

test('a superseded region response cannot overwrite the latest calendar or reenable a pending refresh', async () => {
  let release;
  let hold = false;
  const ui = page({ fetcher: (url, options, data, ok) => {
    if (hold && url.includes('weekly-portion') && data.diaspora === '0') {
      return new Promise(resolve => { release = () => resolve(ok({ ...data, name: 'Older region response' })); });
    }
    return ok(data);
  } });
  await settle();
  hold = true;
  ui.get('calendar-region').value = '0';
  await ui.get('calendar-region').fire('change');
  assert.equal(ui.get('refresh-weekly-portion').disabled, true);
  ui.get('calendar-region').value = '1';
  await ui.get('calendar-region').fire('change');
  await settle();
  release();
  await settle();
  assert.equal(ui.get('portion-current').textContent, 'Current portion: Vayeshev');
  assert.equal(ui.get('refresh-weekly-portion').disabled, false);
  assert.match(ui.get('portion-status').textContent, /Diaspora/);
});

test('calendar rollover outage recovers on network reconnection without a manual refresh', async () => {
  let offline = false;
  const ui = page({ now: '2026-11-29T06:59:00Z', fetcher: (url, options, data, ok) =>
    url.includes('weekly-portion') && offline ? { ok: false } : ok(data) });
  await settle();
  ui.get('journal-observation').value = 'Saturday note before outage';
  await ui.get('journal-observation').fire('input');
  offline = true;
  ui.setNow('2026-11-29T07:01:00Z');
  await ui.tick();
  assert.match(ui.get('portion-status').textContent, /could not be verified/);
  assert.equal(ui.get('weekly-study').hidden, true);
  assert.doesNotMatch(decodeURIComponent(ui.links[0].href), /calendar.verified.Vayeshev/);
  assert.match(ui.get('journal-portion').textContent, /2026-11-28/);
  assert.equal(ui.get('journal-observation').value, 'Saturday note before outage');
  offline = false;
  await ui.window.fire('online');
  await settle();
  assert.match(ui.get('portion-status').textContent, /Verified for Shabbat 2026-12-05/);
  assert.equal(ui.get('weekly-study').hidden, false);
  assert.equal(ui.get('journal-observation').value, '');
  const old = [...ui.storage.entries()].find(([key]) => key.includes('2026-11-28') && key.endsWith(':journal'));
  assert.equal(JSON.parse(old[1])['journal-observation'], 'Saturday note before outage');
});

test('a blank verse in both translations must never shift the labels of later verses', async () => {
  const ui = page({ fetcher: (url, options, data, ok) => url.includes('weekly-portion')
    ? ok({ ...data, readings: ['Genesis 37:1-3'] })
    : ok({ ref:'Genesis 37:1-3', he: ['א', '', 'ג'], en: ['first', '', 'third'], sections: [37,1], toSections: [37,3] }) });
  await settle();
  const rows=ui.get('weekly-verses').children;
  assert.equal(rows.length,3);
  assert.deepEqual(rows.map(row=>row.children[0].textContent), ['Verse 37:1','Verse 37:2','Verse 37:3']);
  assert.match(rows[1].children[1].children[1].textContent,/unavailable/);
  assert.match(rows[1].children[2].children[1].textContent,/unavailable/);
});

test('a response for a different passage is withheld rather than mislabeled', async () => {
  const ui=page({fetcher:(url,options,data,ok)=>url.includes('weekly-portion')
    ? ok(data) : ok({ ...data, ref:'Genesis 38:1-11', sections:[38,1], toSections:[38,11] })});
  await settle();
  assert.equal(ui.get('weekly-passage').hidden,true);
  assert.equal(ui.get('retry-weekly-passage').hidden,false);
});

test('calendar failures retry at a bounded interval and never replace a manual portion', async () => {
  let offline = true;
  const ui=page({fetcher:(url,options,data,ok)=>url.includes('weekly-portion') && offline ? {ok:false} : ok(data)});
  await settle();
  await ui.tick();
  assert.equal(ui.calls.filter(call=>call.url.includes('weekly-portion')).length,1);
  ui.setNow('2026-11-29T19:05:00Z');
  offline = false;
  await ui.tick();
  assert.match(ui.get('portion-status').textContent,/Verified/);
  ui.get('manual-portion').value='Noach';
  await ui.get('apply-manual-portion').fire('click');
  ui.setNow('2026-11-30T19:05:00Z');
  await ui.window.fire('online');
  await ui.tick();
  assert.equal(ui.get('portion-current').textContent,'Current portion: Noach');
  assert.equal(ui.calls.filter(call=>call.url.includes('weekly-portion')).length,2);
});

test('cross-chapter bilingual rows keep their exact coordinates including blank slots', async () => {
  const ui=page({fetcher:(url,options,data,ok)=>url.includes('weekly-portion')
    ? ok({...data,readings:['Genesis 37:35-38:2']})
    : ok({ref:'Genesis 37:35-38:2',he:[['א',''],['ג','ד']],en:[['First',''],['Third','Fourth']],sections:['37','35'],toSections:['38','2']})});
  await settle();
  assert.deepEqual(ui.get('weekly-verses').children.map(row=>row.children[0].textContent),['Verse 37:35','Verse 37:36','Verse 38:1','Verse 38:2']);
});

test('refresh and outage recovery preserve a user-selected section on the same day', async () => {
  let offline=false;
  const readings=Array.from({length:7},(_,i)=>`Genesis 37:${i+1}`);
  const ui=page({fetcher:(url,options,data,ok)=>{
    if(url.includes('weekly-portion'))return offline?{ok:false}:ok({...data,readings});
    const ref=new URL(url,'https://example.test').searchParams.get('ref');
    const verse=Number(ref.split(':')[1]);return ok({ref,he:'א',en:'Fixture',sections:[37,verse],toSections:[37,verse]});
  }});
  await settle();
  ui.get('weekly-reading-day').value=readings[4];
  await ui.get('weekly-reading-day').fire('change');
  offline=true;
  await ui.get('refresh-weekly-portion').fire('click');
  await settle();
  offline=false;
  await ui.window.fire('online');
  await settle();
  assert.equal(ui.get('weekly-reading-day').value,readings[4]);
  assert.match(new URL(ui.links[0].href,'https://example.test').searchParams.get('chavrutaQuestion'),/Genesis 37:5/);
});


test('Noahide link explicitly carries the chosen calendar even when saving region fails', async () => {
  const ui = page({ storageFails: true });
  await settle();
  ui.get('calendar-region').value = '0';
  await ui.get('calendar-region').fire('change');
  await settle();
  const query = new URL(ui.links[0].href,'https://example.test').searchParams;
  assert.equal(query.get('chavrutaRegion'),'0');
  assert.match(query.get('chavrutaQuestion'), /Selected calendar: Sefaria Israel/);
});


test('an unchanged stale journal tab never overwrites another tab on navigation', async () => {
  const storage = new Map();
  const a = page({sharedStorage:storage}); const b = page({sharedStorage:storage});
  await settle();
  a.get('journal-observation').value = 'A new reflection';
  await a.get('journal-observation').fire('input'); await a.flushSave();
  await b.window.fire('pagehide');
  const value = [...storage.entries()].find(([key]) => key.endsWith(':journal'))[1];
  assert.equal(JSON.parse(value)['journal-observation'],'A new reflection');
});

test('disjoint journal edits merge; conflicting edits retain the open draft without overwriting', async () => {
  const storage = new Map();
  const a = page({sharedStorage:storage}); const b = page({sharedStorage:storage});
  await settle();
  a.get('journal-observation').value = 'First tab';
  await a.get('journal-observation').fire('input'); await a.flushSave();
  b.get('journal-reflection').value = 'Second tab';
  await b.get('journal-reflection').fire('input'); await b.flushSave();
  const key = [...storage.keys()].find(key => key.endsWith(':journal'));
  assert.equal(JSON.parse(storage.get(key))['journal-observation'],'First tab');
  assert.equal(JSON.parse(storage.get(key))['journal-reflection'],'Second tab');
  const c = page({sharedStorage:storage}); const d = page({sharedStorage:storage});
  await settle();
  c.get('journal-observation').value = 'Third tab';
  await c.get('journal-observation').fire('input'); await c.flushSave();
  d.get('journal-observation').value = 'Fourth tab';
  await d.get('journal-observation').fire('input'); await d.flushSave();
  assert.equal(JSON.parse(storage.get(key))['journal-observation'],'Third tab');
  assert.equal(d.get('journal-observation').value,'Fourth tab');
  assert.match(d.get('journal-status').textContent,/another tab/);
  await d.get('refresh-weekly-portion').fire('click'); await settle();
  assert.equal(d.get('journal-observation').value,'Fourth tab');
  assert.match(d.get('journal-status').textContent,/another tab/);
});

test('weekly cross-chapter reader rejects equally truncated parallel chapter arrays', async () => {
  let truncated = true;
  const ui = page({fetcher:(url,options,data,ok)=>url.includes('weekly-portion')
    ? ok({...data,readings:['Genesis 37:35-38:2']})
    : ok({ref:'Genesis 37:35-38:2',he:[truncated ? ['א'] : ['א','ב'],['ג','ד']],
      en:[truncated ? ['First'] : ['First','Second'],['Third','Fourth']],
      sections:['37','35'],toSections:['38','2']})});
  await settle();
  assert.equal(ui.get('weekly-passage').hidden,true);
  assert.equal(ui.get('retry-weekly-passage').hidden,false);
  truncated = false;
  await ui.get('retry-weekly-passage').fire('click');
  await settle();
  assert.equal(ui.get('weekly-passage').hidden,false);
  assert.deepEqual(ui.get('weekly-verses').children.map(row=>row.children[0].textContent),
    ['Verse 37:35','Verse 37:36','Verse 38:1','Verse 38:2']);
});


test('weekly reader validates intermediate chapter size and retains explicit missing-language slots', async () => {
  let truncated = true;
  const ref = 'Genesis 37:36-39:1';
  const ui = page({fetcher:(url,options,data,ok)=>url.includes('weekly-portion')
    ? ok({...data,readings:[ref]})
    : ok({ref,he:[['א'],Array(truncated ? 29 : 30).fill('ב'),['ג']],
      en:[],sections:[37,36],toSections:[39,1]})});
  await settle();
  assert.equal(ui.get('weekly-passage').hidden,true);
  truncated = false;
  await ui.get('retry-weekly-passage').fire('click');
  await settle();
  const rows = ui.get('weekly-verses').children;
  assert.equal(rows.length,32);
  assert.equal(rows[0].children[0].textContent,'Verse 37:36');
  assert.equal(rows[30].children[0].textContent,'Verse 38:30');
  assert.equal(rows[31].children[0].textContent,'Verse 39:1');
  assert.match(rows[30].children[2].children[1].textContent,/English translation is unavailable/);
});

test('weekly calendar refuses impossible verse or chapter endpoints before reading', async () => {
  for (const reference of ['Genesis 37:37', 'Genesis 51:1','Exodus 20:24','Genesis 38:1-37:36']) {
    const ui = page({fetcher:(url,options,data,ok)=>ok({...data,readings:[reference]})});
    await settle();
    assert.equal(ui.get('weekly-study').hidden,true,reference);
    assert.match(ui.get('portion-status').textContent,/could not be verified/);
    assert.equal(ui.calls.filter(call=>call.url.includes('/sefaria?')).length,0);
  }
});
