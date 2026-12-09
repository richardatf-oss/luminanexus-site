# Workbook and answer alignment

## Findings and repairs

- The Bet PDF served from production at the start of this audit was 786,444 bytes, had no final PDF trailer, and opened as zero pages. Rebuilt the complete 79-page workbook from the canonical curriculum.
- Bet lessons 25 and 26 keyed complete word pairs while their printed choices were individual words and “Both.” The online checks and printable exercises now offer literal pairs.
- Bet lesson 31 asked for all four family words but offered only son, daughter, and “Both.” It now offers the full four-word line, and the print key points to that line.
- Bet lesson 32's key included the final “small fish” sentence absent from the selected question-and-answer option. The target and key now match the shorter option actually offered.
- Aleph and Gimel teacher keys contained questions absent from the student pages. Student pages now include the same canonical questions and all choices. Numbered practice restarts within each lesson, and teacher notes remain in the key.
- Teacher-key groups stay together across page boundaries. Page breaks belong to the next heading, avoiding empty pages caused by a standalone page-break paragraph at a full-page boundary.
- The Gimel first-lesson static meaning check now uses canonical choices, and its printable includes the existing Gimel warm-up.
- Bet's sound descriptions wrap within their column; the lesson 17 Qof/Tet note no longer runs beyond the page edge.
- Workbook builders validate completed output before replacing downloads. The normal quality command checks the source and built downloads, and a regression fixture rejects the previous truncated-upload size.

## Verification

- Rebuilt all three courses: Aleph 50 PDF pages, Bet 79, Gimel 42.
- Scanned text bounds and page contents across all 171 pages: no blank pages or text beyond page bounds. Visually reviewed representative direction, Hebrew, student-check, corrected Bet-exercise, and answer-key pages.
- Checked every Bet practice target against the literal student choices, and every Aleph/Gimel keyed question and choice against the student DOCX sections.
- Production build, page/section link checks, both source/built workbook checks, and all 61 Node tests pass.

These checks establish artifact completeness and assessment alignment. Qualified Hebrew review, pronunciation review, first-use/distractor review, and assistive-technology testing remain separate roadmap work; this audit does not certify them complete.
