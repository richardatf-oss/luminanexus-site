import { describeScoredPattern, childPatternName } from './hebrew-challenge-model.js';
export const TARGET_ORDER = Object.freeze(["aleph", "cholam", "resh"]);
export const STONES = Object.freeze([
  { id: "aleph", glyph: "א", name: "Aleph", hint: "Look for the diagonal stroke and two arms." },
  { id: "ayin", glyph: "ע", name: "Ayin", hint: "Compare its two arms with the diagonal in Aleph." },
  { id: "cholam", glyph: "וֹ", name: "Vav with Cholam", hint: "Compare the whole letter and its mark." },
  { id: "shuruk", glyph: "וּ", name: "Vav with Shuruk", hint: "Compare the whole letter and its mark." },
  { id: "resh", glyph: "ר", name: "Resh", hint: "Look for the rounded upper corner." },
  { id: "dalet", glyph: "ד", name: "Dalet", hint: "Compare its sharper upper corner with Resh." }
]);
const MEANINGS = Object.freeze(["Light", "Peace", "House"]);
const INITIAL = Object.freeze({
  version: 1, stage: "intro", findIndex: 0, collected: [], placed: [],
  hintLevel: 0, earnedBadge: false, message: ""
});
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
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
let meaningOrderKey = null, meaningOrder = [];
let buildOrderKey = null, buildOrder = [];
const targetFor = state => TARGET_ORDER[state.findIndex] || null;

export function createInitialState(saved) {
  if (!saved || !isValidState(saved)) return { ...INITIAL, collected: [], placed: [] };
  return { ...saved, collected: [...saved.collected], placed: [...saved.placed] };
}

export function isValidState(state) {
  if (!state || state.version !== 1 ||
      !["intro", "find", "build", "read", "complete"].includes(state.stage) ||
      !Number.isInteger(state.findIndex) || state.findIndex < 0 || state.findIndex > 3 ||
      !Array.isArray(state.collected) || !Array.isArray(state.placed)) return false;
  const ids = STONES.map(stone => stone.id);
  if (state.collected.some(id => !ids.includes(id)) ||
      new Set(state.collected).size !== state.collected.length ||
      state.placed.some(id => !TARGET_ORDER.includes(id)) ||
      new Set(state.placed).size !== state.placed.length ||
      state.placed.some(id => !state.collected.includes(id)) ||
      !Number.isInteger(state.hintLevel) || state.hintLevel < 0 || state.hintLevel > 3 ||
      typeof state.earnedBadge !== "boolean" || typeof state.message !== "string") return false;
  if (!same(state.collected, TARGET_ORDER.slice(0, state.findIndex))) return false;
  if (state.stage === "intro" && (state.findIndex !== 0 || state.collected.length || state.placed.length)) return false;
  if (state.stage === "find" && (state.findIndex >= TARGET_ORDER.length || state.placed.length)) return false;
  if (["build", "read", "complete"].includes(state.stage) && state.findIndex !== TARGET_ORDER.length) return false;
  if (state.stage === "read" && !same(state.placed, TARGET_ORDER)) return false;
  if (state.stage === "complete" && (!state.earnedBadge || !same(state.placed, TARGET_ORDER))) return false;
  return true;
}

export function transition(state, action) {
  if (!isValidState(state) || !action || typeof action.type !== "string") {
    return { ...INITIAL, collected: [], placed: [], message: "This saved game could not be read. Start again when you are ready." };
  }
  const next = { ...state, collected: [...state.collected], placed: [...state.placed] };
  switch (action.type) {
    case "start":
      if (state.stage === "intro") return { ...next, stage: "find", message: "Find Aleph." };
      return next;
    case "chooseStone": {
      if (state.stage !== "find") return next;
      const id = action.id;
      if (next.collected.includes(id)) return next;
      if (id !== targetFor(state)) {
        return { ...next, message: "Good try. Look again at the letter named in the prompt. You can ask for a clue." };
      }
      next.collected.push(id);
      next.findIndex += 1;
      next.hintLevel = 0;
      if (next.findIndex === TARGET_ORDER.length) {
        next.stage = "build";
        next.message = "You found all three. Build the word starting at the right edge.";
      } else {
        next.message = next.findIndex === 1 ? "Aleph collected. Now find Vav with the oh vowel (the dot)." : "Vav with Cholam collected. Now find Resh.";
      }
      return next;
    }
    case "placeStone": {
      if (state.stage !== "build" || !next.collected.includes(action.id) || next.placed.includes(action.id) || next.placed.length >= 3) return next;
      next.placed.push(action.id);
      next.message = next.placed.length === 3 ? "Check the word from the right edge." : "Stone placed. Choose the next letter in reading order.";
      return next;
    }
    case "checkWord":
      if (state.stage !== "build" || next.placed.length !== 3) {
        return { ...next, message: "Place all three stones before checking the word." };
      }
      if (same(next.placed, TARGET_ORDER)) return { ...next, stage: "read", hintLevel: 0, message: "Read the word from the right edge, then choose its meaning." };
      return { ...next, message: "The first letter belongs on the right. Use Undo or Start word again and try once more." };
    case "undo":
      if (state.stage !== "build" || !next.placed.length) return next;
      next.placed.pop();
      next.message = "Last stone removed. Try another order.";
      return next;
    case "resetWord":
      if (state.stage !== "build") return next;
      next.placed = [];
      next.message = "The word is clear. Start again at the right edge.";
      return next;
    case "help":
      if (state.stage === "find") {
        const stone = STONES.find(item => item.id === targetFor(state));
        next.hintLevel = Math.min(3, state.hintLevel + 1);
        next.message = next.hintLevel === 1 ? stone.hint : next.hintLevel === 2 ? "Compare the shapes side by side. The correct stone is one of the six below." : "Show me highlights the named stone. It will still be your choice to select it.";
      } else if (state.stage === "build") {
        next.hintLevel = Math.min(3, state.hintLevel + 1);
        next.message = next.hintLevel === 1 ? "Hebrew words begin on the right. Place א first, then וֹ, then ר." : "The first open slot is the rightmost slot. Vav's Cholam dot stays attached to it.";
      } else if (state.stage === "read") {
        next.hintLevel = Math.min(3, state.hintLevel + 1);
        next.message = "Read אוֹר before choosing. The English meaning will appear after your answer.";
      }
      return next;
    case "showTarget":
      if (state.stage !== "find") return next;
      return { ...next, message: "The named stone is highlighted below. Choose it when you are ready." };
    case "chooseMeaning":
      if (state.stage !== "read") return next;
      if (action.meaning === "Light") return { ...next, stage: "complete", earnedBadge: true, message: "אוֹר means light. The lantern is shining, and the bridge is safe to cross." };
      return { ...next, message: "Good try. Read the word from the right edge and choose again. Help can give you a clue." };
    case "replay":
      return { ...INITIAL, stage: "find", earnedBadge: state.earnedBadge, collected: [], placed: [], message: "Find Aleph." };
    default:
      return next;
  }
}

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

const root = typeof document === "undefined" ? null : document.getElementById("game-root");
if (root) {
  const STORAGE_KEY = "luminanexus.bridge-of-letters.v1";
  let storageAvailable = true;
  let state;
  try {
    state = createInitialState(JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"));
  } catch (_) {
    storageAvailable = false;
    state = createInitialState(null);
  }

  const stoneById = id => STONES.find(stone => stone.id === id);
  const announcement = document.getElementById("game-announcement");
  const escapeText = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
  const he = (word, className = "") => '<bdi lang="he" dir="rtl"' + (className ? ' class="' + className + '"' : "") + ">" + word + "</bdi>";

  function saveState() {
    if (!storageAvailable) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (_) {
      storageAvailable = false;
      const notice = root.querySelector("[data-storage-notice]");
      if (notice) notice.hidden = false;
    }
  }

  function panel(title, body) {
    return '<section class="game-panel" aria-labelledby="stage-title"><p class="eyebrow">The Lantern Bridge</p><h2 id="stage-title" tabindex="-1">' + title + '</h2>' + body + '</section>';
  }

  function render() {
    const savedNotice = storageAvailable ? "" : '<p class="storage-notice" data-storage-notice role="status">This browser cannot save progress. You can still finish while this page stays open.</p>';
    let stageMarkup = "";
    if (state.stage === "intro") {
      const resume = state.findIndex || state.collected.length || state.placed.length;
      stageMarkup = panel("Restore the lantern", '<p>A storm scattered the letter stones beside the bridge. Find the three stones you practiced, build a word, and help Elijah and Blaze light the way.</p><p class="hebrew-card">' + he("אוֹר", "game-word") + '<span lang="en">Aleph lesson 31 · reading begins at the right</span></p><div class="game-actions"><button type="button" data-action="start">' + (resume ? "Continue adventure" : "Begin adventure") + '</button><a class="secondary-button" href="/aleph-track.html#lesson-31">Visit lesson 31 first</a></div><p class="small-note">The game is practice, not a test of mastery. Help is always available.</p>');
    } else if (state.stage === "find") {
      const target = stoneById(TARGET_ORDER[state.findIndex]);
      const names = { aleph: "Aleph", cholam: "Vav with the oh vowel (Vav carries the dot)", resh: "Resh" };
      const clues = state.hintLevel >= 2 ? state.message : "";
      if (findOrderKey !== state.findIndex) {
        previousFindCorrectPosition = currentFindCorrectPosition;
        const options = STONES.map((stone, index) => ({ stone, index }));
        const shuffledOptions = choicesWithCorrectAnswer(options, STONES.findIndex(stone => stone.id === target.id), previousFindCorrectPosition);
        findOrder = shuffledOptions.ordered.map(option => option.stone);
        currentFindCorrectPosition = shuffledOptions.correctPosition;
        findOrderKey = state.findIndex;
      }
      const tiles = findOrder.map((stone, position) => {
        const found = state.collected.includes(stone.id);
        const highlighted = state.message.startsWith("The named stone is highlighted") && stone.id === target.id;
        return '<button type="button" class="stone-button' + (found ? " is-found" : "") + (highlighted ? " is-highlighted" : "") + '" data-action="chooseStone" data-id="' + stone.id + '" ' + (found ? "disabled" : "") + ' aria-label="' + escapeText("Choice " + (position + 1) + ": " + describeScoredPattern(stone.glyph) + (found ? ", collected" : "")) + '">' + he(stone.glyph, "stone-glyph") + (found ? '<span>Collected</span>' : '') + '</button>';
      }).join("");
      stageMarkup = panel("Find " + names[target.id], '<p class="task-copy">Choose the stone named below. Look carefully at its shape and marks.</p><p class="target-prompt">' + escapeText(names[target.id]) + '</p><div class="progress-dots" aria-label="Letters collected: ' + state.collected.length + ' of 3">' + TARGET_ORDER.map(id => '<span class="' + (state.collected.includes(id) ? "is-complete" : "") + '">' + (state.collected.includes(id) ? "✓" : "•") + '</span>').join("") + '</div><div class="stone-grid" aria-label="Six letter stones">' + tiles + '</div><div class="game-actions"><button type="button" class="secondary-button" data-action="help">Help me</button><button type="button" class="quiet-button" data-action="showTarget">Show me</button></div><p class="live-message">' + escapeText(childPatternName(clues || state.message)) + '</p>');
    } else if (state.stage === "build") {
      const slotButtons = TARGET_ORDER.map((id, index) => '<div class="word-slot"><span class="slot-number" aria-hidden="true">' + (index + 1) + '</span><span class="slot-glyph">' + (state.placed[index] ? he(stoneById(state.placed[index]).glyph, "slot-hebrew") : '<span aria-hidden="true">·</span>') + '</span></div>').join("");
      const trayKey = state.placed.join(",");
      if (buildOrderKey !== trayKey) { buildOrder = shuffled(state.collected.filter(id => !state.placed.includes(id))); buildOrderKey = trayKey; }
      const availableIds = buildOrder;
      const available = availableIds.map(id => {
        const stone = stoneById(id);
        return '<button type="button" class="tray-button" data-action="placeStone" data-id="' + id + '" aria-label="Place ' + escapeText(describeScoredPattern(stone.glyph)) + '">' + he(stone.glyph, "tray-glyph") + '</button>';
      }).join("");
      stageMarkup = panel("Build the word", '<p>Place the stones in reading order. Start at the right edge. The dot stays with Vav.</p><div class="word-builder" dir="rtl" lang="he" aria-label="Word slots, first slot on the right">' + slotButtons + '</div><div class="letter-tray" aria-label="Collected stones">' + available + '</div><div class="game-actions"><button type="button" data-action="checkWord">Check the word</button><button type="button" class="secondary-button" data-action="undo">Undo</button><button type="button" class="secondary-button" data-action="resetWord">Start word again</button><button type="button" class="quiet-button" data-action="help">Help me</button></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
    } else if (state.stage === "read") {
      if (meaningOrderKey !== "read") {
        meaningOrder = shuffled(MEANINGS);
        meaningOrderKey = "read";
      }
      stageMarkup = panel("Read and connect", '<p>Look at the Hebrew word. Read from the right edge, then choose its meaning.</p><div class="meaning-card">' + he("אוֹר", "game-word") + '</div><div class="meaning-options" role="group" aria-label="Choose the English meaning">' + meaningOrder.map(meaning => '<button type="button" data-action="chooseMeaning" data-meaning="' + meaning + '">' + meaning + '</button>').join("") + '</div><div class="game-actions"><button type="button" class="quiet-button" data-action="help">Help me</button></div><p class="live-message">' + escapeText(childPatternName(state.message)) + '</p>');
    } else {
      stageMarkup = panel("The lantern is shining", '<p>' + he("אוֹר", "game-word") + ' means <strong>light</strong>. Elijah and Blaze can cross the restored bridge together.</p><div class="reward-card"><span class="reward-icon" aria-hidden="true">✦</span><div><strong>Lantern Keeper</strong><span>Badge earned · Story complete</span></div></div><div class="game-actions"><button type="button" data-action="replay">Play again</button><a class="secondary-button" href="/aleph-track.html#lesson-31">Return to Aleph lesson 31</a></div>');
    }
    const restored = state.stage === "complete";
    root.innerHTML = savedNotice + '<div class="game-progress"><span>Adventure progress</span><strong>' + ["intro", "find", "build", "read", "complete"].indexOf(state.stage) + ' / 4</strong></div><div class="scene-frame' + (restored ? " is-restored" : "") + '"><img class="scene scene-before"' + (restored ? ' aria-hidden="true" alt=""' : ' alt="A twilight garden with an unlit lantern and a broken wooden bridge. Elijah points toward the crossing, and Blaze stands beside him."') + ' src="/images/bridge-of-letters/broken-bridge.webp" width="960" height="640"><img class="scene scene-after"' + (restored ? ' alt="The garden lantern glows above the restored bridge. Elijah and Blaze celebrate beside the safe crossing."' : ' aria-hidden="true" alt=""') + ' src="/images/bridge-of-letters/restored-bridge.webp" width="960" height="640"></div>' + stageMarkup;
    if (announcement) announcement.textContent = childPatternName(state.message);
  }

  root.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    const previousStage = state.stage;
    const previousFindIndex = state.findIndex;
    const chosenId = button.dataset.id;
    if (action === "chooseStone") state = transition(state, { type: action, id: chosenId });
    else if (action === "placeStone") state = transition(state, { type: action, id: chosenId });
    else if (action === "chooseMeaning") state = transition(state, { type: action, meaning: button.dataset.meaning });
    else state = transition(state, { type: action });
    const stageChanged = state.stage !== previousStage;
    if (stageChanged) { buildOrderKey = null; meaningOrderKey = null; findOrderKey = null; }
    saveState();
    render();
    if (stageChanged || state.findIndex !== previousFindIndex) {
      focusGameElement(root.querySelector("#stage-title"), true);
      return;
    }
    let focusTarget = null;
    if (action === "chooseStone") {
      focusTarget = state.collected.includes(chosenId)
        ? root.querySelector("#stage-title")
        : root.querySelector('[data-action="chooseStone"][data-id="' + chosenId + '"]');
    } else if (action === "placeStone") {
      focusTarget = root.querySelector('[data-action="placeStone"]') || root.querySelector('[data-action="checkWord"]');
    } else if (action === "chooseMeaning") {
      focusTarget = root.querySelector('[data-action="chooseMeaning"][data-meaning="' + button.dataset.meaning + '"]');
    } else {
      focusTarget = root.querySelector('[data-action="' + action + '"]');
    }
    focusTarget?.focus({ preventScroll: true });
  });

  render();
}
