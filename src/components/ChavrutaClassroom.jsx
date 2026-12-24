import { useEffect, useMemo, useRef, useState } from "react";
import { readLessonContext } from "../data/chavruta-navigation.js";
import { createStudyRequestSlot, fetchStudyAnswer } from "../data/chavruta-request.js";

const STORAGE_KEY = "chavrutaStudentProfile";
const MODES = new Set([
  "judaism-study",
  "name-study",
  "hebrew-classroom",
  "track-placement",
  "teacher-planning",
  "source-library",
  "noahide-parcha",
]);

const JUDAISM_PROMPTS = [
  { label: "Torah & Talmud", question: "What is the difference between Torah, Mishnah, Talmud, and Midrash?" },
  { label: "Jewish history", question: "What are some major eras in Jewish history, and what changed between them?" },
  { label: "Holidays", question: "Give me a beginner-friendly overview of the Jewish holiday of Shavuot." },
  { label: "Prayer & liturgy", question: "Explain the Amidah and how it fits into Jewish prayer." },
  { label: "Shabbat & practice", question: "How do Jewish communities differ in their Shabbat customs?" },
  { label: "Ethics", question: "How do Jewish views of teshuvah appear in traditional sources?" },
  { label: "Mysticism", question: "What is Kabbalah, and how is it related to other streams of Jewish thought?" },
  { label: "Communities & movements", question: "Compare how different Jewish communities and movements approach a question I name." },
];

const defaultProfile = {
  displayName: "",
  gradeBand: "",
  track: "Aleph",
  currentSkill: "Finding Hebrew starting point",
};

function ChavrutaClassroom() {
  const [profile, setProfile] = useState(defaultProfile);
  const [lessonContext, setLessonContext] = useState(null);
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState("judaism-study");
  const [handoffCalendarRegion, setHandoffCalendarRegion] = useState(null);
  const [answer, setAnswer] = useState("");
  const [conversation, setConversation] = useState([]);
  const requestSlot = useRef(null);
  if (!requestSlot.current) requestSlot.current = createStudyRequestSlot();
  const speech = useRef(null);
  const [voiceState, setVoiceState] = useState({supported:false,speaking:false,status:''});
  useEffect(() => {
    let active=true,unsubscribe;
    const speechModule='/speech.js';
    import(/* @vite-ignore */ speechModule).then(({getSpeech})=>{
      if(!active)return;
      speech.current=getSpeech();unsubscribe=speech.current.subscribe(setVoiceState);
    }).catch(()=>setVoiceState({supported:false,speaking:false,status:'Audio playback is unavailable.'}));
    return ()=>{active=false;unsubscribe?.();speech.current?.stop('');};
  }, []);
  useEffect(()=>{speech.current?.stop('');},[answer]);
  const [profileStatus, setProfileStatus] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const savedProfile = window.localStorage.getItem(STORAGE_KEY);
      if (savedProfile) {
        const parsedProfile = JSON.parse(savedProfile);
        setProfile({
          ...defaultProfile,
          displayName: typeof parsedProfile?.displayName === "string" ? parsedProfile.displayName.slice(0, 60) : "",
          gradeBand: ["K-2", "3-5", "6-8", "9-12", "Adult / Teacher"].includes(parsedProfile?.gradeBand) ? parsedProfile.gradeBand : defaultProfile.gradeBand,
          track: ["Aleph", "Bet", "Gimel"].includes(parsedProfile?.track) ? parsedProfile.track : "Aleph",
          currentSkill: typeof parsedProfile?.currentSkill === "string" ? parsedProfile.currentSkill.slice(0, 200) : defaultProfile.currentSkill,
        });
      }
    } catch {
      setProfile(defaultProfile);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedMode = params.get("chavrutaMode");
    const requestedQuestion = params.get("chavrutaQuestion");

    if (MODES.has(requestedMode)) setMode(requestedMode);
    const requestedRegion = params.get("chavrutaRegion");
    if (requestedMode === "noahide-parcha" && ["0", "1"].includes(requestedRegion)) setHandoffCalendarRegion(requestedRegion);
    if (requestedQuestion) setQuestion(requestedQuestion.slice(0, 1200));
    const context = readLessonContext(window.location.search);
    if (context.track) {
      setProfile(current => ({ ...current, track: context.track, currentSkill: context.currentSkill }));
      setLessonContext(context);
    }

    function openWithContext(event) {
      const detail = event.detail || {};
      if (detail.lessonHref || MODES.has(detail.mode) || typeof detail.question === "string" ||
          ["Aleph", "Bet", "Gimel"].includes(detail.track) || typeof detail.currentSkill === "string") {
        cancelPending();
        setError("");
      }
      if (["Aleph", "Bet", "Gimel"].includes(detail.track)) {
        setProfile(current => ({ ...current, track: detail.track }));
        setProfileStatus(`${detail.track} Track selected for this session. Save your profile to remember it on this device.`);
      }
      if (typeof detail.currentSkill === "string") setProfile(current => ({ ...current, currentSkill: detail.currentSkill.slice(0, 200) }));
      if (detail.lessonHref) {
        setLessonContext(detail);
        setConversation([]);
        setAnswer("");
        setQuestion("");
      }
      if (MODES.has(detail.mode)) {
        setMode(detail.mode);
        setHandoffCalendarRegion(detail.mode === "noahide-parcha" && ["0", "1"].includes(detail.calendarRegion) ? detail.calendarRegion : null);
        setConversation([]);
        setAnswer("");
        setQuestion("");
      }
      if (typeof detail.question === "string") setQuestion(detail.question.slice(0, 1200));
    }

    window.addEventListener("luminanexus:open-chavruta", openWithContext);
    return () => {
      window.removeEventListener("luminanexus:open-chavruta", openWithContext);
      requestSlot.current.cancel();
    };
  }, []);

  const activeProfile = useMemo(
    () => ({
      displayName: profile.displayName.trim() || "Student",
      gradeBand: profile.gradeBand,
      track: profile.track,
      currentSkill: profile.currentSkill.trim() || "Beginning Hebrew",
    }),
    [profile]
  );

  function updateProfile(field, value) {
    setProfile(currentProfile => ({ ...currentProfile, [field]: value }));
  }

  function saveProfile() {
    const cleanedProfile = {
      displayName: profile.displayName.trim(),
      gradeBand: profile.gradeBand,
      track: profile.track,
      currentSkill: profile.currentSkill.trim(),
    };
    setProfile({ ...defaultProfile, ...cleanedProfile });

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanedProfile));
      setProfileStatus("Profile saved on this device.");
    } catch {
      setProfileStatus("Your profile is available for this session, but this browser could not save it on this device.");
    }
    setError("");
  }

  function clearProfile() {
    cancelPending();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      setProfileStatus("Profile cleared from this device.");
    } catch {
      setProfileStatus("Profile reset for this session. This browser could not remove the saved copy.");
    }
    setProfile(defaultProfile);
    setConversation([]);
    setAnswer("");
    setError("");
  }

  function cancelPending() {
    if (requestSlot.current.cancel()) setLoading(false);
  }

  function cancelStudyRequest() {
    cancelPending();
    setError("Study request cancelled. Your question is still here.");
    requestAnimationFrame(() => document.getElementById("chavruta-question")?.focus());
  }

  async function askChavruta(event) {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      setError("Please enter a study question first.");
      return;
    }

    const request = requestSlot.current.begin();
    if (!request) return;
    setLoading(true);
    setError("");
    speech.current?.stop('');

    let calendarRegion = '1';
    try { if (window.localStorage.getItem('luminanexus-reading-region') === '0') calendarRegion = '0'; } catch {}
    if (mode === 'noahide-parcha' && handoffCalendarRegion !== null) calendarRegion = handoffCalendarRegion;
    try {
      const answerText = await fetchStudyAnswer({
        question: trimmedQuestion,
        profile: {
          gradeBand: activeProfile.gradeBand,
          track: activeProfile.track,
          currentSkill: activeProfile.currentSkill,
        },
        mode,
        history: conversation.slice(-8),
        calendar: { diaspora: calendarRegion, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' },
      }, { controller: request });
      if (!requestSlot.current.owns(request)) return;
      setAnswer(answerText);
      setConversation(current => [...current,
        { role: "user", content: trimmedQuestion },
        { role: "assistant", content: answerText },
      ].slice(-8));
      setQuestion(current => current.trim() === trimmedQuestion ? "" : current);
    } catch (err) {
      if (requestSlot.current.owns(request)) setError(err.message || "Chavruta could not answer.");
    } finally {
      if (requestSlot.current.finish(request)) setLoading(false);
    }
  }

  function handleQuestionKeyDown(event) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      askChavruta(event);
    }
  }

  function usePrompt(prompt) {
    cancelPending();
    setQuestion(prompt);
    setConversation([]);
    setAnswer("");
    setError("");
  }

  function startNewStudy() {
    cancelPending();
    setConversation([]);
    setAnswer("");
    setQuestion("");
    setError("");
    speech.current?.stop();
  }

  const isJudaismMode = mode === "judaism-study";

  return (
    <section id="chavruta" className="section chavruta-section">
      <div className="section-heading">
        <p className="eyebrow">Ask Chavruta</p>
        <h2 tabIndex={-1}>A good question is a beginning, too.</h2>
        <p className="section-intro">
          Meet Chavruta / Havari, your study companion for Hebrew and Jewish
          learning. Bring a question, explore a source, or ask for a little help
          with the lesson in front of you.
        </p>
        <p className="note">
          Chavruta is an educational companion, not a rabbi. It distinguishes
          sources, interpretations, and community practices; for personal
          religious decisions, consult a trusted qualified Jewish teacher.
        </p>
      </div>

      {lessonContext && mode === "hebrew-classroom" && <aside className="chavruta-lesson" aria-label="Current lesson">
        <strong>{lessonContext.track} Track · Lesson {lessonContext.lesson}</strong>
        <p>{lessonContext.currentSkill}</p>
        <a href={lessonContext.lessonHref}>Return to this lesson</a>
      </aside>}
      <div className="two-column">


        <article className="feature-card">
          <h3>Ask Chavruta</h3>
          <form className="form-stack" onSubmit={askChavruta} aria-busy={loading}>
            <label htmlFor="chavruta-mode">Study area</label>
            <select id="chavruta-mode" value={mode} disabled={loading} onChange={event => {
              setMode(event.target.value);
              setHandoffCalendarRegion(null);
              setConversation([]);
              setAnswer("");
              setQuestion("");
              setError("");
            }}>
              <option value="hebrew-classroom">Hebrew learning</option>
              <option value="judaism-study">Judaism & Jewish life</option>
              <option value="name-study">Explore a Hebrew name</option>
              <option value="track-placement">Hebrew track placement</option>
              <option value="teacher-planning">Hebrew teacher planning</option>
              <option value="source-library">Jewish Source Library</option>
              <option value="noahide-parcha">Noahide Parcha</option>
            </select>
            <p className="note">Choose a focus for the conversation. Chavruta can still answer safe educational questions beyond that focus.</p>

            {mode === "name-study" && (
              <p className="context-note">
                Chavruta can suggest Hebrew-letter spellings and sounds, then
                offer a playful riff. Creative associations are not the same
                as a name’s historical origin or established Jewish teaching.
              </p>
            )}

            {mode === "track-placement" && (
              <p className="context-note">
                Placement is a gentle conversation, not a test. Chavruta asks
                one small reading question at a time and gives a provisional
                suggestion based on what the learner demonstrates.
                <span className="hero-actions">
                  <button className="button secondary" type="button" disabled={loading} onClick={() => usePrompt("Help me find a comfortable Hebrew starting point. Ask one brief question at a time and wait for my response before continuing. Do not score or rush me.")}>Begin a gentle placement check</button>
                </span>
              </p>
            )}

            {mode === "teacher-planning" && (
              <p className="context-note">
                Get a classroom-ready plan with a clear goal, teacher model,
                guided practice, a student turn, and a quick check. Mention the
                grade band, track, time, and skill you are teaching.
              </p>
            )}

            {isJudaismMode && (
              <div className="context-note">
                <p>Choose a starting topic, or write your own question. Name a tradition or community if you want that perspective.</p><p><a href="/jewish-study.html">Read the guided topic introductions and try a study task</a></p>
                <details>
                  <summary>Browse sample questions by topic</summary>
                  <div className="hero-actions">
                    {JUDAISM_PROMPTS.map(({ label, question: prompt }) => (
              <button key={label} className="button secondary" type="button" disabled={loading} onClick={() => usePrompt(prompt)}>
                        {label}
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            )}

            {mode === "noahide-parcha" && (
              <p className="context-note">
                Parcha mode checks this week’s Torah reading before answering.
                Your Diaspora or Israel choice on the daily study page carries
                here. You can also ask about a different named portion.
              </p>
            )}

            {mode === "source-library" && (
              <p className="context-note">
                Explore Jewish texts and commentaries. When you name a Tanakh book, chapter, and verse in English, Chavruta requests that exact range from Sefaria, using Jewish versification. This verifies the biblical text only, not commentary; suggested commentary citations still need to be checked.
                <span className="hero-actions">
                  <button className="button secondary" type="button" disabled={loading} onClick={() => usePrompt("Study Genesis 1:1–5. Summarize only this range, quote one Hebrew phrase exactly, and separate the text from interpretation.")}>Try a source-based Torah study</button>
                </span>
              </p>
            )}

            <label htmlFor="chavruta-question">{conversation.length ? "Follow-up question" : "Question"}</label>
            <textarea
              id="chavruta-question"
              data-hebrew-keyboard
              maxLength={1200}
              value={question}
              disabled={loading}
              onChange={event => setQuestion(event.target.value)}
              onKeyDown={handleQuestionKeyDown}
              placeholder={isJudaismMode
                ? conversation.length ? "Continue this study, or name a new question..." : "Ask about any area of Judaism or Jewish life..."
                : mode === "name-study"
                  ? conversation.length ? "Ask a follow-up about the name or its spelling..." : "Enter a first name or nickname and tell Chavruta how you pronounce it..."
                  : mode === "noahide-parcha"
                    ? conversation.length ? "Ask a follow-up about this passage..." : "Help me study this week’s parsha from a Noahide perspective..."
                    : conversation.length ? "Ask a follow-up about this lesson or word..." : "Ask a Hebrew learning question..."}
              rows={6}
              aria-describedby="chavruta-keyboard-help"
            />

            <p className="note" id="chavruta-keyboard-help">The Hebrew keyboard opens when you focus this box. Use it to enter Hebrew letters and vowel marks, or keep using your device keyboard and paste.</p>
            <p className="note">Press Enter to ask. Press Shift + Enter for a new line.</p>
            <p className="note">Your question, up to four recent exchanges, and learning preferences are sent to our answer service and OpenAI. Your optional profile nickname stays on this device. Chat history is not saved by this page. Please leave out private personal information; children should study with a teacher or parent.</p>
            <button className="button primary" type="submit" disabled={loading}>
              {loading ? "Asking..." : conversation.length ? "Continue with Chavruta" : "Ask Chavruta"}
            </button>
            {loading && <button type="button" className="button secondary" onClick={cancelStudyRequest}>Cancel request</button>}
          </form>

          <p role="status">{loading ? "Chavruta is preparing your answer…" : ""}</p>
          {error && <p className="error" role="alert">{error}</p>}
          {conversation.length > 0 && (
            <div className="answer-box chavruta-conversation" role="log" aria-label="Chavruta study conversation" aria-live="polite" aria-relevant="additions">
              <h4>Your study conversation</h4>
              <ol className="chavruta-turns">
                {conversation.map((turn, index) => (
                  <li key={`${index}-${turn.role}`} className={`chavruta-turn chavruta-turn--${turn.role}`}>
                    <strong>{turn.role === "user" ? "You asked" : "Chavruta"}</strong>
                    <p>{turn.content}</p>
                  </li>
                ))}
              </ol>
              <div className="button-row" data-speech-ignore="">
                <button type="button" className="button secondary" disabled={!answer || !voiceState.supported} onClick={()=>speech.current?.speak([{text:answer.replace(/[*#_`]/g,'')}])}>Hear latest response</button>
                <button type="button" className="button secondary" disabled={!voiceState.speaking} onClick={()=>speech.current?.stop()}>Stop voice</button>
                <button type="button" className="button secondary" disabled={loading} onClick={startNewStudy}>Start a new study</button>
              </div>
              <p className="note" data-speech-ignore="">AI-generated voice. Hebrew pronunciation is a practice aid; follow your teacher.</p>
              <p role="status" data-speech-ignore="">{voiceState.status}</p>
            </div>
          )}
        </article>
        <details className="feature-card chavruta-profile">
          <summary>Learning preferences (optional)</summary>
          <p className="note">You can ask a question without filling in a profile.</p>
          <div className="form-stack">
            <label htmlFor="student-name">Name or nickname</label>
            <input
              id="student-name"
              maxLength={60}
              type="text"
              value={profile.displayName}
              onChange={event => updateProfile("displayName", event.target.value)}
              placeholder="First name or nickname"
            />

            <label htmlFor="grade-band">Grade band</label>
            <select
              id="grade-band"
              value={profile.gradeBand}
              onChange={event => updateProfile("gradeBand", event.target.value)}
            >
              <option value="">Not specified</option>
              <option value="K-2">K-2</option>
              <option value="3-5">3-5</option>
              <option value="6-8">6-8</option>
              <option value="9-12">9-12</option>
              <option value="Adult / Teacher">Adult / Teacher</option>
            </select>

            <label htmlFor="track">Starting Hebrew track</label>
            <select id="track" value={profile.track} onChange={event => updateProfile("track", event.target.value)}>
              <option value="Aleph">Aleph</option>
              <option value="Bet">Bet</option>
              <option value="Gimel">Gimel</option>
            </select>

            <label htmlFor="current-skill">Current Hebrew skill</label>
            <input
              id="current-skill"
              maxLength={200}
              type="text"
              value={profile.currentSkill}
              onChange={event => updateProfile("currentSkill", event.target.value)}
              placeholder="Example: Learning Aleph and Ayin"
            />

            <div className="hero-actions">
              <button className="button primary" type="button" onClick={saveProfile}>Save My Profile</button>
              <button className="button secondary" type="button" onClick={clearProfile}>Clear Profile</button>
            </div>

            <p role="status">{profileStatus}</p>
            <p className="note">
              Use a first name or nickname only. Your profile is saved on this
              device when you save it. When you ask a question, your question,
              grade band, Hebrew track, and current Hebrew skill are sent to our answer service and OpenAI. The profile nickname is not sent. Please avoid private personal information.
            </p>
            <a className="button secondary" href="/placement-quick-check.html">Hebrew Placement Quick-Check</a>

            <div className="pilot-box">
              <p><strong>Current profile:</strong> {activeProfile.displayName}</p>
              <p><strong>Hebrew track:</strong> {activeProfile.track}</p>
              <p><strong>Current skill:</strong> {activeProfile.currentSkill}</p>
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}

export default ChavrutaClassroom;
