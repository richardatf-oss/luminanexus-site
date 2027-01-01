import { describeScoredPattern, childPatternName } from './hebrew-challenge-model.js';
import { ADVENTURES, STONE_POOL } from "./bridge-campaign-content.js";
import { freshState, transitionState, validState } from "./bridge-campaign-state.js";
const KEY = "luminanexus.bridge-campaign.v1";
const root = document.getElementById("game-root");
const announcement = document.getElementById("game-announcement");
const params = new URLSearchParams(location.search);
const selectedId = params.get("adventure");
const adventure = Object.prototype.hasOwnProperty.call(ADVENTURES, selectedId) ? ADVENTURES[selectedId] : null;
function focusGameElement(target, revealPrompt = false) {
  if (!target) return;
  target.focus({ preventScroll: true });
  if (!revealPrompt) return;
  const rect = target.getBoundingClientRect();
  const nav = document.querySelector(".ln-navigation");
  const top = Math.max(12, (nav?.getBoundingClientRect().bottom || 0) + 12);
  const compact = window.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  if (compact || rect.top < top || rect.bottom > window.innerHeight) {
    window.scrollBy({ top: rect.top - top, behavior: "instant" });
  }
}

function shuffled(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function choicesWithCorrectAnswer(items, correctIndex, previousPosition = null) {
  let ordered = shuffled(items);
  let correctPosition = ordered.findIndex(item => item.index === correctIndex);
  if (ordered.length > 1 && correctPosition === previousPosition) {
    const swapPosition = (correctPosition + 1) % ordered.length;
    [ordered[correctPosition], ordered[swapPosition]] = [ordered[swapPosition], ordered[correctPosition]];
    correctPosition = swapPosition;
  }
  return { ordered, correctPosition };
}
let findOrderKey = null, findOrder = [], currentFindCorrectPosition = null, previousFindCorrectPosition = null;
let buildOrderKey = null, buildOrder = [];
let meaningOrderKey = null, meaningOrder = [];
let storyOrderKey = null, storyOrder = [];
const he = (value, className = "") => '<bdi lang="he" dir="rtl"' + (className ? ' class="' + className + '"' : "") + ">" + value + "</bdi>";
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function loadCampaign() {
  let data = { version: 1, done: {}, runs: {} };
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || "null");
    if (parsed && parsed.version === 1) {
      // Preserve recognized earned badges, but repair incomplete or malformed saves.
      for (const item of Object.values(ADVENTURES)) {
        if (parsed.done?.[item.id] === true) data.done[item.id] = true;
        const run = parsed.runs?.[item.id];
        if (validState(run, item)) data.runs[item.id] = run;
      }
    }
  } catch (_) { /* use a fresh local save */ }
  try {
    const lantern = JSON.parse(localStorage.getItem("luminanexus.bridge-of-letters.v1") || "null");
    if (lantern?.version === 1 && lantern.earnedBadge === true) data.done.or = true;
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
let state = freshState();
if (adventure) {
  try {
    const saved = campaign.runs[adventure.id];
    if (validState(saved, adventure)) state = { ...saved, found: [...saved.found], placed: [...saved.placed] };
  } catch (_) { state = freshState(); }
}

function targetIndex() { return state.found.length; }
function clusterHint(glyph) {
  const clues = {
    "א": "Look for Aleph’s diagonal stroke and two arms.", "וֹ": "Compare the whole cluster.",
    "ר": "Look for Resh’s rounded upper corner.", "שָׁ": "Compare the full letter and both marks.",
    "ל": "Lamed is the tall letter with a stroke above the usual letter height.", "ם": "Final Mem is the closed form used at the end of this word.",
    "בַּ": "Compare the full letter and both marks.", "יִ": "Compare the full letter and the mark.", "ת": "Look for Tav’s distinctive crossbar and corners."
  };
  return clues[glyph] || "Look closely at the full letter cluster, including any marks.";
}
function targetName() { return childPatternName(adventure.targets[targetIndex()] || ""); }
function isCorrect(id) { return id === adventure.clusters[targetIndex()]; }
function transition(action) {
  state = transitionState(state, action, adventure, clusterHint);
  if (state.stage === "complete") campaign.done[adventure.id] = true;
  campaign.runs[adventure.id] = state;
  saveCampaign();
}

function mapMarkup() {
  const cards = Object.values(ADVENTURES).map(item => {
    const finished = Boolean(campaign.done[item.id]);
    const running = campaign.runs[item.id] && campaign.runs[item.id].stage !== "intro" && !finished;
    const status = finished ? "Adventure complete" : running ? "In progress" : "Ready to play";
    const href = item.id === "or" ? "/bridge-of-letters.html" : "/bridge-campaign.html?adventure=" + item.id;
    const imageSrc = finished ? item.sceneImages.after : item.sceneImages.before;
    const focus = item.targets.map(childPatternName).join(" · ");
    return '<article class="trail-card"><img class="trail-art" src="' + imageSrc + '" alt="" width="960" height="640" loading="lazy"><div class="trail-card-body"><p class="eyebrow">Aleph lesson ' + item.lesson + '</p><h2>' + item.title + '</h2><p class="trail-word">' + he(item.word) + ' <span>·</span> ' + escapeText(item.gloss) + '</p><p>Practice ' + escapeText(focus) + ', then use the word in the story.</p><p class="trail-status">' + status + '</p><a class="trail-play" href="' + href + '">' + (running ? "Continue" : finished ? "Replay" : "Play adventure") + '</a></div></article>';
  }).join("");
  const completed = Object.values(ADVENTURES).filter(item => campaign.done[item.id]).length;
  const percent = Math.round((completed / Object.keys(ADVENTURES).length) * 100);
  return '<section class="trail-map" aria-labelledby="trail-title"><p class="eyebrow">Ivrit HaOr · Aleph lessons 31–33</p><h1 id="trail-title">Blaze and the Bridge of Letters</h1><p class="trail-lead">Three story adventures. Find the letter clusters, build each word from right to left, read its meaning, and use it to help Elijah and Blaze.</p><div class="trail-progress"><div><strong>' + completed + ' of 3 adventures complete</strong><span>Progress stays in this browser and is only for practice.</span></div><div class="trail-meter" role="progressbar" aria-label="Story trail progress" aria-valuemin="0" aria-valuemax="3" aria-valuenow="' + completed + '" aria-valuetext="' + completed + ' of 3 adventures complete"><span style="width:' + percent + '%"></span></div></div><div class="trail-cards">' + cards + '</div><p class="trail-footnote">Each word and its vowel marks are practiced in its Aleph lesson first. Help and replay are always available.</p></section>';
}
function panel(title, body) { return '<section class="game-panel" aria-labelledby="stage-title"><p class="eyebrow">' + adventure.place + ' · Lesson ' + adventure.lesson + '</p><h2 id="stage-title" tabindex="-1">' + title + '</h2>' + body + '</section>'; }
function sceneMarkup() {
  const after = state.stage === "complete";
  const src = adventure.sceneImages[after ? "after" : "before"];
  const alt = after ? (adventure.sceneAfterLabel || adventure.sceneLabel) : adventure.sceneLabel;
  return '<figure class="campaign-scene"><img src="' + src + '" alt="' + escapeText(alt) + '" width="960" height="640"></figure>';
}
function renderAdventure() {
  let content = "";
  if (state.stage === "intro") {
    content = panel("Ready for the next clue?", '<p class="dialogue"><strong>Elijah:</strong> ' + adventure.intro + '</p><p class="hebrew-card">' + he(adventure.word, "game-word") + '<span lang="en">Aleph lesson ' + adventure.lesson + ' · read right to left</span></p><div class="game-actions"><button data-action="start">Begin adventure</button><a class="secondary-button" href="/bridge-campaign.html">Return to the story map</a></div><p class="small-note">You can use Help at any time. Take your time with every letter and mark.</p>');
  } else if (state.stage === "find") {
    const target = adventure.clusters[targetIndex()];
    const candidateGlyphs = [...new Set([...adventure.clusters, ...STONE_POOL.map(item => item.glyph)])];
    const pool = candidateGlyphs.map(glyph => ({ glyph, name: STONE_POOL.find(item => item.glyph === glyph)?.name || glyph })).slice(0, 12);
    const roundKey = adventure.id + ":" + targetIndex();
    if (findOrderKey !== roundKey) {
      previousFindCorrectPosition = currentFindCorrectPosition;
      const options = pool.map((item, index) => ({ item, index }));
      const correctIndex = pool.findIndex(item => item.glyph === target);
      const shuffledOptions = choicesWithCorrectAnswer(options, correctIndex, previousFindCorrectPosition);
      findOrder = shuffledOptions.ordered.map(option => option.item);
      currentFindCorrectPosition = shuffledOptions.correctPosition;
      findOrderKey = roundKey;
    }
    const tiles = findOrder.map((item, position) => {
      const found = state.found.includes(item.glyph);
      return '<button class="stone-button' + (found ? ' is-found' : '') + (state.highlight === item.glyph ? ' is-highlighted' : '') + '" data-action="choose" data-id="' + escapeText(item.glyph) + '" ' + (found ? 'disabled' : '') + ' aria-label="' + escapeText("Choice " + (position + 1) + ": " + describeScoredPattern(item.glyph)) + '">' + he(item.glyph, "stone-glyph") + (found ? '<span>Collected</span>' : '') + '</button>';
    }).join("");
    content = panel("Find " + escapeText(targetName()), '<p>Choose the named letter cluster. Keep any vowel mark or dot attached to its letter.</p><p class="target-prompt">' + escapeText(targetName()) + '</p><div class="progress-dots" aria-label="Clusters found: ' + state.found.length + ' of ' + adventure.clusters.length + '">' + adventure.clusters.map((id, index) => '<span class="' + (index < state.found.length ? 'is-complete' : '') + '">' + (index < state.found.length ? '✓' : '•') + '</span>').join("") + '</div><div class="stone-grid" aria-label="Letter cluster choices">' + tiles + '</div><div class="game-actions"><button class="quiet-button" data-action="help">Help me</button><button class="quiet-button" data-action="show">Show me</button><a class="secondary-button" href="' + adventure.returnLink + '">Review lesson ' + adventure.lesson + '</a></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
  } else if (state.stage === "build") {
    const slots = adventure.clusters.map((id, i) => '<div class="word-slot"><span class="slot-number" aria-hidden="true">' + (i + 1) + '</span><span class="slot-glyph">' + (state.placed[i] ? he(state.placed[i], "slot-hebrew") : '<span aria-hidden="true">·</span>') + '</span></div>').join("");
    const trayKey = adventure.id + ":" + state.placed.join(",");
    if (buildOrderKey !== trayKey) { buildOrder = shuffled(state.found.filter(id => !state.placed.includes(id))); buildOrderKey = trayKey; }
    const tray = buildOrder.map(id => '<button class="tray-button" data-action="place" data-id="' + escapeText(id) + '" aria-label="Place ' + escapeText(describeScoredPattern(id)) + '">' + he(id, "tray-glyph") + '</button>').join("");
    content = panel("Build the word", '<p>Place every cluster in reading order. The first cluster belongs on the right.</p><div class="word-builder" style="--word-slots:' + adventure.clusters.length + '" dir="rtl" lang="he" aria-label="Word slots, first slot on the right">' + slots + '</div><div class="letter-tray" aria-label="Found clusters">' + tray + '</div><div class="game-actions"><button data-action="check">Check the word</button><button class="secondary-button" data-action="undo">Undo</button><button class="secondary-button" data-action="reset">Start word again</button><button class="quiet-button" data-action="help">Help me</button></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
  } else if (state.stage === "read") {
    if (meaningOrderKey !== adventure.id) { meaningOrder = choicesWithCorrectAnswer(adventure.choices.map((choice, index) => ({ choice, index })), adventure.answer).ordered; meaningOrderKey = adventure.id; }
    content = panel("Read, then choose", '<p class="dialogue"><strong>Blaze:</strong> ' + escapeText(adventure.context) + '</p><div class="meaning-card">' + he(adventure.word, "game-word") + '</div><div class="meaning-options" role="group" aria-label="Choose the meaning">' + meaningOrder.map(option => '<button data-action="chooseMeaning" data-index="' + option.index + '">' + escapeText(option.choice) + '</button>').join("") + '</div><div class="game-actions"><button class="quiet-button" data-action="help">Help me</button><a class="secondary-button" href="' + adventure.returnLink + '">Review lesson ' + adventure.lesson + '</a></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
  } else if (state.stage === "story") {
    if (storyOrderKey !== adventure.id) { storyOrder = choicesWithCorrectAnswer(adventure.storyChoices.map((choice, index) => ({ choice, index })), adventure.storyAnswer).ordered; storyOrderKey = adventure.id; }
    content = panel("Use the word in the story", '<p class="dialogue"><strong>Elijah:</strong> ' + escapeText(adventure.storyPrompt) + '</p><div class="meaning-card">' + he(adventure.word, "game-word") + '</div><div class="meaning-options" role="group" aria-label="Choose what happens next">' + storyOrder.map(option => '<button data-action="chooseStoryAction" data-index="' + option.index + '">' + escapeText(option.choice) + '</button>').join("") + '</div><div class="game-actions"><button class="quiet-button" data-action="help">Help me</button><a class="secondary-button" href="' + adventure.returnLink + '">Review lesson ' + adventure.lesson + '</a></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
  } else {
    content = panel("Adventure complete", '<p class="dialogue"><strong>Elijah:</strong> ' + escapeText(adventure.reveal) + '</p><div class="hebrew-card">' + he(adventure.word, "game-word") + '<span lang="en">' + escapeText(adventure.gloss) + '</span></div><div class="reward-card"><span class="reward-icon" aria-hidden="true">✦</span><div><strong>' + adventure.badge + '</strong><span>Story stop complete · Lesson ' + adventure.lesson + '</span></div></div><div class="game-actions"><a href="/bridge-campaign.html">Back to story map</a><button class="secondary-button" data-action="replay">Play again</button><a class="secondary-button" href="' + adventure.returnLink + '">Return to lesson ' + adventure.lesson + '</a></div>');
  }
  const progress = state.stage === "intro" ? 0 : state.stage === "find" ? 1 : state.stage === "build" ? 2 : state.stage === "read" ? 3 : state.stage === "story" ? 4 : adventure.storyChoices ? 5 : 4;
  const progressTotal = adventure.storyChoices ? 5 : 4;
  root.innerHTML = '<p class="game-return"><a href="/bridge-campaign.html">← Story map</a></p><h1 class="campaign-heading">' + escapeText(adventure.title) + '</h1><div class="game-progress"><span>Adventure progress</span><strong>' + progress + ' / ' + progressTotal + '</strong></div>' + sceneMarkup() + content + (storageAvailable ? '' : '<p class="storage-notice" role="status">This browser cannot save progress. You can still finish while this page stays open.</p>');
  if (announcement) announcement.textContent = childPatternName(state.message);
}
function render() { root.innerHTML = adventure ? '' : mapMarkup(); if (adventure) renderAdventure(); }
root.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const oldStage = state.stage;
  const oldFoundCount = state.found.length;
  const chosenId = button.dataset.id;
  const chosenIndex = button.dataset.index;
  if (action === "chooseMeaning" || action === "chooseStoryAction") transition({ type: action, index: Number(button.dataset.index) });
  else if (action === "choose" || action === "place") transition({ type: action, id: button.dataset.id });
  else transition({ type: action });
  const changed = oldStage !== state.stage;
  if (changed) { findOrderKey = null; buildOrderKey = null; meaningOrderKey = null; storyOrderKey = null; }
  render();
  if (changed || oldFoundCount !== state.found.length) {
    focusGameElement(root.querySelector("#stage-title"), true);
    return;
  }
  let focus;
  if (action === "choose") focus = [...root.querySelectorAll('[data-action="choose"]')].find(el => el.dataset.id === chosenId);
  else if (action === "place") focus = root.querySelector('[data-action="place"]') || root.querySelector('[data-action="check"]');
  else if (action === "chooseMeaning" || action === "chooseStoryAction") focus = [...root.querySelectorAll('[data-action="' + action + '"]')].find(el => el.dataset.index === chosenIndex);
  else focus = root.querySelector('[data-action="' + action + '"]');
  focusGameElement(focus);
});
render();
