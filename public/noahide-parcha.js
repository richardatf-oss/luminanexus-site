import { MAM_EXPECTED_COUNTS } from './torah-corpus-mam-manifest.js';

(() => {
  const region = document.querySelector("#calendar-region");
  const status = document.querySelector("#portion-status");
  const current = document.querySelector("#portion-current");
  const textLink = document.querySelector("#portion-text-link");
  const manualInput = document.querySelector("#manual-portion");
  const manualButton = document.querySelector("#apply-manual-portion");
  const checks = Array.from(document.querySelectorAll("#daily-plan input[type=checkbox]"));
  const progressLabel = document.querySelector("#daily-progress");
  const progressBar = document.querySelector("#daily-progress-bar");
  const resetButton = document.querySelector("#reset-daily-progress");
  const journal = document.querySelector("#reflection-journal");
  const journalPortion = document.querySelector("#journal-portion");
  const journalReference = document.querySelector("#journal-reference");
  const journalSourceLink = document.querySelector("#journal-source-link");
  const journalSourceHint = document.querySelector("#journal-source-hint");
  const journalStatus = document.querySelector("#journal-status");
  const journalFields = journal ? Array.from(journal.querySelectorAll("input, textarea, select")) : [];
  const printJournalButton = document.querySelector("#print-journal");
  const clearJournalButton = document.querySelector("#clear-journal");
  let calendarDate = new Date().toISOString().slice(0, 10);
  let currentPortion = "";
  let progressKey = "";
  let journalKey = "";
  let journalTimer = 0;
  let calendarSequence = 0;
  let calendarController = null;
  let calendarLoadInFlight = false;
  let lastCalendarAttemptDate = '';
  let lastCalendarAttemptTime = 0;
  const calendarRetryDelay = 5 * 60 * 1000;
  let passageSequence = 0;
  let passageController = null;
  let weekly = null;
  const preferredSections = new Map();
  let selectedReference = '';
  let loadedLocalDate = '';
  let calendarVerified = false;
  const weeklyPanel = document.querySelector('#weekly-study');
  const readingDay = document.querySelector('#weekly-reading-day');
  const passageStatus = document.querySelector('#weekly-passage-status');
  const passageBody = document.querySelector('#weekly-passage');
  const passageVerses = document.querySelector('#weekly-verses');
  const retryPassageButton = document.querySelector('#retry-weekly-passage');
  const refreshCalendarButton = document.querySelector('#refresh-weekly-portion');
  const journalDrafts = new Map();
  const journalBaselines = new Map();
  const journalWarnings = new Map();
  let pendingJournalDraft = null;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  try { if (localStorage.getItem('luminanexus-reading-region') === '0') region.value = '0'; } catch (_) {}

  function localDate() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: timezone, year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(new Date()).map(p => [p.type,p.value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }

  function weekEnd() {
    const day = new Date(`${localDate()}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + 6 - day.getUTCDay());
    return day.toISOString().slice(0,10);
  }

  function sourceUrl(ref) {
    return 'https://www.sefaria.org/' + encodeURIComponent(ref.replaceAll(' ','_').replaceAll(':','.'));
  }

  function plainText(value) {
    const decoder = document.createElement('textarea');
    return (Array.isArray(value) ? value.flat(Infinity) : [value]).filter(item => typeof item === 'string').map(item => {
      decoder.innerHTML = item.replace(/<[^>]*>/g, '');
      return decoder.value.replace(/\[([^\]]+)\]\(https?:[^)]+\)/g, '$1');
    }).join('\n\n').trim();
  }

  function passageCoordinates(reference) {
    const match = String(reference).match(/^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy) (\d+):(\d+)(?:-(?:(\d+):)?(\d+))?$/);
    if (!match) throw Error('Invalid Torah passage');
    const [, book, chapter, verse, lastChapter, lastVerse] = match;
    const start = [Number(chapter), Number(verse)];
    const end = [Number(lastChapter || chapter), Number(lastVerse || verse)];
    const counts = MAM_EXPECTED_COUNTS[book];
    const valid = ([chapter, verse]) => Number.isSafeInteger(chapter) &&
      Number.isSafeInteger(verse) && chapter >= 1 && chapter <= counts.length &&
      verse >= 1 && verse <= counts[chapter - 1];
    if (!valid(start) || !valid(end) || end[0] < start[0] ||
        (end[0] === start[0] && end[1] < start[1])) throw Error('Invalid Torah passage');
    return { book, start, end };
  }

  function collectVersePairs(data, reference) {
    const requested = passageCoordinates(reference);
    const returned = passageCoordinates(data.ref);
    const equal = (a, b) => Array.isArray(a) && a.length === 2 && a.every((n,i) => Number(n) === b[i]);
    if (returned.book !== requested.book || !equal(returned.start, requested.start) || !equal(returned.end, requested.end) ||
        !equal(data.sections, requested.start) || !equal(data.toSections, requested.end)) throw Error('Source returned a different passage');
    const [firstChapter, firstVerse] = requested.start;
    const [lastChapter, lastVerse] = requested.end;
    const rows = [];
    const empty = value => value == null || value === '' || (Array.isArray(value) && value.length === 0);
    function verses(value, count) {
      if (empty(value)) return [];
      const items = typeof value === 'string' && count === 1 ? [value] : value;
      if (!Array.isArray(items) || (count !== undefined && items.length !== count) ||
          items.some(item => item != null && typeof item !== 'string')) throw Error('Unexpected verse structure');
      return items;
    }
    function appendChapter(hebrew, english, chapter, start, expectedCount) {
      const he = verses(hebrew, expectedCount), en = verses(english, expectedCount);
      const count = expectedCount;
      if (!count || (he.length && he.length !== count) || (en.length && en.length !== count)) throw Error('Incomplete verse coordinates');
      for (let i = 0; i < count; i++) rows.push({
        label: `${chapter}:${start + i}`,
        he: typeof he[i] === 'string' ? plainText(he[i]) : '',
        en: typeof en[i] === 'string' ? plainText(en[i]) : ''
      });
    }
    if (firstChapter === lastChapter) appendChapter(data.he, data.en, firstChapter, firstVerse, lastVerse - firstVerse + 1);
    else {
      const count = lastChapter - firstChapter + 1;
      const chapters = value => {
        if (empty(value)) return [];
        if (!Array.isArray(value) || value.length !== count) throw Error('Unexpected chapter structure');
        return value;
      };
      const he = chapters(data.he), en = chapters(data.en);
      // Use pinned Masoretic structure rather than the provider array length.
      // Equal truncation in Hebrew and English cannot silently skip a verse.
      for (let i = 0; i < count; i++) {
        const chapter = firstChapter + i;
        const start = i === 0 ? firstVerse : 1;
        const end = i === count - 1 ? lastVerse : MAM_EXPECTED_COUNTS[requested.book][chapter - 1];
        appendChapter(he[i], en[i], chapter, start, end - start + 1);
      }
    }
    if (!rows.some(pair => pair.he || pair.en)) throw Error('No verse text returned');
    return rows;
  }

  function renderWeeklyVerses(data, reference) {
    const pairs = collectVersePairs(data, reference);
    const fragment = document.createDocumentFragment();
    pairs.forEach(pair => {
      const row = document.createElement('article');
      row.className = 'weekly-verse-pair';
      row.setAttribute('role', 'listitem');
      const number = document.createElement('h3');
      number.className = 'weekly-verse-number';
      number.textContent = `Verse ${pair.label}`;
      row.append(number);
      for (const [kind, label, value, lang, dir, fallback] of [
        ['hebrew', 'Hebrew source', pair.he, 'he', 'rtl', 'Hebrew text is unavailable for this verse.'],
        ['english', 'English translation', pair.en, 'en', 'ltr', 'English translation is unavailable for this verse.']
      ]) {
        const cell = document.createElement('p');
        cell.className = `weekly-verse-text weekly-verse-${kind}`;
        const language = document.createElement('span');
        language.className = 'weekly-verse-language';
        language.textContent = label;
        const text = document.createElement('span');
        text.lang = value ? lang : 'en';
        text.dir = value ? dir : 'ltr';
        text.textContent = value || fallback;
        if (!value) text.classList.add('is-missing');
        cell.append(language, text);
        row.append(cell);
      }
      fragment.append(row);
    });
    passageVerses.replaceChildren(fragment);
  }

  function chavrutaLink(reference = '') {
    const calendarName = region.value === '1' ? 'Diaspora' : 'Israel';
    const manuallySelected = manualInput.dataset.manual === 'true';
    const verifiedPortion = calendarVerified && currentPortion;
    const calendarContext = manuallySelected
      ? `The portion above was entered manually and is not verified as current.`
      : verifiedPortion
        ? `The Sefaria ${calendarName} calendar verified ${currentPortion} for Shabbat ${calendarDate}.`
        : `The current portion is not verified. Do not present any previously loaded portion as current.`;
    const portion = (manuallySelected || verifiedPortion)
      ? `${currentPortion}${reference ? `, ${reference}` : ''}`
      : "this week's parsha";
    const question = `Selected calendar: Sefaria ${calendarName}. ${calendarContext} Help me study ${portion} from a Noahide perspective. When checking this week's reading, use this selected region; if calendar verification is unavailable, say so and do not substitute another region. Explain the passage, distinguish commentary from reflection, and give me one practical question.`;
    return '/?' + new URLSearchParams({chavrutaMode:'noahide-parcha', chavrutaQuestion:question, chavrutaRegion:region.value}) + '#chavruta';
  }

  function updateStudyLinks() {
    document.querySelectorAll('a[href*="chavrutaMode=noahide-parcha"], .ln-navigation .ln-chavruta').forEach(link => { link.href = chavrutaLink(selectedReference); });
  }

  async function readWeeklyPassage() {
    const request = ++passageSequence;
    passageController?.abort();
    const controller = new AbortController(); passageController = controller;
    selectedReference = readingDay.value;
    const reference = selectedReference;
    passageBody.hidden = true;
    retryPassageButton.hidden = true;
    passageVerses.setAttribute('aria-busy', 'true');
    passageStatus.textContent = `Opening ${reference}…`;
    document.querySelector('#weekly-passage-link').href = sourceUrl(reference);
    document.querySelector('#weekly-passage-link').textContent = `Read ${reference} with commentary on Sefaria`;
    document.querySelector('#weekly-study-prompt').textContent = `Today’s starting point: read a few verses from ${reference}, then write one observation and one question.`;
    updateStudyLinks();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('/.netlify/functions/sefaria?' + new URLSearchParams({ref:reference}), {signal:controller.signal});
      if (!response.ok) throw Error('Passage unavailable');
      const data = await response.json(); if (request !== passageSequence) return;
      renderWeeklyVerses(data, reference);
      passageBody.hidden = false;
      passageStatus.textContent = `${reference} is ready to study.`;
    } catch (_) {
      if (request === passageSequence) {
        passageStatus.textContent = 'The passage could not load here. Retry this passage, or open the source link below; the verified weekly reading is still shown above.';
        retryPassageButton.hidden = false;
      }
    } finally {
      clearTimeout(timeout);
      if (request === passageSequence) passageVerses.setAttribute('aria-busy', 'false');
    }
  }

  function showWeeklyStudy(data) {
    weekly = data;
    document.querySelector('#weekly-study-heading').textContent = `Study ${data.name} This Week`;
    document.querySelector('#weekly-reading-range').textContent = `${data.ref} · Shabbat ${data.shabbat}`;
    document.querySelector('#weekly-overview').textContent = plainText(data.description) || 'Read the source passage in its surrounding context.';
    readingDay.replaceChildren();
    data.readings.forEach((ref,index) => { const option = document.createElement('option'); option.value = ref; option.textContent = `${data.readings.length === 7 ? `Section ${index+1}` : 'Weekly reading'} · ${ref}`; readingDay.append(option); });
    const preferred = preferredSections.get(data.diaspora);
    const index = preferred && preferred.date === data.date && preferred.shabbat === data.shabbat &&
      preferred.portion === data.ref ? data.readings.indexOf(preferred.reference) : -1;
    readingDay.selectedIndex = index >= 0 ? index : Math.min(data.studyDay-1, data.readings.length-1);
    weeklyPanel.hidden = false;
    readWeeklyPassage();
  }

  function slug(value) {
    return value.toLocaleLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function storedWeekValue(suffix, fallback, strict = false) {
    try {
      const saved = localStorage.getItem(progressKey + suffix);
      if (saved !== null) return JSON.parse(saved);
      // Older versions saved by day. Reopen the most recent entry from this week.
      const start = new Date(`${calendarDate}T12:00:00Z`); start.setUTCDate(start.getUTCDate()-6);
      const firstDate = start.toISOString().slice(0,10);
      const prefix = `luminanexus-noahide-daily:${region.value}:`;
      const ending = `:${slug(currentPortion)}${suffix}`;
      const candidates = Object.keys(localStorage).filter(key => key.startsWith(prefix) && key.endsWith(ending)).filter(key => {
        const date = key.slice(prefix.length, prefix.length+10); return date >= firstDate && date <= calendarDate;
      }).sort().reverse();
      if (candidates.length) return JSON.parse(localStorage.getItem(candidates[0]));
    } catch (error) { if (strict) throw error; }
    return fallback;
  }

  function renderProgress() {
    const completed = checks.filter(check => check.checked).length;
    progressLabel.textContent = `${completed} of ${checks.length} study steps complete`;
    progressBar.value = completed;
  }

  function saveProgress() {
    if (!progressKey) return;
    const values = checks.map(check => check.checked);
    try { localStorage.setItem(progressKey, JSON.stringify(values)); } catch (_) {}
    renderProgress();
  }

  function renderJournalSource() {
    const reference = journalReference.value.trim();
    if (!reference) {
      journalSourceLink.href = "https://www.sefaria.org/texts/Tanakh/Torah";
      journalSourceLink.textContent = "Open Torah texts on Sefaria";
      journalSourceHint.textContent = " Enter a passage reference to create a direct link.";
      return;
    }
    const normalized = reference.replace(/[–—]/g, "-");
    const parts = normalized.match(/^(.+?)\s+(\d+[ab]?)(?:\s*[:.,]\s*(.+))?$/i);
    let sefariaRef;
    if (parts) {
      const title = parts[1].trim().replace(/\s+/g, "_");
      const section = parts[3]
        ? `${parts[2]}.${parts[3].replace(/\s*[:.,]\s*/g, ".").replace(/\s+/g, ".")}`
        : parts[2];
      sefariaRef = `${title}.${section}`;
    } else {
      sefariaRef = normalized.replace(/\s+/g, "_").replace(/:/g, ".");
    }
    journalSourceLink.href = `https://www.sefaria.org/${encodeURIComponent(sefariaRef).replace(/%2E/gi, ".")}`;
    journalSourceLink.textContent = `Open ${reference} on Sefaria`;
    journalSourceHint.textContent = " Check the passage and citation on Sefaria before using it.";
  }

  const readJournalFields = value => Object.fromEntries(journalFields.map(field => [field.id, typeof value?.[field.id] === 'string' ? value[field.id] : '']));
  const openJournalFields = () => Object.fromEntries(journalFields.map(field => [field.id, field.value]));
  function readStoredJournal() {
    const stored = storedWeekValue(':journal', {}, true);
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) throw Error('Unreadable stored journal');
    return stored;
  }
  function showJournalFields(values) {
    journalFields.forEach(field => { field.value = values[field.id]; });
    renderJournalSource();
  }
  function warnJournal(message, values) {
    journalDrafts.set(journalKey, values);
    journalWarnings.set(journalKey, message);
    journalStatus.textContent = message;
  }
  function loadJournal() {
    journalPortion.textContent = currentPortion
      ? `Journal for ${currentPortion} · ${calendarDate}`
      : "Choose or enter this week’s portion above to begin.";
    journalKey = progressKey ? `${progressKey}:journal` : "";
    let stored = {};
    if (journalKey && !journalDrafts.has(journalKey)) {
      try { stored = readStoredJournal(); journalWarnings.delete(journalKey); }
      catch { journalWarnings.set(journalKey, 'Saved journal could not be read. Your edits remain on this page; download or copy them before leaving.'); }
      journalBaselines.set(journalKey, readJournalFields(stored));
    }
    let saved = journalDrafts.get(journalKey) || readJournalFields(stored);
    const adoptDraft = journalKey && pendingJournalDraft;
    if (adoptDraft) {
      saved = { ...saved, ...pendingJournalDraft };
      pendingJournalDraft = null;
    }
    showJournalFields(saved);
    journalStatus.textContent = journalKey
      ? journalWarnings.get(journalKey) || "Entries save locally on this device."
      : "Choose a portion first; entries will then save by portion and week.";
    if (adoptDraft) saveJournal();
  }

  function saveJournal({clear = false} = {}) {
    if (!journalKey) {
      journalStatus.textContent = "Choose or enter a portion above before saving a journal.";
      return;
    }
    const values = openJournalFields();
    const baseline = journalBaselines.get(journalKey) || readJournalFields({});
    const changed = Object.keys(values).filter(key => values[key] !== baseline[key]);
    if (!clear && !changed.length) {
      // A tab that only viewed the journal must never replace another tab’s edits.
      if (journalDrafts.has(journalKey)) journalDrafts.set(journalKey, values);
      if (!journalWarnings.has(journalKey)) journalStatus.textContent = 'Entries save locally on this device.';
      return;
    }
    try {
      const remote = readStoredJournal();
      const remoteFields = readJournalFields(remote);
      if (!clear && changed.some(key => remoteFields[key] !== baseline[key] && remoteFields[key] !== values[key])) {
        warnJournal('This journal was edited in another tab. Your draft stays open; download or copy it before leaving. The saved journal has not been overwritten.', values);
        return;
      }
      // Preserve unrelated stored fields and nonconflicting edits from other tabs.
      const merged = clear ? readJournalFields({}) : {...remote, ...remoteFields, ...Object.fromEntries(changed.map(key => [key,values[key]]))};
      localStorage.setItem(journalKey, JSON.stringify(merged));
      const savedFields = readJournalFields(merged);
      journalBaselines.set(journalKey, savedFields);
      journalDrafts.delete(journalKey);
      journalWarnings.delete(journalKey);
      showJournalFields(savedFields);
      journalStatus.textContent = clear ? 'This week’s journal is blank. Older daily records have not been changed.' : 'Journal saved on this device.';
    } catch (_) {
      warnJournal('The journal remains open on this page, but this browser could not save it. Download or copy your draft before leaving.', values);
    }
  }

  function setPortion(name, href, date, label) {
    window.clearTimeout(journalTimer);
    if (journalKey) saveJournal();
    currentPortion = name.trim();
    calendarDate = date || weekEnd();
    current.textContent = `Current portion: ${currentPortion}`;
    if (href) textLink.href = href;
    progressKey = `luminanexus-noahide-daily:${region.value}:${calendarDate}:${slug(currentPortion)}`;
    let saved = [];
    saved = storedWeekValue('', []);
    checks.forEach((check, index) => { check.checked = Array.isArray(saved) && saved[index] === true; });
    renderProgress();
    loadJournal();
    updateStudyLinks();
    if (label) status.textContent = label;
  }

  async function loadCalendar() {
    const request = ++calendarSequence;
    calendarController?.abort();
    const controller = new AbortController(); calendarController = controller;
    calendarLoadInFlight = true;
    lastCalendarAttemptDate = localDate();
    lastCalendarAttemptTime = new Date().getTime();
    refreshCalendarButton.disabled = true;
    calendarVerified = false;
    updateStudyLinks();
    textLink.href = 'https://www.sefaria.org/calendars';
    textLink.textContent = 'Open the Sefaria weekly calendar';
    passageSequence++; passageController?.abort();
    weeklyPanel.hidden = true; weekly = null; selectedReference = '';
    current.textContent = 'Current portion: checking this week’s calendar';
    status.textContent = "Loading the current Torah reading from Sefaria…";
    const params = new URLSearchParams({ diaspora: region.value, timezone });
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`/.netlify/functions/weekly-portion?${params}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error(`Calendar request returned ${response.status}`);
      const payload = await response.json();
      if (request !== calendarSequence || manualInput.dataset.manual === 'true') return;
      const torahReference = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy) \d+:\d+(?:-(?:\d+:)?\d+)?$/;
      const today = localDate();
      const studyDay = new Date(`${today}T12:00:00Z`).getUTCDay() + 1;
      if (!payload || typeof payload.name !== 'string' || !payload.name.trim() ||
          !torahReference.test(payload.ref) || payload.date !== today || payload.shabbat !== weekEnd() ||
          payload.studyDay !== studyDay || payload.diaspora !== region.value || payload.timezone !== timezone ||
          !Array.isArray(payload.readings) || ![1, 7].includes(payload.readings.length) ||
          !payload.readings.every(ref => typeof ref === 'string' && torahReference.test(ref))) {
        throw Error('No verified weekly reading returned');
      }
      // Reject invalid chapter or verse endpoints before loading a passage.
      passageCoordinates(payload.ref);
      payload.readings.forEach(passageCoordinates);
      loadedLocalDate = payload.date;
      calendarVerified = true;
      setPortion(payload.name, sourceUrl(payload.ref), payload.shabbat, `Verified for Shabbat ${payload.shabbat} · Sefaria ${region.value === "1" ? "Diaspora" : "Israel"} calendar · ${timezone}.`);
      textLink.textContent = `Open all of ${payload.name} on Sefaria`;
      showWeeklyStudy(payload);
    } catch (error) {
      if (request !== calendarSequence || manualInput.dataset.manual === 'true') return;
      calendarVerified = false;
      updateStudyLinks();
      current.textContent = "Current portion: choose it from the calendar below";
      textLink.href = 'https://www.sefaria.org/calendars'; textLink.textContent = 'Open the Sefaria weekly calendar';
      status.textContent = "The current reading could not be verified. Use Refresh this week’s reading to retry, or open Sefaria’s calendar and enter its portion below. Any open journal stays assigned to its displayed portion and date.";
    } finally {
      window.clearTimeout(timeout);
      if (request === calendarSequence) {
        calendarLoadInFlight = false;
        refreshCalendarButton.disabled = false;
      }
    }
  }

  checks.forEach(check => check.addEventListener("change", saveProgress));
  function scheduleJournalSave(field) {
    if (!journalKey) pendingJournalDraft = { ...pendingJournalDraft, [field.id]: field.value };
    if (field === journalReference) renderJournalSource();
    window.clearTimeout(journalTimer);
    journalStatus.textContent = "Saving journal…";
    journalTimer = window.setTimeout(saveJournal, 300);
  }
  journalFields.forEach((field) => {
    field.addEventListener("input", () => scheduleJournalSave(field));
    field.addEventListener("change", () => scheduleJournalSave(field));
  });
  printJournalButton.addEventListener("click", () => window.print());
  document.querySelector('#download-journal').addEventListener('click', () => {
    // Export the visible draft, not the potentially older saved snapshot.
    const labels = {'journal-reference':'Passage reference','journal-observation':'Observation','journal-word':'Hebrew word','journal-commentary':'Commentary question','journal-lens':'Reflection lens','journal-reflection':'Reflection','journal-action':'Practical step','journal-question':'Further study question'};
    const heading = journalKey ? `Portion: ${currentPortion} | Shabbat: ${calendarDate} | Calendar: ${journalKey.split(':')[1] === '0' ? 'Israel' : 'Diaspora'}` : 'Unassigned journal draft';
    const content = ['LuminaNexus guided passage journal',heading,...journalFields.map(field => `${labels[field.id] || field.id}:\n${field.value}`)].join('\n\n');
    const url = URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = journalKey ? `journal-${slug(currentPortion)}-${calendarDate}.txt` : 'journal-draft.txt';
    document.body.append(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  clearJournalButton.addEventListener("click", () => {
    window.clearTimeout(journalTimer);
    pendingJournalDraft = null;
    journalFields.forEach((field) => { field.value = ""; });
    if (journalKey) saveJournal({clear:true});
    else journalStatus.textContent = 'The unsaved journal draft is blank.';
    renderJournalSource();
    journalReference.focus();
  });
  resetButton.addEventListener("click", () => {
    checks.forEach(check => { check.checked = false; });
    saveProgress();
  });
  manualButton.addEventListener("click", () => {
    const name = manualInput.value.trim();
    if (!name) {
      manualInput.focus();
      status.textContent = "Enter a portion name, or choose a weekly reading from the Sefaria calendar.";
      return;
    }
    manualInput.dataset.manual = "true";
    calendarSequence++; calendarController?.abort(); passageSequence++; passageController?.abort();
    calendarLoadInFlight = false;
    refreshCalendarButton.disabled = false;
    weeklyPanel.hidden = true; weekly = null; selectedReference = '';
    textLink.textContent = 'Open the Sefaria weekly calendar';
    setPortion(name, "https://www.sefaria.org/calendars", weekEnd(), `Using your chosen portion: ${name}. The calendar link remains available for the source text.`);
  });
  region.addEventListener("change", () => {
    try { localStorage.setItem('luminanexus-reading-region', region.value); } catch (_) {}
    manualInput.dataset.manual = "false";
    manualInput.value = "";
    loadCalendar();
  });
  readingDay.addEventListener('change', () => {
    if (weekly) preferredSections.set(weekly.diaspora, {
      date: weekly.date, shabbat: weekly.shabbat, portion: weekly.ref, reference: readingDay.value
    });
    readWeeklyPassage();
  });
  retryPassageButton.addEventListener('click', readWeeklyPassage);
  refreshCalendarButton.addEventListener('click', () => {
    manualInput.dataset.manual = 'false'; manualInput.value = ''; loadCalendar();
  });
  document.querySelector('#weekly-use-passage').addEventListener('click', () => {
    if (!selectedReference) return;
    journalReference.value = selectedReference; renderJournalSource(); saveJournal();
    document.querySelector('#reflection-journal-section').scrollIntoView({block:'start'}); journalReference.focus({preventScroll:true});
  });
  function refreshIfLocalDateChanged(reconnected = false) {
    const today = localDate();
    if (document.hidden || manualInput.dataset.manual === 'true' || calendarLoadInFlight ||
        (calendarVerified && loadedLocalDate === today)) return;
    if (lastCalendarAttemptDate === today && reconnected !== true &&
        new Date().getTime() - lastCalendarAttemptTime < calendarRetryDelay) return;
    loadCalendar();
  }
  document.addEventListener('visibilitychange', () => refreshIfLocalDateChanged());
  window.addEventListener('focus', () => refreshIfLocalDateChanged());
  window.addEventListener('online', () => refreshIfLocalDateChanged(true));
  window.addEventListener('pagehide', () => {
    window.clearTimeout(journalTimer);
    if (journalKey) saveJournal();
  });
  window.setInterval(refreshIfLocalDateChanged, 60000);
  document.querySelectorAll("[data-journal-target]").forEach((button) => {
    button.addEventListener("click", () => {
      const field = document.getElementById(button.dataset.journalTarget);
      if (!field) return;
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      document.querySelector("#reflection-journal-section").scrollIntoView({ behavior, block: "start" });
      window.setTimeout(() => field.focus(), 250);
      journalStatus.textContent = `Day ${button.closest(".day-card").querySelector("input[data-day]").dataset.day}: add your note below.`;
    });
  });
  loadJournal();
  loadCalendar();
})();
