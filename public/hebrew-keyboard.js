const LETTER_ROWS = [
  [['א', 'Aleph'], ['ב', 'Bet'], ['ג', 'Gimel'], ['ד', 'Dalet'], ['ה', 'Hei'], ['ו', 'Vav'], ['ז', 'Zayin'], ['ח', 'Chet'], ['ט', 'Tet']],
  [['י', 'Yod'], ['כ', 'Kaf'], ['ל', 'Lamed'], ['מ', 'Mem'], ['נ', 'Nun'], ['ס', 'Samekh'], ['ע', 'Ayin'], ['פ', 'Pe'], ['צ', 'Tsadi']],
  [['ק', 'Qof'], ['ר', 'Resh'], ['ש', 'Shin'], ['ת', 'Tav'], ['ך', 'Final Kaf'], ['ם', 'Final Mem'], ['ן', 'Final Nun'], ['ף', 'Final Pe'], ['ץ', 'Final Tsadi']],
];

const MARKS = [
  ['ַ', 'Patach'], ['ָ', 'Qamatz'], ['ֶ', 'Segol'], ['ֵ', 'Tsere'],
  ['ִ', 'Hiriq'], ['ֹ', 'Holam'], ['ֻ', 'Kubutz'], ['ְ', 'Sheva'],
  ['ּ', 'Dagesh'], ['ׁ', 'Shin dot'], ['ׂ', 'Sin dot'],
  ['ֲ', 'Hataf Patach'], ['ֱ', 'Hataf Segol'], ['ֳ', 'Hataf Qamatz'],
];

const FIELD_SELECTOR = 'input[lang="he"], textarea[lang="he"], [data-hebrew-keyboard]';
const wiredFields = new WeakSet();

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
  help.textContent = 'Letters and vowel marks';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'hebrew-keyboard__close';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close Hebrew keyboard');
  heading.append(title, help, close);
  panel.append(heading);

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
    const current = field.value;
    if (value === 'BACKSPACE') {
      if (start !== end) {
        updateValue(field, current.slice(0, start) + current.slice(end), start);
      } else if (start > 0) {
        const prefix = current.slice(0, start);
        let removeStart;
        if (typeof Intl.Segmenter === 'function') {
          const segments = [...new Intl.Segmenter('he', { granularity: 'grapheme' }).segment(prefix)];
          removeStart = start - (segments.at(-1)?.segment.length || 1);
        } else {
          const points = Array.from(prefix);
          let removed = points.pop() || '';
          if (/\p{M}/u.test(removed)) {
            while (points.length && /\p{M}/u.test(points.at(-1))) removed = points.pop() + removed;
            if (points.length) removed = points.pop() + removed;
          }
          removeStart = start - removed.length;
        }
        updateValue(field, current.slice(0, removeStart) + current.slice(end), removeStart);
      }
    } else if (value === 'REMOVE_MARK') {
      // Remove only the immediately preceding combining mark, never its base letter.
      const mark = current.slice(0, start).match(/\p{M}$/u)?.[0];
      if (start === end && mark) updateValue(field, current.slice(0, start - mark.length) + current.slice(end), start - mark.length);
    } else if (value === 'CLEAR') {
      updateValue(field, '', 0);
    } else {
      const next = current.slice(0, start) + value + current.slice(end);
      if (field.maxLength < 0 || next.length <= field.maxLength) updateValue(field, next, start + value.length);
    }
    if (!keepKeyFocus) field.focus({ preventScroll: true });
  }

  function makeKey(label, value, kind = 'letter') {
    const key = document.createElement('button');
    key.type = 'button';
    key.className = `hebrew-key hebrew-key--${kind}`;
    key.textContent = value === ' ' ? 'Space' : value === 'BACKSPACE' ? '⌫' : value === 'CLEAR' ? 'Clear' : value === 'REMOVE_MARK' ? 'Remove mark' : value;
    key.setAttribute('aria-label', label);
    if (kind === 'letter' || kind === 'mark') {
      key.lang = 'he';
      key.dir = 'rtl';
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
    trigger.setAttribute('aria-expanded', 'true');
    field.setAttribute('aria-keyshortcuts', 'ArrowDown Escape');
    requestAnimationFrame(() => {
      if (panel.hidden || activeField !== field) return;
      const panelTop = panel.getBoundingClientRect().top;
      const fieldBottom = field.getBoundingClientRect().bottom;
      if (fieldBottom > panelTop - 12) window.scrollBy({ top: fieldBottom - panelTop + 24, behavior: 'smooth' });
    });
  }

  function hide() {
    const field = activeField;
    panel.hidden = true;
    activeTrigger?.setAttribute('aria-expanded', 'false');
    activeField = null;
    activeTrigger = null;
    if (field?.isConnected && !field.disabled) {
      restoringFocus = true;
      try { field.focus({ preventScroll: true }); } finally { restoringFocus = false; }
    }
  }

  close.addEventListener('click', hide);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !panel.hidden) {
      hide();
    }
  });

  function wireField(field) {
    if (wiredFields.has(field) || ['button', 'checkbox', 'radio', 'submit', 'reset'].includes(field.type)) return;
    wiredFields.add(field);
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
      if (event.key === 'Escape' && !panel.hidden) hide();
      // A physical keyboard can enter the key panel without traversing
      // all intervening page controls. Escape returns to the text field.
      if (event.key === 'ArrowDown' && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && field instanceof HTMLInputElement && activeField === field && !panel.hidden) {
        event.preventDefault();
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
    for (const record of records) record.addedNodes.forEach(node => {
      if (node instanceof Element) scanFields(node);
    });
  }).observe(document.body, { childList: true, subtree: true });
