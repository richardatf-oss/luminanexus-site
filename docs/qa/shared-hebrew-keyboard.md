# Shared Hebrew keyboard: pointed entry improvements

Private candidate against `d7dc511b31c615ddc4476e524955a3db025c60af`. No public deployment.

## Reproduction and fix
- Browser reproduction on the previous cumulative candidate: typing Shin, Shin dot, Sin dot produced `שׁׂ` (both dots) instead of `שׂ`.
- Dedicated pointed Shin/Sin keys and visibly labeled vowel/Dagesh/dot keys; English accessible labels and Hebrew glyph language.
- Applying a vowel, Dagesh or Shin/Sin dot replaces prior marks in that category on the preceding or selected complete Hebrew letter; Shin/Sin dots on any other letter and unattached marks are declined with readable live status. Other combining marks and unrelated field text are preserved. This is input assistance, not a complete orthographic or linguistic validator; users can still type experimental text directly.
- Alt+Down moves focus into the panel from inputs and textareas; Escape returns to the text field without losing its draft. The stale keyboard closes if its field is removed.

## Evidence
`qa/hebrew_keyboard.py` reproduced the double-dot error before the fix, then passed actual Chromium at 320, 340, 375, 390 and 1366 CSS pixels. It verifies direct Shin/Sin keys, replacement and deduplication, unsupported mark feedback, grapheme backspace, selection and within-grapheme edits, preservation of existing cantillation and mixed text, no document overflow, focus restoration, keyboard-only operation and controlled React Chavruta input.

`qa/letter_lab.py` also passed 320/340/375/390, Chet/Patach audio cancellation while switching to Lamed (mock speech), final forms, 15 quiz rounds, keyboard focus and exact one-time Chavruta submission. The locked build/check suite passed 146 tests, 25 HTML routes, 553 local destinations and all 192 workbook pages. New browser regression wired into CI. Physical touchscreens, screen-reader hardware and real microphone/voice operation remain unverified.

## Focus and dismissal (later private pass)
The actual Root Explorer browser reproduced an open fixed keyboard after Tab moved from its search field and trigger to the unrelated filter. Escape could restore focus to the abandoned field. The panel now closes on outside pointer or focus without restoring focus, remains available inside the active field/trigger/panel, and explicit Close or Escape returns to the field. Alt+Down can reopen the keyboard after Escape. The close header stays visible when scrolling the keys, including a 320×360 viewport; the printed Letter Lab and Chavruta help now describes the actual shortcut. This is non-modal focus management, not a physical touchscreen or screen-reader certification. The regression verifies the original failure and the corrected Root Explorer focus journey alongside the existing pointed Hebrew and React tests.
