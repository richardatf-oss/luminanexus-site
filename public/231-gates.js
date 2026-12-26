import { families } from './root-explorer-data.js';
import { renderGateComparison } from './gate-comparison.js';
import { readGateLink, gateAtlasHref, gateAuditHref } from './gate-links.js';
import { createGateEvidenceCard, gateEvidenceDownload } from './gate-evidence-card.js';
import { gateMatchesQuery, gateKeyboardIndex } from './gate-search-model.js';

(() => {
  // Letter classes and correspondences follow one Gra Version of Sefer Yetzirah.
  // These are source associations for contemplation, not fixed definitions of individual gates.
  const letters = [
    ["א", "Aleph", "throat", "Mother", "breath · air", "temperate · chest"],
    ["ב", "Bet", "lips", "Double", "wisdom ↔ folly", "Moon · Sunday · right eye"],
    ["ג", "Gimel", "palate", "Double", "wealth ↔ poverty", "Mars · Monday · right ear"],
    ["ד", "Dalet", "tongue", "Double", "seed ↔ barrenness", "Sun · Tuesday · right nostril"],
    ["ה", "Hey", "throat", "Simple", "speech", "Aries · Nisan · right foot"],
    ["ו", "Vav", "lips", "Simple", "thought", "Taurus · Iyar · right kidney"],
    ["ז", "Zayin", "teeth", "Simple", "motion", "Gemini · Sivan · left foot"],
    ["ח", "Chet", "throat", "Simple", "sight", "Cancer · Tammuz · right hand"],
    ["ט", "Tet", "tongue", "Simple", "hearing", "Leo · Av · left kidney"],
    ["י", "Yod", "palate", "Simple", "action", "Virgo · Elul · left hand"],
    ["כ", "Kaf", "palate", "Double", "life ↔ death", "Venus · Wednesday · left eye"],
    ["ל", "Lamed", "tongue", "Simple", "intimacy", "Libra · Tishrei · gall"],
    ["מ", "Mem", "lips", "Mother", "water", "cold · belly"],
    ["נ", "Nun", "tongue", "Simple", "smell", "Scorpio · Cheshvan · small intestine"],
    ["ס", "Samekh", "teeth", "Simple", "sleep", "Sagittarius · Kislev · stomach"],
    ["ע", "Ayin", "throat", "Simple", "agitation", "Capricorn · Tevet · liver"],
    ["פ", "Peh", "lips", "Double", "dominion ↔ servitude", "Mercury · Thursday · left ear"],
    ["צ", "Tsadi", "teeth", "Simple", "taste / ingestion", "Aquarius · Shevat · gizzard"],
    ["ק", "Qof", "palate", "Simple", "laughter", "Pisces · Adar · spleen"],
    ["ר", "Resh", "teeth", "Double", "peace ↔ war", "Saturn · Friday · left nostril"],
    ["ש", "Shin", "teeth", "Mother", "fire", "hot · head"],
    ["ת", "Tav", "tongue", "Double", "grace ↔ ugliness", "Jupiter · Shabbat · mouth"],
  ];
  const nameByLetter = Object.fromEntries(letters.map(([letter,name])=>[letter,name]));
  const gates = [];
  for (let left = 0; left < letters.length; left += 1) {
    for (let right = left + 1; right < letters.length; right += 1) {
      gates.push({ id: gates.length + 1, left, right });
    }
  }

  const grid = document.querySelector("#gate-grid");
  const count = document.querySelector("#gate-count");
  const search = document.querySelector("#gate-search");
  const display = document.querySelector("#pair-display");
  const pairName = document.querySelector("#pair-name");
  const pairNumber = document.querySelector("#pair-number");
  const gateMeaning = document.querySelector("#gate-meaning");
  const gateReflection = document.querySelector("#gate-reflection");
  const gateCorrespondences = document.querySelector("#gate-correspondences");
  const gateRootNote = document.querySelector("#gate-root-note");
  const gateRootMatches = document.querySelector("#gate-root-matches");
  const gateMysticism = document.querySelector("#gate-mysticism");
  const mysticQuestion = document.querySelector("#mystic-question");
  const saveButton = document.querySelector("#save-gate");
  const savedList = document.querySelector("#saved-list");
  const coverageSummary = document.querySelector("#coverage-summary");
  const savedEmpty = document.querySelector("#saved-empty");
  const savedKey = "luminanexus-231-gates-v1";
  let saved = new Set();
  const initialLink = readGateLink(window.location.search);
  let selected = initialLink.status === "valid" ? initialLink.identity.atlasNumber : 1;
  const linkedStatus = document.querySelector("#gate-link-status");
  const permanentLink = document.querySelector("#gate-permalink");
  const copyLink = document.querySelector("#copy-gate-link");
  const exportDirection = document.querySelector("#gate-evidence-direction");
  const exportStatus = document.querySelector("#gate-evidence-status");
  let exportPairId = null;
  const linkFallback = document.querySelector("#gate-link-fallback");
  if (initialLink.status === "invalid") linkedStatus.textContent = "This gate link is unavailable. Choose a pair below; no linked pair was loaded.";
  if (initialLink.status === "valid") linkedStatus.textContent = "Linked gate selected.";

  let savedOnly = false;
  try {
    const parsed = JSON.parse(localStorage.getItem(savedKey) || "[]");
    if (Array.isArray(parsed)) saved = new Set(parsed.filter(id => Number.isInteger(id) && id >= 1 && id <= gates.length));
  } catch (_) {}

  function label(gate) {
    return `${letters[gate.left][0]} · ${letters[gate.right][0]}`;
  }

  function names(gate) {
    return `${letters[gate.left][1]} · ${letters[gate.right][1]}`;
  }

  function unpointed(text) {
    return text.normalize("NFD")
      .replace(/[\u0591-\u05C7]/g, "")
      .replace(/[ךםןףץ]/g, letter => ({ "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" })[letter]);
  }

  function wordContainsPair(word, first, second) {
    const lettersInWord = unpointed(word);
    return lettersInWord.includes(first[0]) && lettersInWord.includes(second[0]);
  }

  function rootMatches(first, second) {
    return families.filter(family => family.root.includes(first[0]) && family.root.includes(second[0]));
  }

  function summarizeCoverage() {
    let wordBacked = 0;
    let rootOnly = 0;
    gates.forEach(gate => {
      const first = letters[gate.left];
      const second = letters[gate.right];
      const matches = rootMatches(first, second);
      const hasWord = matches.some(family =>
        family.words.some(([word]) => wordContainsPair(word, first, second))
      );
      if (hasWord) wordBacked += 1;
      else if (matches.length) rootOnly += 1;
    });
    const noCuratedRoot = gates.length - wordBacked - rootOnly;
    const rootOnlyText = rootOnly === 0
      ? "No additional pair appears in a listed root without a word example"
      : `${rootOnly} additional ${rootOnly === 1 ? "pair appears" : "pairs appear"} in a listed root without a word example`;
    const noRootNoun = noCuratedRoot === 1 ? "pair has" : "pairs have";
    coverageSummary.textContent =
      `Audit: ${wordBacked} of ${gates.length} pairs have a word example containing both letters in the ${families.length} curated root families; ${rootOnlyText}; ${noCuratedRoot} ${noRootNoun} no match in this collection. A missing match here does not mean that no Hebrew word contains both letters.`;
  }

  function renderSelected() {
    const gate = gates[selected - 1];
    const first = letters[gate.left];
    const second = letters[gate.right];
    const matches = rootMatches(first, second);
    const samePlace = first[2] === second[2];

    display.textContent = label(gate);
    pairName.textContent = names(gate);
    pairNumber.textContent = `Gate ${gate.id} of ${gates.length}`;
    gateMeaning.textContent =
      `Sefer Yetzirah 2:3 groups ${first[1]} at the ${first[2]} and ${second[1]} at the ${second[2]}. In this study activity, follow the pair in this order, then reverse it to compare the articulation places. The verse lists letter groups; this directional exercise is a learning prompt, not a separate traditional pronunciation rule.`;
    gateReflection.textContent = samePlace
      ? `Both letters belong to the source’s ${first[2]} group. Say or identify them in a real word, then compare what changes when ${second[1]} comes first. Can you verify a word containing this adjacent pair?`
      : `Notice the shift from the ${first[2]} group to the ${second[2]} group. Try ${first[1]} followed by ${second[1]} and then ${second[1]} followed by ${first[1]}. What changes in the mouth and in the word? Verify any example in a Hebrew source.`;
    gateCorrespondences.textContent =
      `${first[1]} — ${first[3]}: ${first[4]}; ${first[5]}. ${second[1]} — ${second[3]}: ${second[4]}; ${second[5]}. These correspondences follow the Gra Version of Sefer Yetzirah; other recensions and translations differ.`;
    gateRootMatches.replaceChildren();
    if (matches.length) {
      gateRootNote.textContent = "Both letters occur in " + matches.length + " root " + (matches.length === 1 ? "family" : "families") + " in LuminaNexus’s curated collection of " + families.length + " Hebrew Root Explorer families. These are word-family connections, not translations of the gate."; 
      matches.slice(0, 4).forEach(family => {
        const item = document.createElement("li");
        item.className = "root-match";
        const title = document.createElement("h4");
        title.lang = "he"; title.dir = "rtl";
        title.textContent = Array.from(family.root).join("־") + " · " + family.theme;
        item.append(title);
        const examples = document.createElement("ul"); examples.className = "root-examples";
        const pairExamples = family.words.filter(([word]) => wordContainsPair(word, first, second)).slice(0, 2);
        if (pairExamples.length) {
          pairExamples.forEach(([word, say, meaning, , sourceURL, sourceLabel]) => {
            const example = document.createElement("li");
            const hebrew = document.createElement("bdi"); hebrew.lang = "he"; hebrew.dir = "rtl"; hebrew.textContent = word;
            example.append(hebrew, document.createTextNode(" · " + say + " · " + meaning));
            if (sourceURL) { const source = document.createElement("a"); source.href = sourceURL; source.target = "_blank"; source.rel = "noopener noreferrer"; source.textContent = "Source: " + (sourceLabel || "Hebrew text"); example.append(document.createTextNode(" · "), source); }
            examples.append(example);
          });
        } else {
          const note = document.createElement("li"); note.className = "source";
          note.textContent = "The root contains both letters; common forms in this family may change or omit a weak consonant.";
          examples.append(note);
        }
        const link = document.createElement("a"); link.href = "/root-explorer.html?root=" + encodeURIComponent(family.root); link.textContent = "Explore this root family";
        item.append(examples, link); gateRootMatches.append(item);
      });
      if (matches.length > 4) { const more = document.createElement("li"); more.className = "source"; more.textContent = (matches.length - 4) + " more matching families are in the Root Explorer."; gateRootMatches.append(more); }
      const sample = matches.find(family => family.words.some(([word]) => wordContainsPair(word, first, second)));
      if (sample) {
        const word = sample.words.find(([entry]) => wordContainsPair(entry, first, second));
        gateMysticism.textContent = "The source gives these letters their own associations; it does not define this pair as a word. A separate Hebrew connection appears in the root " + Array.from(sample.root).join("־") + " (" + sample.theme + "), including " + word[0] + " (" + word[2] + "). Keep the root’s dictionary meaning distinct from your reflection on the gate.";
        mysticQuestion.textContent = "In " + word[0] + ", where do you notice " + first[1] + " and " + second[1] + "? What can the real word teach you about the letters without turning it into a fixed meaning for the gate?";
      } else {
        const sampleRoot = matches[0];
        gateMysticism.textContent = "The source gives these letters their own associations; it does not define this pair as a word. Both letters appear in the root " + Array.from(sampleRoot.root).join("־") + " (" + sampleRoot.theme + "), but common word forms may change or omit a weak consonant. Keep that root relationship distinct from any proposed meaning for the gate.";
        mysticQuestion.textContent = "In the root " + Array.from(sampleRoot.root).join("־") + ", where do both selected letters appear? How does a real root differ from an assigned meaning for the gate?";
      }
    } else {
      gateRootNote.textContent = `No root in LuminaNexus’s current collection of ${families.length} teaching families contains both letters. That describes this introductory collection, not the Hebrew language as a whole.`;
      const more = document.createElement("li"); more.className = "source"; more.textContent = "Choose a Hebrew word source or ask a qualified teacher to find a real root containing both letters."; gateRootMatches.append(more);
      gateMysticism.textContent = "The source gives " + first[1] + " and " + second[1] + " their own associations; it does not assign this pair one fixed translation. Keep source associations, actual word meanings, and your own reflection in separate steps.";
      mysticQuestion.textContent = "Which articulation place is easier to notice for " + first[1] + " and which for " + second[1] + "? What changes when you reverse their order?";
    }
    renderGateComparison(document.querySelector("#gate-comparison-result"), first[0], second[0], nameByLetter);
    // Keep the explicitly chosen direction when the same gate is re-rendered
    // (e.g. saving it); reset to canonical forward for a different gate.
    if(exportPairId!==gate.id){
      exportPairId=gate.id;
      exportDirection.replaceChildren();
      for(const [value,from,to] of [["forward",first[1],second[1]],["reverse",second[1],first[1]]]){
        const option=document.createElement("option");
        option.value=value;
        option.textContent=`${from} → ${to}`;
        exportDirection.append(option);
      }
      exportDirection.value="forward";
      exportStatus.textContent="";
    }

    permanentLink.href=gateAtlasHref(first[0],second[0]);
    permanentLink.setAttribute("aria-label", `Permanent link to Gate ${gate.id}, ${first[1]} and ${second[1]}`);
    document.querySelector("#gate-audit-qere").href=gateAuditHref(first[0],second[0],"Torah-qere");
    document.querySelector("#gate-audit-ketiv").href=gateAuditHref(first[0],second[0],"Torah-ketiv");
    if(!linkFallback.hidden)linkFallback.value=permanentLink.href;

    saveButton.setAttribute("aria-pressed", String(saved.has(gate.id)));
    saveButton.textContent = saved.has(gate.id) ? "Remove saved gate" : "Save this gate";
    grid.querySelectorAll(".gate-item").forEach(button => {
      button.setAttribute("aria-pressed", String(Number(button.dataset.id) === gate.id));
    });
    setGridEntry(gate.id);
  }

  function renderSaved() {
    savedList.replaceChildren();
    const ids = Array.from(saved).sort((a, b) => a - b);
    savedEmpty.hidden = ids.length > 0;
    ids.forEach(id => {
      const gate = gates[id - 1];
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "saved-item";
      button.textContent = `${label(gate)} · ${names(gate)}`;
      button.addEventListener("click", () => selectGate(id));
      item.append(button);
      savedList.append(item);
    });
  }

  function setGridEntry(id) {
    const buttons=[...grid.querySelectorAll(".gate-item")];
    const entry=buttons.find(button=>Number(button.dataset.id)===id)||buttons[0];
    buttons.forEach(button=>{button.tabIndex=button===entry?0:-1;});
    return entry;
  }

  function visibleGates() {
    const term = search.value.trim().toLocaleLowerCase();
    return gates.filter(gate => {
      if (savedOnly && !saved.has(gate.id)) return false;
      return gateMatchesQuery([letters[gate.left], letters[gate.right]], term);
    });
  }

  function renderGrid() {
    const focused=grid.contains(document.activeElement)?Number(document.activeElement.dataset.id):null;
    const items = visibleGates();
    grid.replaceChildren();
    items.forEach(gate => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "gate-item";
      button.dataset.id = String(gate.id);
      button.tabIndex = -1;
      button.setAttribute("aria-pressed", String(gate.id === selected));
      const lettersText = document.createElement("b");
      lettersText.lang = "he";
      lettersText.dir = "rtl";
      lettersText.textContent = label(gate);
      const number = document.createElement("small");
      number.textContent = `Gate ${gate.id}`;
      const spokenNames = document.createElement("span");
      spokenNames.className = "visually-hidden";
      spokenNames.textContent = names(gate);
      button.append(lettersText, document.createTextNode(" "), number, document.createTextNode(" "), spokenNames);
      button.addEventListener("click", () => selectGate(gate.id));
      grid.append(button);
    });
    const entry=setGridEntry(focused??selected);
    if(focused!==null)(entry||search).focus();
    count.textContent = `${items.length} ${items.length === 1 ? "gate" : "gates"}${savedOnly ? " saved" : ""}${search.value.trim() ? " match this search" : ""}`;
  }

  function persist() {
    try { localStorage.setItem(savedKey, JSON.stringify(Array.from(saved))); } catch (_) {}
    renderSaved();
    renderGrid();
    renderSelected();
  }

  function selectGate(id) {
    selected = id;
    linkedStatus.textContent="";
    linkFallback.hidden=true;
    renderSelected();
  }

  const uniqueLetterShapes = new Set(letters.map(([letter]) => letter));
  const uniquePairIndexes = new Set(gates.map(gate => `${gate.left}:${gate.right}`));
  if (letters.length !== 22 || uniqueLetterShapes.size !== 22 ||
      gates.length !== 231 || uniquePairIndexes.size !== 231 ||
      gates.some(gate => gate.left >= gate.right)) {
    throw new Error(`Gate audit failed: ${letters.length} letters, ${gates.length} pairs, ${uniquePairIndexes.size} unique pairs`);
  }

  function downloadGateEvidence(format){
    // Read the live selected gate and the current direction at the moment of
    // the explicit click; do not export a stale card or personal saved notes.
    const gate=gates[selected-1];
    let url;
    try{
      if(exportPairId!==gate.id)throw new Error("Select the gate again before downloading.");
      const card=createGateEvidenceCard(letters[gate.left][0],letters[gate.right][0],exportDirection.value);
      const file=gateEvidenceDownload(card,format);
      url=URL.createObjectURL(new Blob([file.text],{type:file.mime}));
      const anchor=document.createElement("a");
      anchor.href=url;anchor.download=file.filename;
      document.body.append(anchor);anchor.click();anchor.remove();
      exportStatus.textContent=`Prepared ${file.filename}; both directions are included.`;
    }catch(error){
      exportStatus.textContent=`Could not prepare the study card: ${error.message}`;
    }finally{
      if(url)setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  }
  exportDirection.addEventListener("change",()=>{exportStatus.textContent="";});
  document.querySelector("#download-gate-json").addEventListener("click",()=>downloadGateEvidence("json"));
  document.querySelector("#download-gate-text").addEventListener("click",()=>downloadGateEvidence("text"));

  copyLink.addEventListener("click", async () => {
    const href=permanentLink.href;
    try{
      await navigator.clipboard.writeText(href);
      if(permanentLink.href===href)linkedStatus.textContent="Link to the selected gate copied.";
    }catch{
      if(permanentLink.href!==href)return;
      linkFallback.value=href;
      linkFallback.hidden=false;
      linkFallback.focus();
      linkFallback.select();
      linkedStatus.textContent="Clipboard unavailable. Select and copy this permanent link.";
    }
  });
  if(initialLink.status==="valid"&&window.location.hash==="#gate-comparison")document.querySelector("#gate-comparison").open=true;
  grid.addEventListener("focusin",event=>{
    const button=event.target.closest(".gate-item");
    if(button)setGridEntry(Number(button.dataset.id));
  });
  grid.addEventListener("keydown",event=>{
    const button=event.target.closest(".gate-item");
    if(!button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)return;
    const buttons=[...grid.querySelectorAll(".gate-item")];
    const style=getComputedStyle(grid);
    const columns=style.gridTemplateColumns.trim().split(/\s+/).length;
    const next=gateKeyboardIndex(buttons.indexOf(button),buttons.length,columns,event.key,style.direction==="rtl");
    if(next===null)return;
    event.preventDefault();
    buttons[next].focus();
  });
  search.addEventListener("input", renderGrid);
  document.querySelector("#random-gate").addEventListener("click", () => {
    const candidates = visibleGates();
    if (!candidates.length) {
      count.textContent = "No gates match. Clear the search or choose another view.";
      return;
    }
    selectGate(candidates[Math.floor(Math.random() * candidates.length)].id);
  });
  document.querySelector("#show-saved").addEventListener("click", event => {
    savedOnly = !savedOnly;
    event.currentTarget.setAttribute("aria-pressed", String(savedOnly));
    event.currentTarget.textContent = savedOnly ? "Show all 231 gates" : "Show saved gates";
    renderGrid();
  });
  saveButton.addEventListener("click", () => {
    if (saved.has(selected)) saved.delete(selected);
    else saved.add(selected);
    persist();
  });

  const gamePrompt = document.querySelector("#gate-game-prompt");
  const gameChoices = document.querySelector("#gate-game-choices");
  const gameStatus = document.querySelector("#gate-game-status");
  const gameProgress = document.querySelector("#gate-game-progress");
  const gameStart = document.querySelector("#gate-game-start");
  let gameDeck = [];
  let gameIndex = 0;
  let gameScore = 0;
  let gameAnswered = false;
  let previousCorrectSlot = -1;

  function shuffle(items) {
    const result = [...items];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function showGameQuestion() {
    const target = gameDeck[gameIndex];
    const distractors = shuffle(gates.filter(gate => gate.id !== target.id)).slice(0, 3);
    const options = shuffle([target, ...distractors]);
    let correctSlot = options.findIndex(gate => gate.id === target.id);
    if (correctSlot === previousCorrectSlot) {
      const alternate = (correctSlot + 1) % options.length;
      [options[correctSlot], options[alternate]] = [options[alternate], options[correctSlot]];
      correctSlot = alternate;
    }
    previousCorrectSlot = correctSlot;
    gameAnswered = false;
    gamePrompt.textContent = `Which Hebrew pair matches ${names(target)}?`;
    gameChoices.replaceChildren();
    options.forEach(option => {
      const button = document.createElement("button");
      button.type = "button";
      button.lang = "he";
      button.dir = "rtl";
      button.textContent = label(option);
      button.setAttribute("aria-label", `${label(option)} · ${names(option)} in Hebrew`);
      button.addEventListener("click", () => {
        if (gameAnswered) return;
        if (option.id !== target.id) {
          gameStatus.textContent = "Try again. Read both letter names, then compare the pair from right to left.";
          return;
        }
        gameAnswered = true;
        gameStart.disabled = false;
        gameScore += 1;
        gameChoices.querySelectorAll("button").forEach(choice => { choice.disabled = true; });
        button.setAttribute("aria-pressed", "true");
        gameStatus.textContent = `Correct. ${label(target)} is ${names(target)}.`;
        gameProgress.textContent = `Question ${gameIndex + 1} of ${gameDeck.length} · ${gameScore} correct`;
        if (gameIndex + 1 === gameDeck.length) {
          gameStatus.textContent += ` Round complete: ${gameScore} of ${gameDeck.length}.`;
          gameStart.textContent = "Play another round";
        } else {
          gameStart.textContent = "Next question";
        }
      });
      gameChoices.append(button);
    });
    gameStatus.textContent = "Read each letter name, then select the matching Hebrew pair.";
    gameProgress.textContent = `Question ${gameIndex + 1} of ${gameDeck.length} · ${gameScore} correct`;
    gameStart.textContent = "Answer the question";
    gameStart.disabled = true;
  }

  gameStart.addEventListener("click", () => {
    if (gameDeck.length && gameAnswered && gameIndex + 1 < gameDeck.length) {
      gameIndex += 1;
      showGameQuestion();
      return;
    }
    gameDeck = shuffle(gates).slice(0, 5);
    gameIndex = 0;
    gameScore = 0;
    previousCorrectSlot = -1;
    gameStart.disabled = false;
    showGameQuestion();
  });

  summarizeCoverage();
  renderGrid();
  renderSaved();
  renderSelected();
})();
