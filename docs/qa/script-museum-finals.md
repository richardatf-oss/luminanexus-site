# Word Desk: inspect the actual final letterform

Private cumulative candidate. Previously selecting ם in שָׁלוֹם (or ך in מֶלֶךְ) jumped to the ordinary Mem/Kaf picker entry. This mismatched the selected written form and missed the teaching comparison. Actual browser regression reproduced the wrong Mem selection before the fix.

The word's letter button now selects its exact Hebrew picker entry. Square Hebrew, Ktav Ashurit digital font, Rashi and modern handwriting therefore retain the written final glyph; the three historical scripts still show the ordinary corresponding alphabet position through the existing model. The action cancels previous spoken study, transfers focus to the exact selected button, and does not change the chosen word or its optional source-string handoff. English button labels are marked English, while their glyph spans are Hebrew.

The word desk also includes son בֵּן, silver/money כֶּסֶף, and tree עֵץ, reusing the Letter Lab's existing vocabulary data for Nun, Peh and Tsadi. Alongside peace and king, all five final forms can now be inspected directly from real word examples, without adding new historical spelling claims.

The regression exercises all five word examples, correct selected current Hebrew forms, ordinary historical mappings, pointer/focus behavior, pointed/unpointed optional handoff, narrow/wide layout, and failure-handling for the Shlomo Stam font. Font metadata audit confirms all 27 Hebrew or 22 historical code points exist in each corresponding shipped font; this is coverage, not proof of specific manuscript authenticity. No speech service, cross-site execution, or external network request is used in browser tests. Digital glyphs remain clearly distinguished from historical artifacts and qualified scribal review.
