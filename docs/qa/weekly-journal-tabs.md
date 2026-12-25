# Guided Passage Journal: stale-tab and conflict protection

Private candidate against main d7dc511b31c615ddc4476e524955a3db025c60af. The previous controller wrote every field when switching portions or exiting, even when no edits occurred. Two deterministic DOM-adapter tests reproduced loss of another tab's observation and disjoint changes. A legacy daily record also returned after a clear that merely removed its weekly key.

Changes:
- Keep a baseline for the open portion, and save only fields changed by this tab. Read the current browser record before saving; merge independent edits and preserve unknown stored fields. Reject same-field conflicts rather than silently overwrite, retain the open draft through portion switches, and tell the learner to download/copy it before leaving.
- Download the visible text draft with portion, date and calendar labels, regardless of browser-save outcome. No request or upload is made.
- Explicit clear writes a blank weekly journal, rather than falling back to the legacy daily note. Older daily records are preserved; unsuccessful saves report the problem. Malformed stored JSON is not overwritten.
- Browser localStorage is not a transactional cross-tab database: sequential saves are checked, but simultaneous writes cannot be made atomic by this approach. Drafts retained only in memory must be downloaded/copied before closing or reloading the page. No synchronization between devices is claimed.

Tests: two new DOM-adapter regressions fail on prior source, pass with fix. `qa/journal_tabs.py` actual two tabs in one Chromium context verifies stale navigation, field merge, conflicting draft download and round-trip across portions, legacy clear surviving reload, and 390px layout. Offline manual-portion fixture; no personal notes or live services used. CI adds this browser test.
