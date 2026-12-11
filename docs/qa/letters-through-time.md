# Letters through time expansion — 2026-12-09

Built from the latest main branch db0fec8, including the gate root-count fix (#59) and the unified discovery/AI release (#58). Do not publish the older 55c315b deployment: automatic approval review rejected that stale target because newer completed builds exist.

## Additions

- Selectable letter comparison: modern square Hebrew, Ktav Ashurit, Rashi print, handwriting type, and Phoenician, Imperial Aramaic, and Samaritan digital forms.
- Five curated modern Hebrew words with pointed/unpointed views, corresponding historical characters, final-form handling, letter inspection, and AI modern-Hebrew playback.
- Explicit distinction between character substitution, language translation, artifact facsimiles, and historical pronunciation.
- Six artifact cases with material filters; new cases include Lachish Letter II, Dead Sea Scroll script examples, and a Damascus Codex page.
- Three linked visit trails: first look, word reader, curator.
- Two additional timeline stops and a local Imperial Aramaic font under the existing Noto OFL license.

## Sources for new historical content

- Unicode, chapter 10 (Phoenician and Imperial Aramaic): https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-10/
- Israel Antiquities Authority, Languages and Scripts: https://www.deadseascrolls.org.il/learn-about-the-scrolls/languages-and-scripts?locale=en_US
- British Museum, Lachish Letter II (museum-authored Google Arts & Culture record): https://artsandculture.google.com/asset/lachish-letter-ii/4QFvFeRkdihmAw?hl=en
- National Library of Israel, A Page from the Damascus Codex, Tenth Century: https://www.nli.org.il/en/education/teaching-resources/primary-sources/nnl_edu997013134939805171
- Font: https://github.com/notofonts/noto-fonts/tree/main/hinted/ttf/NotoSansImperialAramaic

## Validation

All 77 tests pass. New tests cover all 22 codepoint correspondences in each historical script, logical RTL order, vowel stripping, final forms, rejected input, curated words, and actual trail anchor targets. All 22 Imperial Aramaic font glyphs are present. Production build, internal navigation, and workbook integrity pass. Browser validation is recorded in the PR.

## Follow-up — 2026-12-10

- The page now shows five labeled examples in its quick look and interactive comparison: modern square Hebrew, Ktav Ashurit in Shlomo Stam, Phoenician-block encoding, Imperial Aramaic, and Samaritan. Timeline cards add related digital glyphs beside the historical explanations; these are not artifact facsimiles.
- The supplied Ktav Ashurit proof image displays all seven three-tagin letters. The crown-recognition exercise remains hidden until the Shlomo Stam font loads, so it cannot silently fall back to modern Hebrew.
- The selector covers all 27 Hebrew letter forms: 22 regular positions and five final forms. Tests check the historical Unicode mappings and final-form correspondence.
- Beit Yosef, Ari, and Vellish notes compare the ḥet forms described in the 2025 open-access palaeographic study. Its drawn comparison is labeled as a drawing, and the dating of the modern humped form is described as debated: https://brill.com/view/journals/rrj/28/2/article-p127_1.pdf

### Current validation and remaining review

The latest full check passes: production build, internal destinations, workbook integrity, and 78 tests. GitHub Quality run #218 passed for commit `c4b83a3`.

Browser and mobile visual checks, plus qualified scribal review of tradition-specific specimens, remain open. Auto-publishing is disabled; these commits have not deployed the site.

## Extended script specimens — 2026-12-10

- Added local Noto Sans Ugaritic and Nabataean glyph examples with Unicode labels and writing directions, plus Noto Rashi Hebrew and modern cursive samples in Gveret Levin.
- Extended the 27-form letter selector and word desk to show Rashi print and handwriting type alongside modern square Hebrew, Ktav Ashurit, and three related historical script columns. The page labels Rashi and cursive as Hebrew type styles, not separate ancient scripts.
- Added Noto font files under the existing Noto OFL license. Gveret Levin’s font, OFL license, and author credits are included with the site assets.
- Proto-Sinaitic remains linked to the Mnamon research page’s documented Sinai 345 inscription because there is no standardized Unicode block for those signs; the page does not invent a digital glyph.
- Verified the local font character ranges include U+10380 (Ugaritic Alpa), U+10881 (Nabataean Aleph), Hebrew letters in Noto Rashi, and Hebrew letters in Gveret Levin.

The full local check passes, including 78 tests. Browser/mobile visual checks and qualified review of STaM specimens remain open; auto-publishing remains disabled. The connected browser can inspect the currently published museum, but cannot reach this workspace’s local preview, so it does not verify the latest pushed source.

## Follow-up — 2026-12-11

- The pushed source now groups Hebrew type styles (modern square, Ktav Ashurit, Rashi print, and modern cursive) separately from the historical Phoenician-block, Imperial Aramaic, and Samaritan correspondences.
- The museum includes labeled examples for Ugaritic and Nabataean; Proto-Sinaitic is represented by a sourced inscription link because there is no standardized Unicode block for its signs.
- The latest Letter & Vowel Lab change adds a tap-triggered audio retry and an inline native player for browsers that block scripted playback. GitHub Quality run #223 passed for commit `3dbc0d5`.
- Live-page review confirms the public museum has the Aleph quick-look examples, but its interactive comparison desk is still the older layout. The public Letter & Vowel Lab also needs a post-release check to confirm the new retry/player is present.

### Still open

- Test the audio retry on the large touchscreen that previously had playback trouble; desktop browser inspection cannot establish behavior on that hardware.
- Check the updated museum comparison at mobile and tablet widths after the matching source is published.
- Obtain qualified review before labeling any specimen Beit Yosef, Ari, or Vellish.
- Do not mark the newer comparison or audio retry as production-verified until a deployment is explicitly authorized and then checked live. No deployment was performed for this follow-up.
