import test from "node:test";
import assert from "node:assert/strict";
import { buildAutomaticFeed } from "../scripts/sync-automatic-results.mjs";

const nums = [3,6,12,18,21,22,31,33,37,48,53,54,55,56,64,68,72,73,75,76];
const domi = date => '<li><time datetime="' + date + '">fecha</time><div aria-label="Números: ' +
  nums.map(n=>String(n).padStart(2,"0")).join(", ") + '"></div></li>';
const lb = (date, values=nums) => '<a class="row" href="/' + date + '/"><div>' +
  values.map(n=>'<span class="mini">' + n + '</span>').join("") + '</div></a>';
const makeFetch = (rightHtml) => async url => ({
  ok: true, headers: { get: () => "text/html" }, text: async () => url.includes("domiloto")
    ? "<html><body>" + domi("2026-12-20") + "<!--" + "x".repeat(600) + "--></body></html>"
    : rightHtml
});

test("publishes only exact same-date two-source matches", async () => {
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-20")),
    now: new Date("2026-12-21T01:30:00Z")
  });
  assert.deepEqual(feed.newlyAddedDates, ["2026-12-20"]);
  assert.equal(feed.draws[0].verification.status, "secondary_match");
  assert.equal(feed.draws[0].universe, 84);
});

test("holds number mismatches and preserves existing records", async () => {
  const changed = [...nums.slice(0,19), 84];
  const previous = { schemaVersion: 1, draws: [{ date:"2026-12-20", universe:84, numbers:nums }] };
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-20", changed)),
    previous,
    now: new Date("2026-12-21T01:30:00Z")
  });
  assert.equal(feed.draws.length, 1);
  assert.deepEqual(feed.newlyAddedDates, []);
  assert.equal(feed.held[0].status, "number-conflict");
});

test("does not overwrite an existing date", async () => {
  const previous = { schemaVersion: 1, draws: [{ date:"2026-12-20", universe:84, numbers:nums }] };
  const feed = await buildAutomaticFeed({
    fetchImpl: makeFetch(lb("2026-12-20")),
    previous,
    now: new Date("2026-12-21T01:30:00Z")
  });
  assert.deepEqual(feed.newlyAddedDates, []);
  assert.equal(feed.draws.length, 1);
});


test("extracts and verifies the real 29 December 2026 draw fixture from both providers", async () => {
  const drawNumbers = [2,9,13,15,20,26,28,38,40,42,45,46,53,57,60,73,74,75,77,80];
  const domiHtml = '<html><body><li><time datetime="2026-12-29">29 dic 2026</time>' +
    '<div aria-label="Números: ' + drawNumbers.map(n => String(n).padStart(2, "0")).join(", ") +
    '"></div></li>' + "x".repeat(600) + "</body></html>";
  const bancaHtml = '<html><body><a href="/loterias/leidsa/super-kino-tv/2026-12-29/" class="card row featured">' +
    drawNumbers.map(n => '<span class="mini ball">' + n + '</span>').join("") + '</a></body></html>';
  const feed = await buildAutomaticFeed({
    fetchImpl: async url => ({
      ok: true,
      headers: { get: () => "text/html" },
      text: async () => url.includes("domiloto") ? domiHtml : bancaHtml
    }),
    now: new Date("2026-12-30T02:10:00.000Z")
  });
  assert.deepEqual(feed.newlyAddedDates, ["2026-12-29"]);
  assert.deepEqual(feed.draws[0].numbers, drawNumbers);
  assert.deepEqual(feed.matchedDates, ["2026-12-29"]);
  assert.equal(feed.draws[0].verification.status, "secondary_match");
});
