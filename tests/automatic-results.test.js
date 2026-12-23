import test from "node:test";
import assert from "node:assert/strict";
import { buildAutomaticFeed } from "../scripts/sync-automatic-results.mjs";
import { parseConectateHtml } from "../src/source-comparison.js";

const nums = [13,15,18,29,31,32,43,44,50,51,54,56,58,60,68,75,77,79,81,83];
const conectate = date => {
  const balls = nums.map(n => `<span class="ball">${String(n).padStart(2,"0")}</span>`).join("");
  return `<section class="draw-result"><div class="draw-date">martes 22 diciembre 2026</div><div class="draw-numbers">${balls}</div></section>`;
};
const lb = (date, values=nums) => `<a class="row" href="/${date}/"><div>${values.map(n=>`<span class="mini">${n}</span>`).join("")}</div></a>`;
const makeFetch = (rightHtml) => async url => ({
  ok: true, headers: { get: () => "text/html" },
  text: async () => url.includes("conectate.com.do") ? conectate("2026-12-22") : rightHtml
});

test("extracts the 20 numbers and Spanish date from a Conectate-style result block", () => {
  const records = parseConectateHtml(conectate("2026-12-22"));
  assert.equal(records.length, 1);
  assert.equal(records[0].date, "2026-12-22");
  assert.deepEqual(records[0].numbers, nums);
});

test("does not guess when a Conectate result block has fewer than 20 numbers", () => {
  const html = `<section><div>martes 22 diciembre 2026</div><div>${nums.slice(0,19).map(n=>`<span>${n}</span>`).join("")}</div></section>`;
  assert.deepEqual(parseConectateHtml(html), []);
});

test("publishes only exact same-date Conectate and La Banca matches", async () => {
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-22")),
    now: new Date("2026-12-23T01:30:00Z")
  });
  assert.deepEqual(feed.newlyAddedDates, ["2026-12-22"]);
  assert.equal(feed.draws[0].verification.status, "secondary_match");
  assert.equal(feed.draws[0].verification.primarySource, "Conéctate (fuente externa)");
  assert.equal(feed.draws[0].universe, 84);
});

test("holds number mismatches and preserves existing records", async () => {
  const changed = [...nums.slice(0,19), 84];
  const previous = { schemaVersion: 1, draws: [{ date:"2026-12-22", universe:84, numbers:nums }] };
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-22", changed)),
    previous,
    now: new Date("2026-12-23T01:30:00Z")
  });
  assert.equal(feed.draws.length, 1);
  assert.deepEqual(feed.newlyAddedDates, []);
  assert.equal(feed.held[0].status, "number-conflict");
});

test("does not overwrite an existing date", async () => {
  const previous = { schemaVersion: 1, draws: [{ date:"2026-12-22", universe:84, numbers:nums }] };
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-22")),
    previous,
    now: new Date("2026-12-23T01:30:00Z")
  });
  assert.deepEqual(feed.newlyAddedDates, []);
  assert.equal(feed.draws.length, 1);
});
