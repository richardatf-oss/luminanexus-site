(() => {
  const select = document.querySelector("#track-choice");
  const cards = [...document.querySelectorAll(".track-activity")];
  const status = document.querySelector("#track-status");
  const checks = [...document.querySelectorAll("[data-prep]")];
  const progressLabel = document.querySelector("#prep-progress");
  const progressBar = document.querySelector("#prep-bar");
  const notes = document.querySelector("#teacher-notes");
  const notesStatus = document.querySelector("#notes-status");
  const saveStatus = document.querySelector("#save-status");
  const key = "luminanexus-week1-preparation";
  const notesKey = "luminanexus-week1-teacher-notes";

  function renderTrack() {
    const choice = select.value;
    cards.forEach((card) => {
      card.hidden = choice !== "all" && card.dataset.track !== choice;
    });
    const label = choice === "all" ? "all three learning doorways" : `${choice[0].toUpperCase()}${choice.slice(1)} activities`;
    status.textContent = `Showing ${label}.`;
  }

  function renderPrep() {
    const count = checks.filter((check) => check.checked).length;
    progressLabel.textContent = `${count} of ${checks.length} ready`;
    progressBar.value = count;
    try {
      localStorage.setItem(key, JSON.stringify(checks.map((check) => check.checked)));
      saveStatus.textContent = "Checklist saved on this device.";
    } catch (_) {
      saveStatus.textContent = "Progress is available while this page is open; this browser could not save it.";
    }
  }

  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    checks.forEach((check, index) => { check.checked = saved[index] === true; });
  } catch (_) {}
  checks.forEach((check) => check.addEventListener("change", renderPrep));
  document.querySelector("#reset-prep").addEventListener("click", () => {
    checks.forEach((check) => { check.checked = false; });
    renderPrep();
  });
  select.addEventListener("change", renderTrack);
  document.querySelector("#show-all").addEventListener("click", () => {
    select.value = "all";
    renderTrack();
  });
  try { notes.value = localStorage.getItem(notesKey) || ""; } catch (_) {}
  let noteTimer = null;
  function savePendingNotes() {
    if (noteTimer === null) return; // Do not overwrite a different tab when nothing changed here.
    window.clearTimeout(noteTimer);
    noteTimer = null;
    try {
      localStorage.setItem(notesKey, notes.value);
      notesStatus.textContent = "Notes saved on this device.";
    } catch (_) {
      notesStatus.textContent = "Notes remain here while this page is open; this browser could not save them.";
    }
  }
  notes.addEventListener("input", () => {
    if (noteTimer !== null) window.clearTimeout(noteTimer);
    notesStatus.textContent = "Saving notes on this device…";
    noteTimer = window.setTimeout(savePendingNotes, 250);
  });
  notes.addEventListener("change", savePendingNotes);
  window.addEventListener("pagehide", savePendingNotes);
  document.querySelector("#clear-notes").addEventListener("click", () => {
    if (noteTimer !== null) window.clearTimeout(noteTimer);
    noteTimer = null;
    notes.value = "";
    try {
      localStorage.removeItem(notesKey);
      notesStatus.textContent = "Notes cleared from this device.";
    } catch (_) {
      notesStatus.textContent = "Notes cleared on this page; this browser could not clear the saved copy.";
    }
    notes.focus();
  });
  renderTrack();
  renderPrep();
})();
