import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState, isValidState, TARGET_ORDER, transition } from "../public/bridge-of-letters.js";

const collectWordStones = state => {
  for (const id of TARGET_ORDER) state = transition(state, { type: "chooseStone", id });
  return state;
};

test("Lantern Bridge finds the lesson 31 clusters in logical right-to-left order", () => {
  let state = transition(createInitialState(), { type: "start" });
  state = collectWordStones(state);
  assert.equal(state.stage, "build");
  assert.deepEqual(state.collected, ["aleph", "cholam", "resh"]);
  assert.equal(isValidState(state), true);
});

test("a wrong stone choice preserves progress and the current target", () => {
  let state = transition(createInitialState(), { type: "start" });
  state = transition(state, { type: "chooseStone", id: "ayin" });
  assert.equal(state.findIndex, 0);
  assert.deepEqual(state.collected, []);
  assert.match(state.message, /Good try/);
});

test("the word check waits for all stones and rejects reversed order without losing them", () => {
  let state = collectWordStones(transition(createInitialState(), { type: "start" }));
  state = transition(state, { type: "checkWord" });
  assert.equal(state.stage, "build");
  for (const id of ["resh", "cholam", "aleph"]) state = transition(state, { type: "placeStone", id });
  state = transition(state, { type: "checkWord" });
  assert.equal(state.stage, "build");
  assert.deepEqual(state.collected, TARGET_ORDER);
  state = transition(state, { type: "undo" });
  assert.deepEqual(state.placed, ["resh", "cholam"]);
});

test("the correct word and meaning complete once and preserve the earned badge on replay", () => {
  let state = collectWordStones(transition(createInitialState(), { type: "start" }));
  for (const id of TARGET_ORDER) state = transition(state, { type: "placeStone", id });
  state = transition(state, { type: "checkWord" });
  assert.equal(state.stage, "read");
  state = transition(state, { type: "chooseMeaning", meaning: "House" });
  assert.equal(state.stage, "read");
  state = transition(state, { type: "chooseMeaning", meaning: "Light" });
  assert.equal(state.stage, "complete");
  assert.equal(state.earnedBadge, true);
  state = transition(state, { type: "replay" });
  assert.equal(state.stage, "find");
  assert.equal(state.earnedBadge, true);
  assert.equal(isValidState(state), true);
});

test("invalid stored state is discarded safely", () => {
  const invalid = createInitialState({ version: 1, stage: "read", findIndex: 0, collected: [], placed: [], hintLevel: 0, earnedBadge: false, message: "" });
  assert.equal(invalid.stage, "intro");
  assert.equal(isValidState(invalid), true);
});
