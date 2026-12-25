# Aleph final lesson print layout

Private cumulative candidate; no public release. The earlier 57-page PDF split the final reading trail into lesson 40 on page 46 and a mostly empty self-check continuation on page 47. The previous accuracy pass corrected the word בֵּן but did not alter this preexisting pagination.

The canonical lesson specifies `print_example_columns: 2`. The workbook generator now supports an explicit two-column review grid, preserving each example in its own cell with 20-point Frank Ruhl Libre Hebrew and the existing English size, in the same order; the odd last example spans both columns. Visual inspection confirms readable spacing, full response lines, all choices and confidence check on the same page. No content removed or reduced in font size; website lesson is unchanged. The source and downloadable DOCX are byte-identical.

New PDF: 56 US-letter pages, all 40 student lessons one page each, teacher answer key begins page 47. Exact 72-dpi raster comparison to previous 57-page private PDF matched every unaffected page byte-for-byte (55 pages), only page 46 changed and old page 47 was consolidated into it. Embedded fonts verified.

`qa/aleph_print_layout.py` fails on previous PDF and passes on revised source and dist PDF, checks actual extracted headings and readiness labels of all 40 student pages, and reviewed 56-page count. If later curriculum changes intentionally change pagination, re-review and update the test—not merely the expected number. `test/curriculum-alignment.test.js` checks the grid's five exact example strings, two/two/one cell structure, 20-point complex Hebrew sizes and row split protection. These tests supplement visual review; they cannot themselves guarantee all text shaping or print fit.
