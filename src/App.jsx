import { useEffect, useState } from "react";
import Header from "./components/Header.jsx";
import ChavrutaClassroom from "./components/ChavrutaClassroom.jsx";
import DoorwayFinder from "./components/DoorwayFinder.jsx";
import { openChavruta, readLessonContext } from "./data/chavruta-navigation.js";
import { lessonLimits } from "./data/curriculum.js";
import "./styles/home.css";

const tracks = [
  { name: "Aleph", letter: "א", subtitle: "First letters", lessons: lessonLimits.aleph, image: "aleph-doorway.webp", description: "Learn the shapes, sounds, and vowels. Begin reading with small, encouraging steps." },
  { name: "Bet", letter: "ב", subtitle: "Build words", lessons: lessonLimits.bet, image: "bet-building-words.webp", description: "Blend familiar sounds into words, greetings, and short conversations." },
  { name: "Gimel", letter: "ג", subtitle: "Read with meaning", lessons: lessonLimits.gimel, image: "gimel-reading-meaning.webp", description: "Read words and phrases, connect them to meaning, and explain what you notice." },
];
const legacyPages = new Set(["mission", "pilot", "schools", "support"]);

function readLearningPlaces() {
  try {
    const result = window.LuminaLearningPlaces?.snapshot(localStorage, lessonLimits);
    if (result) {
      const withHref = place => place ? { ...place, href: `/${place.track.toLowerCase()}-track.html#lesson-${place.lesson}` } : null;
      return { latest: withHref(result.latest), places: Object.fromEntries(Object.entries(result.places).map(([track, place]) => [track, withHref(place)])) };
    }
  } catch {}
  return { latest: null, places: {} };
}

export default function App() {
  const [learningPlaces, setLearningPlaces] = useState(readLearningPlaces);
  const learningPlace = learningPlaces.latest;
  const [clearNotice, setClearNotice] = useState("");
  const [finderOpen, setFinderOpen] = useState(location.hash === "#find-your-doorway");
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState("");

  useEffect(() => {
    function alignDestination() {
      const hash = location.hash.slice(1);
      if (legacyPages.has(hash)) { location.replace(`/about.html#${hash}`); return; }
      if (hash === "noahide-parcha") { location.replace("/noahide-parcha.html"); return; }
      if (hash === "teacher-dashboard") { location.replace("/#resources"); return; }
      if (hash === "find-your-doorway") setFinderOpen(true);
      if (hash === "chavruta") openChavruta();
    }
    function activateChavruta(event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname !== location.pathname || url.hash !== "#chavruta") return;
      event.preventDefault();
      const accepted = openChavruta({ mode: url.searchParams.get("chavrutaMode"), question: url.searchParams.get("chavrutaQuestion") ?? undefined, calendarRegion: url.searchParams.get("chavrutaRegion"), ...readLessonContext(url.search) });
      if (accepted) history.pushState(null, "", url);
    }
    const refreshPlace = () => setLearningPlaces(readLearningPlaces());
    document.addEventListener("click", activateChavruta);
    window.addEventListener("hashchange", alignDestination);
    window.addEventListener("load", alignDestination, { once: true });
    window.addEventListener("storage", refreshPlace);
    window.addEventListener("pageshow", refreshPlace);
    alignDestination();
    refreshPlace();
    return () => {
      document.removeEventListener("click", activateChavruta);
      window.removeEventListener("hashchange", alignDestination);
      window.removeEventListener("load", alignDestination);
      window.removeEventListener("storage", refreshPlace);
      window.removeEventListener("pageshow", refreshPlace);
    };
  }, []);

  function clearLearningPlaces() {
    if (!window.confirm("Clear the saved lesson places for all three Hebrew tracks on this device? Your reviewed foundation and other study data stay unchanged.")) return;
    let cleared = false;
    try { cleared = window.LuminaLearningPlaces?.clear(localStorage); } catch {}
    setLearningPlaces(readLearningPlaces());
    setClearNotice(cleared ? "Saved lesson places cleared." : "Some saved places could not be cleared in this browser.");
  }

  function exploreName(event) {
    event.preventDefault();
    if (!name.trim()) { setNameError("Enter a first name or nickname to begin."); return; }
    setNameError("");
    openChavruta({ mode: "name-study", question: `Help me explore the name "${name.trim()}". Ask about pronunciation if needed. Suggest a plausible Hebrew-letter spelling and readable transliteration. Identify the letters and sounds, then offer a playful, clearly labeled creative riff. Separate this from the name's actual etymology and established Jewish interpretation; do not invent a traditional meaning or source.` });
  }

  return (
    <div className="site home-page">
      <Header />
      <main id="main-content" tabIndex={-1}>
        {learningPlace && <aside className="home-resume" aria-label="Continue learning">
          <div><span className="eyebrow">Welcome back</span><p><strong>{learningPlace.track} · Lesson {learningPlace.lesson}</strong> — {learningPlace.title}</p><small>Your most recently opened lesson on this device; other tracks keep their own places.</small></div>
          <div className="home-resume-actions"><a className="button primary" href={learningPlace.href}>Continue learning</a><button className="text-button" type="button" onClick={clearLearningPlaces}>Clear saved places</button></div>
        </aside>}
        {clearNotice && <p className="home-clear-notice" role="status">{clearNotice}</p>}

        <section id="home" className="hero home-hero">
          <div className="home-hero-copy">
            <p className="eyebrow">LuminaNexus Foundation · Ivrit HaOr</p>
            <h1>Every letter is <span>a beginning.</span></h1>
            <p className="hero-text">Learn Hebrew with confidence. Discover the language, explore Torah with care, and find a study partner for the journey.</p>
            <nav className="hero-actions" aria-label="Featured study paths">
              <a className="button primary" href="#tracks">Start learning Hebrew</a>
              <a className="button secondary hero-study" href="/noahide-parcha.html#portion">This week’s Torah</a>
              <a className="home-hero-link" href="/#chavruta">Study with Chavruta →</a>
            </nav>
            <p className="home-welcome">{tracks.reduce((sum, track) => sum + track.lessons, 0)} guided lessons · Printable workbooks · Open study tools</p>
          </div>
          <figure className="home-hero-art">
            <img src="/images/ivrit-haor-hero.webp" alt="An open book becoming a luminous tree, with a welcoming doorway among its roots" fetchPriority="high" width="1024" height="1024" />
            <figcaption><span lang="he" dir="rtl">אוֹר</span><span>or · light</span></figcaption>
          </figure>
        </section>

        <section id="study-doorways" className="section home-paths" aria-labelledby="paths-heading">
          <div className="section-heading"><p className="eyebrow">Begin wherever you are</p><h2 id="paths-heading">Choose your doorway.</h2></div>
          <div className="home-path-grid">
            <article className="home-path"><span className="home-path-mark" lang="he" aria-hidden="true">א</span><h3>Learn Hebrew</h3><p>Letters, sounds, words, and meaning. Three gentle tracks meet you where you are.</p><a href="#tracks">Choose a Hebrew track</a></article>
            <article className="home-path"><span className="home-path-mark" lang="he" aria-hidden="true">ס</span><h3>Study Torah</h3><p>Follow the weekly portion, consult Jewish sources, or ask Chavruta a thoughtful question.</p><a href="/study.html">Find a study path</a></article>
            <article className="home-path"><span className="home-path-mark" lang="he" aria-hidden="true">מ</span><h3>Discover Hebrew</h3><p>Explore roots, historical scripts, letter pairs and the patterns hidden in text.</p><a href="/discover.html">Open discovery tools</a></article>
          </div>
        </section>

        <aside className="home-resume" aria-label="Weekly Torah study"><div><span className="eyebrow">Weekly Torah study</span><p><strong>Read this week’s portion</strong></p><small>Hebrew, English, guided reflection and source links.</small></div><a className="button primary" href="/noahide-parcha.html#portion">Open weekly reading</a></aside>

        <section id="ivrit-haor" className="section home-learning">
          <div id="tracks" className="section-heading"><p className="eyebrow">Ivrit HaOr · Hebrew of Light</p><h2>From the first letter<br />to the meaning of a word.</h2><p className="section-intro">Choose by what feels familiar, rather than age or grade. Each track pairs online lessons with a printable workbook. Repeat a lesson whenever it helps.</p></div>
          <div className="track-grid">
            {tracks.map(track => <article className="track-card home-track" key={track.name}>
              <img className="track-image" src={`/images/${track.image}`} alt="" loading="lazy" width="1024" height="1024" />
              <div className="home-track-copy"><p className="eyebrow">{track.lessons} lessons · {track.name} Track</p><h3><span lang="he" aria-hidden="true">{track.letter}</span> {track.subtitle}</h3><p>{track.description}</p>
              {learningPlaces.places[track.name] ? <>
                <a className="button primary" href={learningPlaces.places[track.name].href}>Continue {track.name} · lesson {learningPlaces.places[track.name].lesson}</a>
                <a className="home-download" href={`/${track.name.toLowerCase()}-track.html#lesson-1`} aria-label={`Start ${track.name} from lesson 1`}>Start from lesson 1</a>
              </> : <a className="button primary" href={`/${track.name.toLowerCase()}-track.html#lesson-1`}>Begin {track.name}</a>}
              <a className="home-download" href={`/downloads/${track.name}_Track_Printable.pdf`}>Printable workbook <span className="file-type">PDF</span></a></div>
            </article>)}
          </div>
          <details id="find-your-doorway" className="home-placement" open={finderOpen} onToggle={event => setFinderOpen(event.currentTarget.open)}><summary>Not sure where to start? Find your Hebrew track.</summary><DoorwayFinder /></details>
        </section>

        <section id="hebrew-discovery-laboratory" className="section home-laboratory" aria-labelledby="laboratory-heading">
          <div className="section-heading">
            <p className="eyebrow">Explore at your own pace</p>
            <h2 id="laboratory-heading">Hebrew Discovery Laboratory</h2>
            <p className="section-intro">Look closely at letters, experiment with vowel patterns, and compare the ways Hebrew has been written through time.</p>
          </div>
          <div className="home-lab-grid">
            <article className="home-path"><h3>Letters &amp; vowels</h3><p>Compare letter shapes, try vowel patterns, and match the five final forms.</p><a href="/letter-lab.html">Enter the Letter &amp; Vowel Laboratory</a></article>
            <article className="home-path"><h3>Scripts through time</h3><p>Compare four script traditions, follow a Hebrew word, and explore artifact cases in the Historical Script Museum.</p><a href="/script-museum.html">Explore the script museum</a></article>
            <article className="home-path"><h3>Torah Engine</h3><p>Explore source-labelled corpus statistics, letter frequencies, and research tools.</p><a href="/torah-engine.html">Open the Torah Engine</a></article><article className="home-path"><h3>Hidden Threads of Torah</h3><p>Explore surprising, sourced Hebrew connections and carefully labeled coincidences in an interactive study companion.</p><a href="/hidden-threads.html">Explore Torah gems</a></article><article className="home-path"><h3>Numbers &amp; names</h3><p>Calculate letter values or explore the spelling and sounds of a name with Chavruta.</p><a href="/gematria.html">Try the gematria calculator</a></article>
          </div>
          <a className="home-text-link home-lab-more" href="/discover.html">Browse all discovery tools</a>
        </section>

        <section id="root-gates" className="section home-explorations" aria-labelledby="explorations-heading">
          <div className="section-heading">
            <p className="eyebrow">Two ways to study Hebrew connections</p>
            <h2 id="explorations-heading">Follow a root. Explore a pairing.</h2>
            <p className="section-intro">Start with words and their patterns, or look closely at how Hebrew letters meet in Sefer Yetzirah.</p>
          </div>
          <div className="home-exploration-grid">
            <article className="home-exploration-card exploration-root">
              <div className="exploration-art" aria-hidden="true">
                <span className="exploration-art-label">A word family</span>
                <strong className="exploration-root-display" lang="he" dir="rtl">כ־ת־ב</strong>
                <span className="exploration-word-samples" lang="he" dir="rtl">כָּתַב · כּוֹתֵב · מִכְתָּב</span>
              </div>
              <div className="exploration-copy">
                <p className="eyebrow">ROOT STUDY · 41 FAMILIES</p>
                <h3>Hebrew Root Explorer</h3>
                <p>Explore 145 curated word examples. Compare pointed Hebrew, transliteration, meaning, and verb patterns as consonants appear across a word family.</p>
                <p className="exploration-note">A guided collection, not a complete dictionary or automatic root detector.</p>
                <a className="button primary" href="/root-explorer.html">Open Root Study</a>
              </div>
            </article>
            <article className="home-exploration-card exploration-gates">
              <div className="exploration-art" aria-hidden="true">
                <span className="exploration-art-label">Two letters · one pairing</span>
                <span className="exploration-gate-pair" lang="he" dir="rtl">עֹנֶג <i>•</i> נֶגַע</span>
                <span className="exploration-art-caption">A source example from Sefer Yetzirah 2:4</span>
              </div>
              <div className="exploration-copy">
                <p className="eyebrow">22 LETTERS · 231 PAIRS</p>
                <h3>The 231 Gates</h3>
                <p>Explore each unordered pair through Sefer Yetzirah’s sound groups, Gra Version correspondences, and curated root-family examples where available.</p>
                <p className="exploration-note">A letter pairing is not a separate dictionary meaning.</p>
                <a className="button primary" href="/231-gates.html">Explore the Gates</a>
              </div>
            </article>
          </div>
        </section>

        <section id="game" className="section home-game" aria-labelledby="game-heading">
          <div className="home-game-copy">
            <p className="eyebrow">The game · Three Hebrew adventures</p>
            <h2 id="game-heading">Blaze and the Bridge of Letters</h2>
            <p className="section-intro">Join Elijah and Blaze on a story trail. Find letter clusters, build a word from right to left, and use its meaning to help the story move forward.</p>
            <p>Practice light, peace, and home across three connected adventures. Help and replay are always available.</p>
            <a className="button primary" href="/bridge-campaign.html">Play the game</a>
          </div>
          <img src="/images/bridge-of-letters/restored-bridge.webp" alt="Elijah and Blaze beside a lantern-lit bridge in a woodland adventure" loading="lazy" width="960" height="640" />
        </section>

        <section id="resources" className="section home-teachers">
          <div className="home-teacher-intro"><div className="section-heading"><p className="eyebrow">For teachers & families</p><h2>A little preparation.<br />A welcoming first lesson.</h2><p className="section-intro">Plan a weekly session, find each learner’s starting point, and use the matching workbook. The tools are ready when you are.</p><a className="home-text-link" href="/teacher-resources.html">Browse workbooks and plan a lesson</a></div><img src="/images/teacher-dashboard.webp" alt="A teacher’s workspace with Hebrew letter blocks, lesson materials, and a notebook" loading="lazy" width="1536" height="1024" /></div>
        </section>

        <ChavrutaClassroom />

        <section className="section home-name" aria-labelledby="name-heading"><div><p className="eyebrow">A personal beginning</p><h2 id="name-heading">What might your name<br />look like in Hebrew?</h2><p>Explore possible spellings and sounds with Chavruta, then enjoy a clearly labeled creative reflection on the letters.</p></div><form className="form-stack" onSubmit={exploreName}><label htmlFor="name-explorer">First name or nickname</label><div className="home-name-input"><input id="name-explorer" maxLength={60} value={name} onChange={event => { setName(event.target.value); setNameError(""); }} placeholder="For example, Elijah" aria-describedby="name-note" /><button className="button primary" type="submit">Explore my name</button></div><p id="name-note" className="note">Use a first name or nickname. Spelling depends on pronunciation; creative reflections are separate from a name’s history.</p>{nameError && <p role="alert" className="error">{nameError}</p>}</form></section>
      </main>
      <footer className="site-footer home-footer"><div><a href="/" className="home-footer-brand">LuminaNexus</a><p>Hebrew learning. Thoughtful study. Many beginnings.</p></div><nav aria-label="Footer navigation"><a href="/install-app.html">Install the app</a><a href="/about.html">About the Foundation</a><a href="/study.html">Jewish study</a><a href="/teacher-resources.html">Teacher resources</a><a href="/about.html#support">Support the work</a></nav><p className="home-footer-note">Torah belongs to Israel. We approach Jewish sources with gratitude and respect for Jewish tradition and rabbinic authority.</p><small>© {new Date().getFullYear()} LuminaNexus Foundation</small></footer>
    </div>
  );
}
