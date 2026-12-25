# Word Garden exact-lesson and review journey

Previously the game offered only six coarse lesson checkpoints, although
five unique cards are available after Bet lesson 2. A browser fixture
confirmed that a learner at lesson 2 could not select their completed lesson.
The generated deck also contained two canonically equivalent spellings of
the son card, differing only in Hebrew combining-mark order.

Current data generation walks every canonical Bet lesson and offers every
completed checkpoint with at least five unique reading cards and three
distinct answer choices (lessons 2–36). NFC-equivalent spellings keep the
earliest lesson's exact written card and gloss. Ambiguous future duplicate
glosses fail generation rather than silently create unfair multiple-choice
questions. All 35 stages are checked against the source curriculum and no
future lesson supplies a prompt or distractor.

The five-card round remains untimed. After answering, a visual garden
reflects actual card outcomes; the learner can review each missed card
with its exact word/phrase, English meaning and source lesson link, and
retry just those cards. The retry progress and count adjust to the actual
deck size. A new round or another completed lesson is selectable after
results. Every card retains source lesson; the focused Hebrew prompt has
language/direction markup and long connected passages are sized to fit.
Scoring measures selected meanings, not independently assessed reading
ability. Scores and missed-card lists are session-only, not saved.

Actual built Chromium journeys at 320, 390 and 1366 pixels include lesson
2, two wrong answers, source links, a two-card retry, correct retry,
change lesson, selected lesson 36 with connected reading, and replay.
No accounts, personal learner records, new lexical claims or educator
certification. The existing printed Bet curriculum is unchanged.
