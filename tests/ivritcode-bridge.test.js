import test from "node:test";
import assert from "node:assert/strict";
import { words, spellInScript, ivritCodeWordUrl } from "../public/script-museum-model.js";
test("only explicitly selected public spelling is encoded in optional handoff", () => {
  for (const {pointed} of words) {
    for (const showVowels of [true,false]) {
      const visible=spellInScript(pointed,"modern",{showVowels});
      const link=new URL(ivritCodeWordUrl(visible));
      assert.equal(link.origin,"https://ivritcode.org");
      assert.equal(link.searchParams.get("source"),visible);
      assert.deepEqual([...link.searchParams.keys()],["source"]);
      assert.equal(link.hash,"#try");
    }
  }
  for (const invalid of ["", "hello", "https://x", "𐤀", "א&x=1", "א".repeat(129)]) {
    assert.throws(()=>ivritCodeWordUrl(invalid));
  }
});
