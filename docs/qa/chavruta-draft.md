# Chavruta unsent question protection

Private change against main d7dc511b31c615ddc4476e524955a3db025c60af. Actual browser reproduction: type a pointed Hebrew question while studying the Bet lesson, then select Judaism & Jewish life; the previous app cleared the draft immediately. It also retained the prior lesson card if the user later returned to Hebrew mode.

- Selecting a different study area clears the prior conversation and stale lesson/calendar handoff but retains the unsent question in the editable box, with a visible explanation. It does not send it.
- Sample question, in-page contextual handoff (e.g. name explorer), and Start a new study require a clear native browser confirmation if they would replace a nonempty different draft. Declining leaves the draft/context unchanged. For same-page contextual links, the cancelable app event prevents a rejected handoff from changing the URL. Regular Chavruta navigation without a new context does not replace the draft.
- This is an in-page safeguard only: no new persistence of questions, transcript, profile or voice. Leaving/reloading the page still follows the existing session-only behavior. Browser back/forward handling and physical assistive-device testing remain outside this check.

`qa/chavruta_draft.py` uses real Chromium at 320/390/1366. It reproduces initial loss on the previous build, then verifies retained pointed Hebrew when switching modes, dismissal of stale lesson card, decline/accept for sample, real name explorer, local same-page link fixture, ordinary navigation and start-new-study. A fake answer endpoint verifies no unintended request and exactly one intended submit. All test inputs synthetic; no live API/audio. Full locked build/check passes 148 existing tests. CI invokes the new browser test.
