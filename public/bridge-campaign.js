const ADVENTURES = Object.freeze({
  or: {
    id: "or", lesson: 31, title: "The Lantern Bridge", place: "Lantern Bridge",
    word: "אוֹר", gloss: "light", clusters: ["א", "וֹ", "ר"],
    prompt: "Find Aleph", targets: ["Aleph", "Vav with Cholam", "Resh"],
    intro: "A storm scattered the letter stones beside the bridge. Elijah and Blaze need the word you practiced to relight the lantern.",
    scene: "bridge", sceneLabel: "A twilight garden, a lantern, and a small bridge.",
    context: "What does the word mean?", choices: ["Light", "Peace", "House"], answer: 0,
    reveal: "אוֹר means light. The lantern shines, and the bridge is safe to cross.", badge: "Lantern Keeper",
    returnLink: "/aleph-track.html#lesson-31"
  },
  shalom: {
    id: "shalom", lesson: 32, title: "The Neighbors at the Gate", place: "Neighbor Gate",
    word: "שָׁלוֹם", gloss: "hello or peace", clusters: ["שָׁ", "ל", "וֹ", "ם"],
    prompt: "Find Shin with its right-side dot", targets: ["Shin with Patach", "Lamed", "Vav with Cholam", "Final Mem"],
    intro: "The garden gate is closed for the evening. Neighbors are waiting on the other side. Read the word first, then choose a greeting Elijah can use.",
    scene: "gate", sceneLabel: "A garden gate beneath a warm evening sky.",
    context: "A neighbor arrives. What can Elijah say?", choices: ["Welcome them with שָׁלוֹם", "Tell them בַּיִת", "Name the color of the gate"], answer: 0,
    reveal: "שָׁלוֹם can mean hello or peace. Elijah welcomes the neighbors, and the gate opens.", badge: "Neighbor Greeter",
    returnLink: "/aleph-track.html#lesson-32"
  },
  bayit: {
    id: "bayit", lesson: 33, title: "The Shelter Clearing", place: "Shelter Clearing",
    word: "בַּיִת", gloss: "house", clusters: ["בַּ", "יִ", "ת"],
    prompt: "Find Bet with its inside dot", targets: ["Bet with Patach", "Yod with Chirik", "Tav"],
    intro: "The trail reaches a quiet clearing. Elijah and Blaze want to mark a safe place for a little shelter. Decode the word without using the scene as a clue.",
    scene: "clearing", sceneLabel: "A sunny clearing with a simple shelter outline and leafy trees.",
    context: "What does בַּיִת mean?", choices: ["Day", "Book", "House"], answer: 2,
    reveal: "בַּיִת means house. You read the word first, then connected it to the shelter.", badge: "Shelter Builder",
    returnLink: "/aleph-track.html#lesson-33"
  }
});

const STONE_POOL = Object.freeze([
  { glyph: "א", name: "Aleph" }, { glyph: "ע", name: "Ayin" },
  { glyph: "וֹ", name: "Vav with Cholam" }, { glyph: "וּ", name: "Vav with Shuruk" },
  { glyph: "ר", name: "Resh" }, { glyph: "ד", name: "Dalet" },
  { glyph: "שָׁ", name: "Shin with Patach" }, { glyph: "שָׂ", name: "Sin with Patach" },
  { glyph: "ל", name: "Lamed" }, { glyph: "י", name: "Yod" },
  { glyph: "ם", name: "Final Mem" }, { glyph: "מ", name: "Mem" },
  { glyph: "בַּ", name: "Bet with Patach" }, { glyph: "בָּ", name: "Bet with Qamatz" },
  { glyph: "יִ", name: "Yod with Chirik" }, { glyph: "ת", name: "Tav" },
  { glyph: "ח", name: "Chet" }, { glyph: "יָ", name: "Yod with Qamatz" }
]);
const KEY = "luminanexus.bridge-campaign.v1";
const root = document.getElementById("game-root");
const announcement = document.getElementById("game-announcement");
const params = new URLSearchParams(location.search);
const selectedId = params.get("adventure");
const adventure = ADVENTURES[selectedId] || null;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const he = (value, className = "") => '<bdi lang="he" dir="rtl"' + (className ? ' class="' + className + '"' : "") + ">" + value + "</bdi>";
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function loadCampaign() {
  let data = { version: 1, done: {}, runs: {} };
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "null");
    if (parsed && parsed.version === 1 && parsed.done && typeof parsed.done === "object") data = parsed;
  } catch (_) { /* use a fresh local save */ }
  try {
    const lantern = JSON.parse(localStorage.getItem("luminanexus.bridge-of-letters.v1") || "null");
    if (lantern && lantern.stage === "complete") data.done.or = true;
    else if (lantern && lantern.stage && lantern.stage !== "intro" && !data.done.or) data.runs.or = { stage: lantern.stage };
  } catch (_) { /* the story map remains available without a legacy save */ }
  return data;
}
let campaign = loadCampaign();
let storageAvailable = true;
function saveCampaign() {
  try { localStorage.setItem(KEY, JSON.stringify(campaign)); }
  catch (_) { storageAvailable = false; }
}
function freshState() { return { stage: "intro", found: [], placed: [], hint: 0, message: "" }; }
function validState(value) {
  return value && ["intro", "find", "build", "read", "complete"].includes(value.stage) &&
    Array.isArray(value.found) && Array.isArray(value.placed) && Number.isInteger(value.hint) &&
    value.hint >= 0 && value.hint <= 3 && typeof value.message === "string" &&
    value.found.every(id => adventure.clusters.includes(id)) && value.placed.every(id => value.found.includes(id)) &&
    new Set(value.found).size === value.found.length && new Set(value.placed).size === value.placed.length;
}
let state = freshState();
if (adventure) {
  try {
    const saved = campaign.runs[adventure.id];
    if (validState(saved)) state = { ...saved, found: [...saved.found], placed: [...saved.placed] };
  } catch (_) { state = freshState(); }
}

function targetIndex() { return state.found.length; }
function clusterHint(glyph) {
  const clues = {
    "א": "Look for Aleph’s diagonal stroke and two arms.", "וֹ": "The Cholam dot sits above Vav and stays attached to it.",
    "ר": "Look for Resh’s rounded upper corner.", "שָׁ": "Shin has its dot on the right side; the Patach is beneath it.",
    "ל": "Lamed is the tall letter with a stroke above the usual letter height.", "ם": "Final Mem is the closed form used at the end of this word.",
    "בַּ": "Bet has a dot inside; Patach sits beneath the letter.", "יִ": "Yod is small, with Chirik beneath it.", "ת": "Look for Tav’s distinctive crossbar and corners."
  };
  return clues[glyph] || "Look closely at the full letter cluster, including any marks.";
}
function targetName() { return adventure.targets[targetIndex()] || ""; }
function isCorrect(id) { return id === adventure.clusters[targetIndex()]; }
function transition(action) {
  const next = { ...state, found: [...state.found], placed: [...state.placed] };
  if (action.type === "start" && state.stage === "intro") {
    next.stage = "find"; next.message = "Find " + targetName() + ".";
  } else if (action.type === "choose" && state.stage === "find") {
    if (!isCorrect(action.id)) next.message = "Good try. Check the letter shape and its marks. Help can offer a clue.";
    else {
      next.highlight = "";
      next.found.push(action.id); next.hint = 0;
      if (next.found.length === adventure.clusters.length) {
        next.stage = "build"; next.message = "You found every cluster. Build the word starting at the right edge.";
      } else next.message = "Found it. Now find " + adventure.targets[next.found.length] + ".";
    }
  } else if (action.type === "place" && state.stage === "build") {
    if (next.found.includes(action.id) && !next.placed.includes(action.id)) next.placed.push(action.id);
    next.message = next.placed.length === adventure.clusters.length ? "The word is ready. Check it from the right edge." : "Choose the next cluster in reading order.";
  } else if (action.type === "undo" && state.stage === "build" && next.placed.length) {
    next.placed.pop(); next.message = "Last cluster removed.";
  } else if (action.type === "reset" && state.stage === "build") {
    next.placed = []; next.message = "The word is clear. Start again at the right edge.";
  } else if (action.type === "check" && state.stage === "build") {
    if (same(next.placed, adventure.clusters)) { next.stage = "read"; next.message = "Read the word from the right edge. Choose an answer when you are ready."; }
    else next.message = "The clusters are out of order. Hebrew begins on the right. Try again or use Undo.";
  } else if (action.type === "chooseMeaning" && state.stage === "read") {
    if (action.index === adventure.answer) {
      next.stage = "complete"; next.message = adventure.reveal;
      campaign.done[adventure.id] = true;
    } else next.message = "Not quite. Read the Hebrew again before choosing. A clue is available.";
  } else if (action.type === "show" && state.stage === "find") {
    next.highlight = adventure.clusters[targetIndex()];
    next.message = "The named cluster is highlighted. Choose it when you are ready.";
  } else if (action.type === "help") {
    next.hint = Math.min(3, state.hint + 1);
    if (state.stage === "find") {
      const glyph = adventure.clusters[targetIndex()];
      next.message = next.hint === 1 ? clusterHint(glyph) : next.hint === 2 ? "Compare the choices side by side. A dot or vowel mark can change what you are looking at." : "Show me will highlight the named cluster. Selecting it is still your choice.";
    } else if (state.stage === "build") next.message = next.hint === 1 ? "Start at the right edge. Place " + adventure.targets[next.placed.length] + " next." : "The slots follow Hebrew reading order. The first open slot is the rightmost one.";
    else if (state.stage === "read") next.message = "Read the full word before choosing. The English meaning appears after your answer.";
  } else if (action.type === "replay") {
    state = freshState(); next.stage = "find"; next.message = "Find " + adventure.targets[0] + ".";
    next.found = []; next.placed = []; next.hint = 0;
  }
  state = next;
  campaign.runs[adventure.id] = state;
  saveCampaign();
}

function mapMarkup() {
  const cards = Object.values(ADVENTURES).map(item => {
    const finished = Boolean(campaign.done[item.id]);
    const running = campaign.runs[item.id] && campaign.runs[item.id].stage !== "intro" && !finished;
    const status = finished ? "Adventure complete" : running ? "In progress" : "Ready to play";
    const href = item.id === "or" ? "/bridge-of-letters.html" : "/bridge-campaign.html?adventure=" + item.id;
    const image = '<div class="trail-art trail-art-' + item.scene + '" aria-hidden="true"><span></span><span></span><span></span></div>';
    return '<article class="trail-card">' + image + '<div class="trail-card-body"><p class="eyebrow">Aleph lesson ' + item.lesson + '</p><h2>' + item.title + '</h2><p>Read ' + he(item.word) + ' and connect it to ' + escapeText(item.gloss) + '.</p><p class="trail-status">' + status + '</p><a class="trail-play" href="' + href + '">' + (running ? "Continue" : finished ? "Replay" : "Play adventure") + '</a></div></article>';
  }).join("");
  return '<section class="trail-map" aria-labelledby="trail-title"><p class="eyebrow">Ivrit HaOr · Aleph lessons 31–33</p><h1 id="trail-title">Blaze and the Bridge of Letters</h1><p class="trail-lead">Three short adventures. Read each Hebrew word first, build it from right to left, then use it in the story. Help and replay are always available.</p><div class="trail-cards">' + cards + '</div><p class="trail-footnote">These are practice adventures. Your progress stays in this browser; it is not a mastery score.</p></section>';
}
function panel(title, body) { return '<section class="game-panel" aria-labelledby="stage-title"><p class="eyebrow">' + adventure.place + ' · Lesson ' + adventure.lesson + '</p><h2 id="stage-title" tabindex="-1">' + title + '</h2>' + body + '</section>'; }
function sceneMarkup() {
  if (adventure.scene === "bridge") return '<div class="campaign-scene campaign-bridge"><img src="/images/bridge-of-letters/' + (state.stage === "complete" ? "restored-bridge.webp" : "broken-bridge.webp") + '" alt="' + adventure.sceneLabel + '" width="960" height="640"></div>';
  return '<div class="campaign-scene campaign-' + adventure.scene + '" role="img" aria-label="' + adventure.sceneLabel + '"><span class="scene-sun"></span><span class="scene-tree scene-tree-a"></span><span class="scene-tree scene-tree-b"></span><span class="scene-feature"></span><span class="scene-path"></span></div>';
}
function renderAdventure() {
  let content = "";
  if (state.stage === "intro") {
    content = panel("Ready for the next clue?", '<p class="dialogue"><strong>Elijah:</strong> ' + adventure.intro + '</p><p class="hebrew-card">' + he(adventure.word, "game-word") + '<span lang="en">Aleph lesson ' + adventure.lesson + ' · read right to left</span></p><div class="game-actions"><button data-action="start">Begin adventure</button><a class="secondary-button" href="/bridge-campaign.html">Return to the story map</a></div><p class="small-note">You can use Help at any time. Take your time with every letter and mark.</p>');
  } else if (state.stage === "find") {
    const target = adventure.clusters[targetIndex()];
    const candidateGlyphs = [...new Set([...adventure.clusters, ...STONE_POOL.map(item => item.glyph)])];
    const pool = candidateGlyphs.map(glyph => ({ glyph, name: STONE_POOL.find(item => item.glyph === glyph)?.name || glyph })).slice(0, 12);
    const tiles = pool.map(item => {
      const found = state.found.includes(item.glyph);
      return '<button class="stone-button' + (found ? ' is-found' : '') + (state.highlight === item.glyph ? ' is-highlighted' : '') + '" data-action="choose" data-id="' + escapeText(item.glyph) + '" ' + (found ? 'disabled' : '') + ' aria-label="' + escapeText(item.name) + '">' + he(item.glyph, "stone-glyph") + '<span>' + escapeText(item.name) + '</span></button>';
    }).join("");
    content = panel("Find " + escapeText(targetName()), '<p>Choose the named letter cluster. Keep any vowel mark or dot attached to its letter.</p><p class="target-prompt">' + escapeText(targetName()) + '</p><div class="progress-dots" aria-label="Clusters found: ' + state.found.length + ' of ' + adventure.clusters.length + '">' + adventure.clusters.map((id, index) => '<span class="' + (index < state.found.length ? 'is-complete' : '') + '">' + (index < state.found.length ? '✓' : '•') + '</span>').join("") + '</div><div class="stone-grid" aria-label="Letter cluster choices">' + tiles + '</div><div class="game-actions"><button class="quiet-button" data-action="help">Help me</button><button class="quiet-button" data-action="show">Show me</button><a class="secondary-button" href="' + adventure.returnLink + '">Review lesson ' + adventure.lesson + '</a></div><p class="live-message">' + escapeText(state.message) + '</p>');
  } else if (state.stage === "build") {
    const slots = adventure.clusters.map((id, i) => '<div class="word-slot"><span class="slot-number" aria-hidden="true">' + (i + 1) + '</span><span class="slot-glyph">' + (state.placed[i] ? he(state.placed[i], "slot-hebrew") : '<span aria-hidden="true">·</span>') + '</span></div>').join("");
    const tray = state.found.filter(id => !state.placed.includes(id)).map(id => '<button class="tray-button" data-action="place" data-id="' + escapeText(id) + '" aria-label="Place ' + escapeText(STONE_POOL.find(item => item.glyph === id)?.name || id) + '">' + he(id, "tray-glyph") + '<span>' + escapeText(STONE_POOL.find(item => item.glyph === id)?.name || id) + '</span></button>').join("");
    content = panel("Build the word", '<p>Place every cluster in reading order. The first cluster belongs on the right.</p><div class="word-builder" dir="rtl" lang="he" aria-label="Word slots, first slot on the right">' + slots + '</div><div class="letter-tray" aria-label="Found clusters">' + tray + '</div><div class="game-actions"><button data-action="check">Check the word</button><button class="secondary-button" data-action="undo">Undo</button><button class="secondary-button" data-action="reset">Start word again</button><button class="quiet-button" data-action="help">Help me</button></div><p class="live-message">' + escapeText(state.message) + '</p>');
  } else if (state.stage === "read") {
    content = panel("Read, then choose", '<p class="dialogue"><strong>Blaze:</strong> ' + escapeText(adventure.context) + '</p><div class="meaning-card">' + he(adventure.word, "game-word") + '</div><div class="meaning-options" role="group" aria-label="Choose the answer">' + adventure.choices.map((choice, i) => '<button data-action="chooseMeaning" data-index="' + i + '">' + escapeText(choice) + '</button>').join("") + '</div><div class="game-actions"><button class="quiet-button" data-action="help">Help me</button><button class="quiet-button" data-action="show">Show me</button><a class="secondary-button" href="' + adventure.returnLink + '">Review lesson ' + adventure.lesson + '</a></div><p class="live-message">' + escapeText(state.message) + '</p>');
  } else {
    content = panel("Adventure complete", '<p class="dialogue"><strong>Elijah:</strong> ' + escapeText(adventure.reveal) + '</p><div class="hebrew-card">' + he(adventure.word, "game-word") + '<span lang="en">' + escapeText(adventure.gloss) + '</span></div><div class="reward-card"><span class="reward-icon" aria-hidden="true">✦</span><div><strong>' + adventure.badge + '</strong><span>Story stop complete · Lesson ' + adventure.lesson + '</span></div></div><div class="game-actions"><a href="/bridge-campaign.html">Back to story map</a><button class="secondary-button" data-action="replay">Play again</button><a class="secondary-button" href="' + adventure.returnLink + '">Return to lesson ' + adventure.lesson + '</a></div>');
  }
  const progress = state.stage === "intro" ? 0 : state.stage === "find" ? 1 : state.stage === "build" ? 2 : state.stage === "read" ? 3 : 4;
  root.innerHTML = '<p class="game-return"><a href="/bridge-campaign.html">← Story map</a></p><div class="game-progress"><span>Adventure progress</span><strong>' + progress + ' / 4</strong></div>' + sceneMarkup() + content + (storageAvailable ? '' : '<p class="storage-notice" role="status">This browser cannot save progress. You can still finish while this page stays open.</p>');
  if (announcement) announcement.textContent = state.message;
}
function render() { root.innerHTML = adventure ? '' : mapMarkup(); if (adventure) renderAdventure(); }
root.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const oldStage = state.stage;
  if (action === "chooseMeaning") transition({ type: action, index: Number(button.dataset.index) });
  else if (action === "choose" || action === "place") transition({ type: action, id: button.dataset.id });
  else transition({ type: action });
  render();
  const changed = oldStage !== state.stage;
  const focus = changed ? root.querySelector("#stage-title") : root.querySelector('[data-action="' + action + '"]');
  focus?.focus({ preventScroll: true });
});
render();
