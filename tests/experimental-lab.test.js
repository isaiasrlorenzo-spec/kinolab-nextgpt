import test from "node:test";
import assert from "node:assert/strict";
import { analyzeExperimentalLab } from "../src/experimental-lab.js";

const makeDraws = count => Array.from({ length: count }, (_, index) => ({
  date: new Date(Date.UTC(2025, 0, index + 1)).toISOString().slice(0, 10),
  universe: index < 30 ? 80 : 84,
  numbers: Array.from({ length: 20 }, (_, n) => ((index * 7 + n * 3) % (index < 30 ? 80 : 84)) + 1)
}));

test("returns insufficient status without enough chronological history", () => {
  const report = analyzeExperimentalLab(makeDraws(12));
  assert.equal(report.status, "insufficient");
  assert.equal(report.evaluatedDraws, 0);
});

test("evaluates pairs, triples and gap/range models without mutating historical draws", () => {
  const draws = makeDraws(45);
  const before = JSON.stringify(draws);
  const report = analyzeExperimentalLab(draws);
  assert.equal(JSON.stringify(draws), before);
  assert.equal(report.status, "evaluated");
  assert.equal(report.evaluatedDraws, 33);
  assert.equal(report.baselineEvaluatedDraws, 33);
  assert.deepEqual(report.strategies.map(item => item.id), ["pairs", "triples", "gapRange"]);
  for (const strategy of report.strategies) {
    assert.equal(strategy.evaluatedDraws, 33);
    assert.ok(strategy.averageHits >= 0 && strategy.averageHits <= 10);
    assert.ok(strategy.maximum >= 0 && strategy.maximum <= 10);
    assert.equal(strategy.distribution.reduce((sum, count) => sum + count, 0), 33);
  }
});

test("repeats produce identical exploratory results", () => {
  const draws = makeDraws(42);
  assert.deepEqual(analyzeExperimentalLab(draws), analyzeExperimentalLab(draws));
});

test("reports temporal association stability on the common 1–80 universe", () => {
  const report = analyzeExperimentalLab(makeDraws(60));
  assert.equal(report.temporalStability.universeCompared, "1–80");
  assert.equal(report.temporalStability.blocks.length, 3);
  assert.equal(report.temporalStability.pairs.top20.pairwise.length, 3);
  assert.equal(report.temporalStability.triples.top100.pairwise.length, 3);
});
