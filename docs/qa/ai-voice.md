# AI voice verification — 2026-12-08 (America/Phoenix)

Preview: https://deploy-preview-58--luminanexusorg.netlify.app/letter-lab.html
Implementation commit: 60813c7dd5bcc071fe3452c4e4faab3a54b9451f

## Behavior

- Selecting a letter controls all eligible vowel examples; the AI request carries canonical letter/vowel/variant identifiers.
- Hebrew examples and final-form words, English instructions, visible page text, and Chavruta answers use the shared server-generated audio player.
- Existing OPENAI_API_KEY is used only in the Netlify function. The current default audio model is gpt-audio-1.5, Marin, MP3 via Chat Completions; OPENAI_SPEECH_MODEL can override the model server-side.
- AI voice disclosure is visible. Hebrew pronunciation remains a practice aid awaiting qualified review.
- One queue per page; changing selections or pressing Stop aborts the browser request, pauses audio, clears the source and releases its object URL. An already-running server request may finish after the browser stops.
- Native audio controls support browsers that require a second Play gesture after asynchronous generation.
- POST input is bounded to 600 characters (client chunks at 450). Platform rate limit: 30 requests per IP/domain per minute. Upstream timeout: 45 seconds. Only canonical patterns are cached server-side; browser clips are kept in a bounded session-memory cache.

## Verification

- Production build succeeds.
- Local link/navigation checks: 483 destinations valid.
- Workbook integrity unchanged: Aleph 50, Bet 79, Gimel 42 pages, source and dist.
- All 73 automated tests pass, including request validation, upstream errors, cancellation, stale completion, playback restrictions, caching, and long mixed-language text.
- Actual preview endpoint returned HTTP 200 audio/mpeg for Mem + Patach: 5,469 bytes, 0.648 seconds, valid MP3 verified with ffprobe.
- Browser: Mem + Patach generated audio and reached Finished without installed device voices.
- Browser: English lab instructions played; Stop returned Stopped.
- Browser: page reader played and stopped through the same queue.
- Browser: a real Chavruta answer containing pointed אוֹר exposed Hear response; audio advanced to 5.126/8.25 seconds, paused=false, readyState=4, and then reached Finished.
- No application console errors observed; unrelated browser extension metadata errors were present.

## Release state

Production remains on the manually locked Netlify release. An earlier production Publish click was rejected by automatic approval review, requiring explicit user approval for the final release. No attempt was made to bypass that restriction. This implementation is available on the deploy preview pending approval.
