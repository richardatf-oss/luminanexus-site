# Ivrit HaOr curriculum sources

Each reading track has one canonical lesson source. The build scripts generate the online material and printable workbook from those records. All three tracks share `letter-vowel-foundations.json`, a required prerequisite covering 22 letters, five final forms, and 13 common vowel signs, including the three reduced hataf vowels.

- `aleph-track.json` contains the active 40-lesson Aleph sequence, including its class vowel cues and interactive checks.
- `bet-track.json` contains the 36-lesson Bet decoding course.
- `gimel-track.json` contains all 36 Gimel reading lessons, vocabulary examples, pronunciations, meanings, and quiz answers. The course keeps its existing progress tracking and interactive map.

Run `python scripts/build_hebrew_tracks.py` to regenerate all three tracks. Pass track names to build selected courses, for example `python scripts/build_hebrew_tracks.py Aleph Gimel`. Aleph and Gimel are built by `scripts/build_foundation_tracks.py`; Bet is built by `scripts/build_bet_track.py`.

Regeneration requires Python 3, `python-docx`, LibreOffice (`soffice`), Pillow, fontTools, and ReportLab. Bet’s illustration/PDF builder uses Pillow, fontTools, and ReportLab. Aleph and Gimel use python-docx and LibreOffice.

The build creates the Aleph and Gimel lesson pages, Gimel runtime data, editable DOCX workbooks under `docs/workbooks-source/`, and matching PDFs under `public/downloads/`. Bet has its own generator and the same canonical-source rule. Hebrew display uses Frank Ruhl Libre. Classroom cues are memory aids; teacher notes preserve pronunciation differences and vowel scope. The shared workbook foundation is added before Lesson 1 in Aleph, Bet, and Gimel; the online tracks link to the same required lesson. Qamatz qatan is taught as a word-specific reading of the qamatz sign, and dagesh is explicitly distinguished from vowels.

Directionality is rendered by `scripts/curriculum_text.py`. English examples remain left-to-right; Hebrew runs are isolated right-to-left. Direction demonstrations use fixed physical positions rather than neutral arrow characters inside mixed-script strings. The workbook builder sets complex-script fonts and sizes explicitly and checks that Frank Ruhl Libre is available before PDF conversion. Regenerating Aleph also refreshes the public editable DOCX so it matches the active 40-lesson sequence.

Aleph and Gimel student pages include the canonical question and every answer choice; their teacher keys use the same records. Bet's independent exercises and practice keys must share literal answer targets, including full sets and phrase boundaries. `pnpm run check` validates both source and built PDF downloads for complete trailers and page records, and tests that keyed targets are actually offered to students. Inspect rendered PDFs after rebuilding: structural checks do not assess Hebrew pronunciation, instructional accuracy, clipping, or page composition. Qualified Hebrew review remains a separate release task.

For a compact printed review of several short examples, a lesson may explicitly set `print_example_columns: 2`; otherwise the workbook retains the one-column example layout. Preserve the Hebrew font size and verify the actual PDF, including the readiness check. The Aleph print-layout regression covers all 40 student lesson pages.
