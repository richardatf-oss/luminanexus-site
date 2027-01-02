import {kleinLookupHref} from "./klein-reference.js";
import {createSourceProgress, legacyProgressKey, cardProgressPrefix} from "./source-progress.js";
(() => {
  const form = document.querySelector("#library-filter");
  const search = document.querySelector("#library-search");
  const category = document.querySelector("#library-category");
  const level = document.querySelector("#library-level");
  const progressFilter = document.querySelector("#library-progress-filter");
  const status = document.querySelector("#library-filter-status");
  const empty = document.querySelector("#library-empty");
  const cards = Array.from(document.querySelectorAll(".source-card[data-study-id]"));
  const buttons = Array.from(document.querySelectorAll("[data-completion]"));
  const progressLabel = document.querySelector("#library-progress-label");
  const progressBar = document.querySelector("#library-progress-bar");
  const nextButton = document.querySelector("#library-show-unexplored");
  const clearButton = document.querySelector("#library-clear-progress");

  if (!form || !search || !category || !level || !progressFilter || !status || cards.length === 0) return;

  // Add one word-level lookup next to each literal vocabulary span inside a
  // study card. Do not decorate the verse reader or any assessment prompts.
  for(const card of cards){
    for(const vocab of card.querySelectorAll('.study-details p')){
      if(!vocab.querySelector('strong')?.textContent.startsWith('Vocabulary:'))continue;
      const seen=new Set();
      for(const word of vocab.querySelectorAll('[lang="he"]')){
        const lookup=kleinLookupHref(word.textContent);
        if(!lookup||seen.has(lookup))continue;
        seen.add(lookup);
        const link=document.createElement('a');link.href=lookup;link.className='klein-inline-link';
        link.textContent='Klein ↗';link.setAttribute('aria-label','Look up '+word.textContent+' in Klein Dictionary');
        word.after(document.createTextNode(' '),link);
      }
    }
  }
  const progress = createSourceProgress(() => window.localStorage, cards.map(card=>card.dataset.studyId));

  function storageNote() {
    const state = progress.status;
    if (state.unsaved) return " Some changes are only in this tab and could not be saved.";
    if (state.readFailed) return " Saved progress is unavailable in this browser.";
    if (state.malformed) return " Some saved progress could not be read. You can mark those cards again or reset progress.";
    return "";
  }

  function fold(value) {
    return value.normalize("NFKD").replace(/[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7]/gu, "").toLocaleLowerCase();
  }

  function updateButtons() {
    buttons.forEach((button) => {
      const isExplored = progress.isExplored(button.dataset.completion);
      button.setAttribute("aria-pressed", String(isExplored));
      button.textContent = isExplored ? "Explored · click to undo" : "Mark explored";
      button.closest(".source-card")?.classList.toggle("is-explored", isExplored);
    });
  }

  function updateProgress() {
    const count = cards.filter((card) => progress.isExplored(card.dataset.studyId)).length;
    progressLabel.textContent = `${count} of ${cards.length} cards explored`;
    progressBar.max = cards.length;
    progressBar.value = count;
    nextButton.textContent = count === cards.length ? "All cards explored" : "Next unexplored";
  }

  function filterCards() {
    const typed = search.value.trim(), query = fold(typed);
    const topic = category.value;
    const readiness = level.value;
    const progressSelection = progressFilter.value;
    let visible = 0;
    cards.forEach((card) => {
      const matchesText = !typed || (Boolean(query) && fold(card.textContent).includes(query));
      const categories = (card.dataset.categories || "").split(/\s+/);
      const levels = (card.dataset.level || "").split(/\s+/);
      const isExplored = progress.isExplored(card.dataset.studyId);
      const matchesTopic = topic === "all" || categories.includes(topic);
      const matchesLevel = readiness === "all" || levels.includes(readiness);
      const matchesProgress = progressSelection === "all" || (progressSelection === "explored" ? isExplored : !isExplored);
      card.hidden = !(matchesText && matchesTopic && matchesLevel && matchesProgress);
      if (!card.hidden) visible += 1;
    });
    const totalExplored = cards.filter((card) => progress.isExplored(card.dataset.studyId)).length;
    status.textContent = `Showing ${visible} of ${cards.length} cards · ${totalExplored} explored.${storageNote()}`;
    empty.hidden = visible > 0;
  }

  function resetFilters() {
    search.value = "";
    category.value = "all";
    level.value = "all";
    progressFilter.value = "all";
    filterCards();
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.completion;
      // Use the intent visible to the learner, not an inverted stale snapshot.
      const desired = button.getAttribute("aria-pressed") !== "true";
      progress.set(id,desired);
      updateButtons();
      updateProgress();
      filterCards();
      if (button.closest(".source-card").hidden) {
        const nextVisible = cards.find((card) => !card.hidden);
        (nextVisible?.querySelector("[data-completion]") || progressFilter).focus();
      }
    });
  });

  form.addEventListener("input", filterCards);
  form.addEventListener("change", filterCards);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    filterCards();
  });
  form.addEventListener("reset", () => window.setTimeout(filterCards, 0));

  nextButton.addEventListener("click", () => {
    resetFilters();
    const card = cards.find((item) => !progress.isExplored(item.dataset.studyId));
    if (!card) {
      status.textContent = "You have explored all the study cards. You can reset progress to begin again." + storageNote();
      clearButton.focus();
      return;
    }
    const details = card.querySelector("details");
    if (details) details.open = true;
    const summary = card.querySelector("summary");
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    card.scrollIntoView({ behavior, block: "center" });
    window.setTimeout(() => summary?.focus(), behavior === "smooth" ? 250 : 0);
  });

  clearButton.addEventListener("click", () => {
    if (!window.confirm("Reset all Source Library study card progress on this browser?")) return;
    const saved = progress.reset();
    progressFilter.value = "all";
    updateButtons();
    updateProgress();
    filterCards();
    status.textContent = (saved ? "Study progress cleared on this browser." : "Cards cleared in this tab, but the reset could not be fully saved.") + storageNote();
  });

  function refreshFromStorage() {
    const active = document.activeElement;
    progress.refresh();
    updateButtons();
    updateProgress();
    filterCards();
    if(active?.closest(".source-card")?.hidden) {
      (cards.find(card=>!card.hidden)?.querySelector("[data-completion]") || progressFilter).focus();
    }
  }
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === legacyProgressKey || event.key.startsWith(cardProgressPrefix)) refreshFromStorage();
  });
  window.addEventListener("pageshow", refreshFromStorage);
  window.addEventListener("focus", refreshFromStorage);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshFromStorage();});

  updateButtons();
  updateProgress();
  filterCards();
})();
