const LETTER_ROWS = [
  [['א', 'Aleph'], ['ב', 'Bet'], ['ג', 'Gimel'], ['ד', 'Dalet'], ['ה', 'Hei'], ['ו', 'Vav'], ['ז', 'Zayin'], ['ח', 'Chet'], ['ט', 'Tet']],
  [['י', 'Yod'], ['כ', 'Kaf'], ['ל', 'Lamed'], ['מ', 'Mem'], ['נ', 'Nun'], ['ס', 'Samekh'], ['ע', 'Ayin'], ['פ', 'Pe'], ['צ', 'Tsadi']],
  [['ק', 'Qof'], ['ר', 'Resh'], ['ש', 'Shin'], ['ת', 'Tav'], ['ך', 'Final Kaf'], ['ם', 'Final Mem'], ['ן', 'Final Nun'], ['ף', 'Final Pe'], ['ץ', 'Final Tsadi']],
  [['שׁ', 'Shin (right dot)'], ['שׂ', 'Sin (left dot)']],
];

const MARKS = [
  ['ַ', "ahh vowel (the stick)"], ['ָ', "ahh vowel (the stick has a handle)"], ['ֶ', "eh vowel (the eggs)"], ['ֵ', "ay vowel (the brake)"],
  ['ִ', "eee vowel (the pea)"], ['ֹ', "oh vowel (the dot)"], ['ֻ', "ooo vowel (the staircase)"], ['ְ', "tiny lights vowel (short or silent)"],
  ['ּ', 'Dagesh'], ['ׁ', 'Shin dot'], ['ׂ', 'Sin dot'],
  ['ֲ', "quick ahh vowel (stick and tiny lights)"], ['ֱ', "quick eh vowel (eggs and tiny lights)"], ['ֳ', "quick oh vowel (handled stick and tiny lights)"],
];

const FIELD_SELECTOR = 'input[lang="he"], textarea[lang="he"], [data-hebrew-keyboard]';
const wiredFields = new WeakSet();

// Read the entire string, not only the prefix before the UTF-16 caret.
// This prevents splitting a pointed letter when a browser provides an
// interior caret or a partial cluster selection.
function keyboardGraphemes(text) {
  if (typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter('he', {granularity:'grapheme'}).segment(text),
      ({index,segment})=>({start:index,end:index+segment.length}));
  }
  // Older browsers: preserve Unicode code points and their combining marks.
  return Array.from(text.matchAll(/\P{M}\p{M}*|\p{M}+/gu),
    match=>({start:match.index,end:match.index+match[0].length}));
}

// Apply exactly one mark of each keyboard category to a Hebrew base.
// Do not normalize the whole field: preserve unrelated text and research marks.
function applyMark(current, start, end, mark) {
  const clusters = [...current.matchAll(/[\u05d0-\u05ea]\p{M}*/gu)];
  const cluster = clusters.find(({index, 0: text}) => start === end
    ? index < start && start <= index + text.length
    : index === start && index + text.length === end);
  if (!cluster) return { error: 'Place the cursor after a Hebrew letter or select one complete letter.' };
  const [base, ...marks] = Array.from(cluster[0]);
  const category = char => /[\u05b0-\u05bb]/u.test(char) ? 'vowel'
    : char === 'ּ' ? 'dagesh' : /[ׁׂ]/u.test(char) ? 'shin' : null;
  if (category(mark) === 'shin' && base !== 'ש') return {error: 'Shin and Sin dots belong on ש only.'};
  const replacement = (base + marks.filter(char => category(char) !== category(mark)).join('') + mark).normalize('NFD');
  return {next:current.slice(0, cluster.index) + replacement + current.slice(cluster.index + cluster[0].length), caret:cluster.index + replacement.length};
}


function editHebrewKeyboardText(current,start,end,value,maxLength=-1) {
  const noop={next:current,caret:start};
  const replace=(from,to,withText='')=>({
    next:current.slice(0,from)+withText+current.slice(to),
    caret:from+withText.length
  });
  let edit;
  if (value==='CLEAR') edit={next:'',caret:0};
  else if (value==='REMOVE_MARK') {
    // Explicit mark editing may remove only the mark just before the caret.
    const mark=current.slice(0,start).match(/\p{M}$/u)?.[0];
    edit=start===end&&mark?replace(start-mark.length,start):noop;
  } else if (MARKS.some(([mark])=>mark===value)) {
    edit=applyMark(current,start,end,value);
  } else {
    const ranges=keyboardGraphemes(current);
    const containing=point=>ranges.find(r=>r.start<point&&point<r.end);
    if (start!==end) {
      // Extend a partial selection only to the touched grapheme boundaries.
      edit=replace(containing(start)?.start??start,containing(end)?.end??end,
        value==='BACKSPACE'?'':value);
    } else if (value==='BACKSPACE') {
      const previous=ranges.find(r=>r.start<start&&start<=r.end);
      edit=previous?replace(previous.start,previous.end):noop;
    } else {
      // Insert after the whole visible letter, never between its base and marks.
      const point=containing(start)?.end??start;
      edit=replace(point,point,value);
    }
  }
  if (edit.error) return edit;
  if(maxLength>=0&&edit.next.length>maxLength) return {error:'Text field is full.'};
  return edit;
}

if (typeof document !== "undefined") {
  const panel = document.createElement('section');
  panel.className = 'hebrew-keyboard';
  panel.id = 'hebrew-keyboard-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'On-screen Hebrew keyboard');
  panel.setAttribute('role', 'region');

  const heading = document.createElement('div');
  heading.className = 'hebrew-keyboard__heading';
  const title = document.createElement('strong');
  title.textContent = 'Hebrew keyboard';
  const help = document.createElement('span');
  help.textContent = 'Letters and marks · Alt+↓ to enter, Esc to close';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'hebrew-keyboard__close';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close Hebrew keyboard');
  heading.append(title, help, close);
  panel.append(heading);
  const status = document.createElement('p');
  status.className = 'hebrew-keyboard__status';
  status.setAttribute('role', 'status');
  panel.append(status);

  const keyRows = document.createElement('div');
  keyRows.className = 'hebrew-keyboard__rows';
  panel.append(keyRows);
  let activeField = null;
  let activeTrigger = null;
  let restoringFocus = false;

  function updateValue(field, next, caret) {
    // Use the native setter so controlled React fields receive the change too.
    const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(field, next);
    field.setSelectionRange(caret, caret);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function insertText(value, keepKeyFocus = false) {
    if (!activeField?.isConnected || activeField.disabled || activeField.readOnly) return;
    const field = activeField;
    const start = Number.isInteger(field.selectionStart) ? field.selectionStart : field.value.length;
    const end = Number.isInteger(field.selectionEnd) ? field.selectionEnd : start;
    const edit=editHebrewKeyboardText(field.value,start,end,value,field.maxLength);
    status.textContent=edit.error||'';
    if(!edit.error) {
      // A no-op may reposition the caret but cannot invalidate a search or
      // a research draft by emitting a made-up input event.
      if(edit.next!==field.value) updateValue(field,edit.next,edit.caret);
      else if(start===end&&edit.caret!==start) field.setSelectionRange(edit.caret,edit.caret);
    }
    if (!keepKeyFocus) field.focus({ preventScroll: true });
  }

  function makeKey(label, value, kind = 'letter') {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = `hebrew-key hebrew-key--${kind}`;
    key.textContent = kind === 'mark' ? '◌' + value : value === ' ' ? 'Space' : value === 'BACKSPACE' ? '⌫' : value === 'CLEAR' ? 'Clear' : value === 'REMOVE_MARK' ? 'Remove mark' : value;
    key.setAttribute('aria-label', label);
    key.title = label;
    if (kind === 'letter' || kind === 'mark') {
      // The accessible name is English; only the displayed glyph is Hebrew.
      key.lang = 'en';
      const glyph = document.createElement('span');
      glyph.lang = 'he';
      glyph.dir = 'rtl';
      glyph.textContent = key.textContent;
      key.replaceChildren(glyph);
    }
    if (kind === 'mark' || value === 'שׁ' || value === 'שׂ') {
      const caption = document.createElement('span');
      caption.className = 'hebrew-key__caption';
      caption.lang = 'en';
      caption.dir = 'ltr';
      caption.textContent = label;
      caption.setAttribute('aria-hidden', 'true');
      key.append(caption);
      if (kind === 'letter') key.classList.add('hebrew-key--pointed');
    }
    key.addEventListener('pointerdown', event => event.preventDefault());
    key.addEventListener('click', event => insertText(value, event.detail === 0 && document.activeElement === key));
    return key;
  }

  for (const row of LETTER_ROWS) {
    const group = document.createElement('div');
    group.className = 'hebrew-keyboard__row';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Hebrew letters');
    for (const [letter, name] of row) group.append(makeKey(name, letter));
    keyRows.append(group);
  }

  const markRow = document.createElement('div');
  markRow.className = 'hebrew-keyboard__row hebrew-keyboard__row--marks';
  markRow.setAttribute('role', 'group');
  markRow.setAttribute('aria-label', 'Hebrew vowel and reading marks');
  for (const [mark, name] of MARKS) markRow.append(makeKey(name, mark, 'mark'));
  keyRows.append(markRow);

  const actionRow = document.createElement('div');
  actionRow.className = 'hebrew-keyboard__row hebrew-keyboard__row--actions';
  actionRow.setAttribute('role', 'group');
  actionRow.setAttribute('aria-label', 'Keyboard editing keys');
  actionRow.append(
    makeKey('Insert a space', ' ', 'action'),
    makeKey('Insert maqaf', '־', 'action'),
    makeKey('Insert geresh', '׳', 'action'),
    makeKey('Insert gershayim', '״', 'action'),
    makeKey('Remove mark', 'REMOVE_MARK', 'action'),
    makeKey('Delete before the cursor', 'BACKSPACE', 'action'),
    makeKey('Clear the text field', 'CLEAR', 'action'),
  );
  keyRows.append(actionRow);
  document.body.append(panel);

  function show(field, trigger) {
    if (field.disabled || field.readOnly) return;
    if (activeTrigger !== trigger) activeTrigger?.setAttribute('aria-expanded', 'false');
    activeField = field;
    activeTrigger = trigger;
    panel.hidden = false;
    status.textContent = '';
    trigger.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => {
      if (panel.hidden || activeField !== field) return;
      const panelTop = panel.getBoundingClientRect().top;
      const fieldBottom = field.getBoundingClientRect().bottom;
      if (fieldBottom > panelTop - 12) window.scrollBy({ top: fieldBottom - panelTop + 24, behavior: 'smooth' });
    });
  }

  function hide(restore = true) {
    if (panel.hidden) return;
    const field = activeField;
    panel.hidden = true;
    activeTrigger?.setAttribute('aria-expanded', 'false');
    activeField = null;
    activeTrigger = null;
    if (restore && field?.isConnected && !field.disabled) {
      restoringFocus = true;
      try { field.focus({ preventScroll: true }); } finally { restoringFocus = false; }
    }
  }

  function belongsToKeyboard(target) {
    return target instanceof Node && (
      panel.contains(target) || activeField?.contains(target) || activeTrigger?.contains(target)
    );
  }

  close.addEventListener('click', () => hide());
  // This is a non-modal writing aid. Leaving it for another control must
  // never restore focus to the abandoned field or cover that control.
  document.addEventListener('focusin', event => {
    if (!panel.hidden && !belongsToKeyboard(event.target)) hide(false);
  });
  document.addEventListener('pointerdown', event => {
    if (!panel.hidden && !belongsToKeyboard(event.target)) hide(false);
  }, true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden && belongsToKeyboard(event.target)) {
      event.preventDefault();
      hide();
    }
  });

  function wireField(field) {
    if (wiredFields.has(field) || ['button', 'checkbox', 'radio', 'submit', 'reset'].includes(field.type)) return;
    wiredFields.add(field);
    field.setAttribute('aria-keyshortcuts', 'Alt+ArrowDown Escape');
    if (field.hasAttribute('data-hebrew-keyboard-only')) field.setAttribute('inputmode', 'none');
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'hebrew-keyboard-trigger';
    trigger.textContent = 'א ב ג · Hebrew keyboard';
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', () => {
      if (!panel.hidden && activeField === field) hide();
      else {
        field.focus({ preventScroll: true });
        show(field, trigger);
      }
    });
    const label = field.closest('label');
    (label || field).after(trigger);
    field.addEventListener('focus', () => { if (!restoringFocus) show(field, trigger); });
    field.addEventListener('keydown', event => {
      // A physical keyboard can enter the key panel without traversing
      // all intervening page controls. Escape returns to the text field.
      if (event.key === 'ArrowDown' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && !field.disabled && !field.readOnly) {
        event.preventDefault();
        if (activeField !== field || panel.hidden) show(field, trigger);
        keyRows.querySelector('button')?.focus();
      }
    });
  }

  function scanFields(root) {
    if (root instanceof Element && root.matches(FIELD_SELECTOR)) wireField(root);
    root.querySelectorAll?.(FIELD_SELECTOR).forEach(wireField);
  }

  scanFields(document);
  new MutationObserver(records => {
    if (activeField && !activeField.isConnected) hide(false);
    for (const record of records) record.addedNodes.forEach(node => {
      if (node instanceof Element) scanFields(node);
    });
  }).observe(document.body, { childList: true, subtree: true });

}
