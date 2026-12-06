const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const STAGES = ["intro", "find", "build", "read", "story", "complete"];

export function freshState() {
  return { stage: "intro", found: [], placed: [], hint: 0, message: "", highlight: "" };
}

export function validState(value, adventure) {
  if (!value || !adventure || !STAGES.includes(value.stage) ||
      !Array.isArray(value.found) || !Array.isArray(value.placed) ||
      !Number.isInteger(value.hint) || value.hint < 0 || value.hint > 3 ||
      typeof value.message !== "string" ||
      (value.highlight !== undefined && value.highlight !== "" && !adventure.clusters.includes(value.highlight))) return false;
  if (value.found.some(id => !adventure.clusters.includes(id)) ||
      new Set(value.found).size !== value.found.length ||
      value.placed.some(id => !value.found.includes(id) || !adventure.clusters.includes(id)) ||
      new Set(value.placed).size !== value.placed.length) return false;
  if (!same(value.found, adventure.clusters.slice(0, value.found.length))) return false;
  if (value.stage === "intro" && (value.found.length || value.placed.length)) return false;
  if (value.stage === "find" && (value.found.length >= adventure.clusters.length || value.placed.length)) return false;
  if (value.stage === "build" && (value.found.length !== adventure.clusters.length || value.placed.length > adventure.clusters.length)) return false;
  if (["read", "story", "complete"].includes(value.stage) &&
      (value.found.length !== adventure.clusters.length || !same(value.placed, adventure.clusters))) return false;
  if (value.stage === "story" && !adventure.storyChoices) return false;
  return true;
}

export function transitionState(current, action, adventure, clue = () => "Look closely at the full letter cluster, including its marks.") {
  if (!validState(current, adventure) || !action || typeof action.type !== "string") {
    return { ...freshState(), message: "This saved game could not be read. Start again when you are ready." };
  }
  const next = { ...current, found: [...current.found], placed: [...current.placed] };
  const target = adventure.clusters[next.found.length];
  const targetName = adventure.targets[next.found.length] || "the next cluster";
  switch (action.type) {
    case "start":
      if (current.stage === "intro") { next.stage = "find"; next.message = "Find " + targetName + "."; }
      break;
    case "choose":
      if (current.stage !== "find") break;
      if (action.id !== target) { next.message = "Good try. Check the letter shape and its marks. Help can offer a clue."; break; }
      next.highlight = "";
      next.found.push(action.id); next.hint = 0;
      if (next.found.length === adventure.clusters.length) {
        next.stage = "build"; next.message = "You found every cluster. Build the word starting at the right edge.";
      } else next.message = "Found it. Now find " + adventure.targets[next.found.length] + ".";
      break;
    case "place":
      if (current.stage !== "build" || !next.found.includes(action.id) ||
          next.placed.includes(action.id) || next.placed.length >= adventure.clusters.length) break;
      next.placed.push(action.id);
      next.message = next.placed.length === adventure.clusters.length ?
        "The word is ready. Check it from the right edge." : "Choose the next cluster in reading order.";
      break;
    case "undo":
      if (current.stage === "build" && next.placed.length) { next.placed.pop(); next.message = "Last cluster removed."; }
      break;
    case "reset":
      if (current.stage === "build") { next.placed = []; next.message = "The word is clear. Start again at the right edge."; }
      break;
    case "check":
      if (current.stage !== "build") break;
      if (same(next.placed, adventure.clusters)) {
        next.stage = "read"; next.message = "Read the word from the right edge. Choose its meaning when you are ready.";
      } else next.message = "The clusters are out of order. Hebrew begins on the right. Try again or use Undo.";
      break;
    case "chooseMeaning":
      if (current.stage !== "read") break;
      if (action.index !== adventure.answer) { next.message = "Not quite. Read the Hebrew again before choosing. A clue is available."; break; }
      if (adventure.storyChoices) { next.stage = "story"; next.message = "That meaning fits. Now use the word to help the story."; }
      else { next.stage = "complete"; next.message = adventure.reveal; }
      break;
    case "chooseStoryAction":
      if (current.stage !== "story") break;
      if (action.index === adventure.storyAnswer) { next.stage = "complete"; next.message = adventure.reveal; }
      else next.message = "That action belongs in another part of the garden. Try again.";
      break;
    case "show":
      if (current.stage === "find") { next.highlight = target; next.message = "The named cluster is highlighted. Choose it when you are ready."; }
      break;
    case "help":
      next.hint = Math.min(3, current.hint + 1);
      if (current.stage === "find") {
        next.message = next.hint === 1 ? clue(target) :
          next.hint === 2 ? "Compare the choices side by side. A dot or vowel mark can change what you are looking at." :
          "Show me will highlight the named cluster. Selecting it is still your choice.";
      } else if (current.stage === "build") {
        next.message = next.hint === 1 ? "Start at the right edge. Place " + adventure.targets[next.placed.length] + " next." :
          "The slots follow Hebrew reading order. The first open slot is the rightmost one.";
      } else if (current.stage === "read") next.message = "Read the full word before choosing. Its English meaning appears after your answer.";
      else if (current.stage === "story") next.message = "Use the word's meaning to decide what Elijah and Blaze should do next.";
      break;
    case "replay":
      return { ...freshState(), stage: "find", message: "Find " + adventure.targets[0] + "." };
    default:
      break;
  }
  return next;
}
