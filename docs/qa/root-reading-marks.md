# Root Explorer: optional reading-mark constraints

Private cumulative candidate. The original broad search intentionally discarded vowel/reading marks, which made typed Shin and Sin return the same ten families; a standalone combining mark also matched all 41. Broad consonant/English/transliteration search is preserved as the default (marks alone no longer match everything).

An optional **Respect typed vowel and letter marks** checkbox constrains curated example words to the supplied marks on their respective consonants. Matching uses normalized Hebrew letter-plus-mark clusters; final form equivalence, whitespace/maqaf separators and ignoring cantillation are unchanged. Unspecified marks remain unconstrained; this is a partial marked spelling search, not a complete morphological lexicon or a claim that a root itself must have one fixed vocalization. Actual matched example cards are visibly labeled while their family members remain available for comparison. When no example matches, the UI explicitly says the result is limited to the curated collection.

Examples in the existing data: typed שׂ with marks respected finds the two curated families שמח and נגש; שׁ finds the other eight example families. שָׂ narrows to שמח; סֵפֶר finds ספר while סֶפֶר finds no matching example. Default search again finds ספר. No new vocabulary or claims were added. Mark constraints support Dagesh and canonical ordering; a mark cannot migrate to a different letter.

Unit tests and actual Chromium browser test cover broad versus marked searches, final-letter and normalization behavior, mark-only input, no-result state, keyboard entry and ordinary English navigation. Shared Hebrew keyboard focus regression updated for the new control. No live deployment or external Chavruta request.
