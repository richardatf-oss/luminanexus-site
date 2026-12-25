# Torah Engine numerical evidence (private review)

Before: the word search split only on whitespace. A synthetic row containing
`אָב־בֵּן` therefore counted the two contiguous words together, while the
display removed marks. The previous browser fixture containing 12 maqaf-linked
52-value atoms plus a separate 52-value verse returned only one word result.
The old result cap also stopped after a verse rather than after a specific
number of findings, and saving a text search could use a subsequently edited
query instead of the rendered result's query.

After: a word is explicitly a contiguous Hebrew letter atom, not a
morphological analysis. It is split at maqaf, whitespace, and other punctuation.
The same grapheme-aware NFKD offsets as the corpus are used; final forms use
ordinary values and the original delivered quote retains marks. All matching
atoms and whole verses are counted in the currently loaded index; display is
strictly capped, not the count. Both numeric text search and the dedicated
gematria tool use the same numerical evidence. Direct citations and broad
normalized consonant search remain separate; the latter labels possible
cross-boundary matches. Saving captures the query at search time and the
original source, dataset, optional corpus hash, and numerical occurrence
offsets. Legacy archive entries are not migrated or rewritten.

Unit tests cover maqaf, paseq, punctuation, presentation forms, final forms,
repeated occurrences, limits and whole verses. Local Chromium uses synthetic
IndexedDB records, no live Sefaria requests. The browser fixture is not
historical text and does not establish live corpus completeness. This is a
deterministic lookup, not evidence of intentional encoding, a lexical
dictionary, or a statistical test. No new qere/ketiv policy is introduced.
