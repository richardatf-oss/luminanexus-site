# Chavruta conversational voice (private candidate)

The study form now offers session-only **Voice conversation · speak and listen**.
No microphone starts on page load, navigation, or a spoken command. An explicit
Start listening action requests one short browser recognition session; choose
English (en-US) or Hebrew (he-IL) before beginning. Only the recognized final
text is added to the draft after the session ends. It is never submitted by
voice automatically. The learner can edit it, use the existing keyboard,
finish/cancel listening, or simply type.

This is speech-to-text, **not speaker identification, a voiceprint, or
background listening**. There is no application-side recording, audio upload
endpoint or transcript persistence. The browser may process audio through its
own speech-recognition service; this is disclosed before starting recognition.
Children should use dictation only with a parent/teacher. The application
cannot guarantee offline processing, language availability or recognition
accuracy. Unsupported browsers and permission/network failures retain normal
typed input. Dictation is cancelled on study context change, manual edit,
page hiding, explicit cancellation, or after 30 seconds. Timeout and late
callbacks do not modify a later study. Microphone is allowed only for the
site's own origin (camera/geolocation remain disabled); browser permission
still applies.

An opt-in session-only checkbox enables reading new Chavruta replies aloud
via the existing AI read-aloud service. The site does not start listening
after speaking. Beginning dictation stops the existing playback queue; the
learner can stop playback or explicitly play prepared audio if automatic
play is blocked. This does not change the existing teaching pronunciation
caveat, server-side AI speech key handling, or sitewide read-aloud controls.

Browser reference: [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition),
including its limited availability and possible browser-provider/server
recognition. The feature gracefully degrades when unavailable.

## Verification
Run `pnpm run check` and `python qa/chavruta_voice.py` after building with
Playwright Chromium installed. Browser regression uses a mocked recognition
engine and mocked Chavruta/speech responses/playback. Actual device microphone
hardware, browser recognition services (including Hebrew accuracy), and audible
AI speech have not been tested; user must enable microphone permission on a
supported browser for live use. No external AI/recognition calls or actual
generated speech were used in QA. Verify real deployment Permissions-Policy
before claiming live recognition.
