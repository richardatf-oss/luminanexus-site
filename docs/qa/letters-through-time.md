# Letters through time expansion — 2026-12-09

Built from the latest main branch db0fec8, including the gate root-count fix (#59) and the unified discovery/AI release (#58). Do not publish the older 55c315b deployment: automatic approval review rejected that stale target because newer completed builds exist.

## Additions

- Four-script letter comparison: square Hebrew, Phoenician-block representations, Imperial Aramaic, Samaritan.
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
