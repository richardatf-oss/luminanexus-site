# Aleph 37 and 40 — source-backed vowel correction

Private cumulative candidate; no production deployment.

The prior canonical lessons 37 and 40 used בֶּן as standalone “son,” and lesson 37 attributed that spelling to the Three Eggs (Segol) cue. Teach the standalone form בֵּן (Tsere), while preserving the legitimate linked/construct example בֶּן־ in the teacher note. The consonants are unchanged. The learner review explicitly distinguishes two dots (AY as in brake, the Ivrit HaOr classroom mnemonic) from three dots (EH as in egg); the teacher note explains that many modern Israeli speakers merge these vowels as e. This is a teaching correction, not a rejection of the linked form or other pronunciation traditions.

Primary text witnesses: [Genesis 4:25](https://www.sefaria.org/Genesis.4.25?lang=he), standalone בֵּן in the birth of Seth; [Genesis 5:32](https://www.sefaria.org/Genesis.5.32?lang=he), linked בֶּן־ in an age expression. The linked spelling is not the isolated dictionary exercise answer.

Updated canonical JSON, generated online lessons and Chavruta link, student workbook, public editable DOCX, PDF and teacher answers together. The regenerated cover also correctly says 40 lessons rather than the old 36. Source and public editable DOCX bytes match. The PDF is still 57 US-letter pages, with embedded Frank Ruhl Libre; text and exact 72-dpi raster comparison against the base found changes only on pages 1, 43, 46, 56. Visually reviewed the affected lesson and answer pages. The already-existing page 47 continuation of Lesson 40 is unchanged and may be improved in a separate print-layout pass. No unrelated workbook was regenerated.

Regression: `test/curriculum-alignment.test.js` verifies canonical lesson examples/answer, distinction and teacher references, website and both DOCX files and cover count. `qa/aleph_tsere.py` checks both lessons, real right/wrong feedback and the Chavruta question URL on narrow and desktop layouts. Independent qualified Hebrew educator review remains a separate release step.
