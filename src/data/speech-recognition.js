// Explicit, short, single-turn browser speech-to-text. No recording storage,
// speaker identification, wake word, automatic sending, or provider API key.
export const DICTATION_LANGUAGES = Object.freeze([
  { id: "en-US", label: "English" }, { id: "he-IL", label: "Hebrew (עברית)" },
]);
const ERROR_MESSAGES = {
  "not-allowed": "Microphone permission was denied. You can still type your question.",
  "service-not-allowed": "Speech recognition is not allowed in this browser. Please type your question.",
  "no-speech": "No speech detected. Try speaking again or type your question.",
  "audio-capture": "No microphone was available. Check your device or type your question.",
  "network": "The browser's speech recognition service is unreachable. Please type your question.",
  "language-not-supported": "This recognition language is unavailable in your browser. Choose another language or type.",
  "language-unavailable": "This on-device language is unavailable. Choose ordinary browser recognition or type.",
  "aborted": "Listening stopped. Your typed question is still here.",
};
export function appendDictation(draft, transcript, max = 1200) {
  const text = String(transcript || "").trim();
  if (!text) return String(draft || "");
  const original = String(draft || "");
  const space = original && !/\s$/u.test(original) ? " " : "";
  return (original + space + text).slice(0, max);
}
export function createDictationController({ Recognition, onState = () => {}, onFinal = () => {}, timeoutMs = 30000 } = {}) {
  const supported = typeof Recognition === "function";
  let session = null, timer = null, interim = "", status = "";
  const notify = () => onState({ supported, listening: Boolean(session), interim, status });
  function finish(active, message, commit = false) {
    if (session !== active) return;
    session = null;
    clearTimeout(timer); timer = null;
    const text = active.finalText.trim().slice(0, 1200);
    interim = "";
    status = message;
    if (commit && text) onFinal(text);
    notify();
  }
  function cancel(message = "Listening cancelled. Your typed question is still here.") {
    const active = session;
    if (active) {
      finish(active, message);
      try { active.recognition.abort(); } catch {}
    }
  }
  function start(language) {
    if (!supported || session || !DICTATION_LANGUAGES.some(item => item.id === language)) return false;
    let recognition;
    try { recognition = new Recognition(); } catch {
      status = "Speech recognition is unavailable. You can still type."; notify(); return false;
    }
    const active = { recognition, finalText: "" };
    session = active;
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    status = "Starting microphone…"; interim = ""; notify();
    recognition.onstart = () => {
      if (session !== active) return;
      status = "Listening… speak your question."; notify();
    };
    recognition.onresult = event => {
      if (session !== active) return;
      // Reconstruct the results list rather than appending repeated partials.
      let finalText = "", draft = "";
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i], text = String(result?.[0]?.transcript || "").trim();
        if (!text) continue;
        if (result.isFinal) finalText += (finalText ? " " : "") + text;
        else draft += (draft ? " " : "") + text;
      }
      active.finalText = finalText.slice(0, 1200);
      interim = [active.finalText, draft].filter(Boolean).join(" ").slice(0, 1200);
      notify();
    };
    recognition.onerror = event => {
      finish(active, ERROR_MESSAGES[event.error] || "Speech recognition could not finish. Try again or type your question.");
      try { recognition.abort(); } catch {}
    };
    recognition.onend = () => finish(active, active.finalText.trim()
      ? "Speech added to your question. Review or edit it before asking."
      : "No completed speech detected. Try again or type your question.", true);
    try {
      // Never keep the mic active indefinitely, even on a silent device.
      timer = setTimeout(() => { if (session === active) cancel("Listening timed out. Your typed question is still here."); }, timeoutMs);
      recognition.start();
      return true;
    } catch {
      finish(active, "Could not start the microphone. Check permission or type your question.");
      return false;
    }
  }
  function stop() {
    const active = session;
    if (!active) return;
    status = "Finishing listening…"; notify();
    try { active.recognition.stop(); } catch { cancel(); }
  }
  return { supported, start, stop, cancel, isListening: () => Boolean(session) };
}
