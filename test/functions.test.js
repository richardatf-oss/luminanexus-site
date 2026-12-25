import assert from "node:assert/strict";
import test from "node:test";

import { handler as chavruta } from "../netlify/functions/chavruta.js";
import { handler as sefaria } from "../netlify/functions/sefaria.js";

test("Sefaria requires a text reference", async () => {
  const response = await sefaria({
    httpMethod: "GET",
    queryStringParameters: {},
  });

  assert.equal(response.statusCode, 400);
  assert.match(response.body, /Missing ref parameter/);
});

test("Sefaria returns normalized bilingual text", async (context) => {
  const originalFetch = globalThis.fetch;
  context.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    text: async () =>
      JSON.stringify({
        ref: "Genesis 1:1",
        warnings: [],
        sections: ["1","1"],
        toSections: ["1","1"],
        versions: [
          { language: "he", text: "בראשית", versionTitle: "Fixture Hebrew", license: "CC-BY-SA", versionSource: "https://example.invalid/he" },
          { language: "en", text: "In the beginning", versionTitle: "Fixture English", license: "CC-BY", versionSource: "https://example.invalid/en" },
        ],
      }),
  });

  const response = await sefaria({
    httpMethod: "GET",
    queryStringParameters: { ref: "Genesis 1:1" },
  });
  const body = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.equal(body.he, "בראשית");
  assert.equal(body.en, "In the beginning");
  assert.equal(body.returnedRef,"Genesis 1:1");
  assert.deepEqual(body.warnings,[]);
  assert.deepEqual(body.heEdition,{title:"Fixture Hebrew",license:"CC-BY-SA",source:"https://example.invalid/he"});
  assert.equal(body.enEdition.title,"Fixture English");
});

test("Chavruta rejects an empty question before calling OpenAI", async (context) => {
  const originalKey = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = "test-key";
  context.after(() => {
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });

  const response = await chavruta({
    httpMethod: "POST",
    body: "{}",
  });

  assert.equal(response.statusCode, 400);
  assert.match(response.body, /Question is required/);
});

test("Sefaria keeps the returned reference distinct from request fallback", async context=>{
  const original=globalThis.fetch;context.after(()=>{globalThis.fetch=original;});
  globalThis.fetch=async()=>({ok:true,text:async()=>JSON.stringify({versions:[]})});
  const response=await sefaria({httpMethod:"GET",queryStringParameters:{ref:"Genesis 1:1"}});
  const body=JSON.parse(response.body);
  assert.equal(body.ref,"Genesis 1:1");assert.equal(body.returnedRef,null);
  assert.equal(body.warnings,null);assert.equal(body.heEdition,null);
});
