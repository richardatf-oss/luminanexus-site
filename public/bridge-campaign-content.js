export const ADVENTURES = Object.freeze({
  or: {
    id: "or", lesson: 31, title: "The Lantern Bridge", place: "Lantern Bridge",
    word: "אוֹר", gloss: "light", clusters: ["א", "וֹ", "ר"],
    prompt: "Find Aleph", targets: ["Aleph", "Vav with Cholam", "Resh"],
    intro: "A storm scattered the letter stones beside the bridge. Elijah and Blaze need the word you practiced to relight the lantern.",
    scene: "bridge", sceneLabel: "A twilight garden, a lantern, and a small bridge.",
    sceneImages: { before: "/images/bridge-of-letters/broken-bridge.webp", after: "/images/bridge-of-letters/restored-bridge.webp" },
    context: "What does the word mean?", choices: ["Light", "Peace / hello", "House"], answer: 0,
    reveal: "אוֹר means light. The lantern shines, and the bridge is safe to cross.", badge: "Lantern Keeper",
    returnLink: "/aleph-track.html#lesson-31"
  },
  shalom: {
    id: "shalom", lesson: 32, title: "The Neighbors at the Gate", place: "Neighbor Gate",
    word: "שָׁלוֹם", gloss: "hello or peace", clusters: ["שָׁ", "ל", "וֹ", "ם"],
    prompt: "Find Shin with its right-side dot", targets: ["Shin with Patach", "Lamed", "Vav with Cholam", "Final Mem"],
    intro: "The garden gate is closed for the evening. The neighbors are waiting on the other side. Read the word, then help Elijah welcome them.",
    scene: "gate", sceneLabel: "A closed garden gate at twilight.", sceneAfterLabel: "Elijah greets two neighbors as Blaze repairs the open garden gate.",
    sceneImages: { before: "/images/bridge-campaign/gate-before.webp", after: "/images/bridge-campaign/gate-after.webp" },
    context: "Which meaning fits שָׁלוֹם?", choices: ["Light", "Peace / hello", "House"], answer: 1,
    storyPrompt: "The neighbors are waiting. What should Elijah do?",
    storyChoices: ["Greet the neighbors", "Relight the lantern", "Build a shelter"], storyAnswer: 0,
    reveal: "Elijah greets the neighbors with שָׁלוֹם. They welcome him into the garden.", badge: "Neighbor Greeter",
    returnLink: "/aleph-track.html#lesson-32"
  },
  bayit: {
    id: "bayit", lesson: 33, title: "The Shelter Clearing", place: "Shelter Clearing",
    word: "בַּיִת", gloss: "house", clusters: ["בַּ", "יִ", "ת"],
    prompt: "Find Bet with its inside dot", targets: ["Bet with Patach", "Yod with Chirik", "Tav"],
    intro: "The trail reaches a quiet clearing. Elijah and Blaze have gathered materials for a shelter. Read the word, then help them choose what to do.",
    scene: "clearing", sceneLabel: "An unfinished shelter foundation in a sunny garden clearing.", sceneAfterLabel: "A completed shelter stands in the garden clearing.",
    sceneImages: { before: "/images/bridge-campaign/shelter-before.webp", after: "/images/bridge-campaign/shelter-after.webp" },
    context: "What does בַּיִת mean?", choices: ["Day", "Book", "House"], answer: 2,
    storyPrompt: "You have read the word. Where should Blaze finish building?",
    storyChoices: ["At the garden shelter", "At the closed gate", "Beside the lantern bridge"], storyAnswer: 0,
    reveal: "בַּיִת means house. Blaze finishes the shelter, and Elijah marks it as a safe place.", badge: "Shelter Builder",
    returnLink: "/aleph-track.html#lesson-33"
  }
});

export const STONE_POOL = Object.freeze([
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
