import test from "node:test";
import assert from "node:assert/strict";
import { analyzeLearning, BASE_LEARNING_CONFIG } from "../src/learning.js";

const makeDraws = count => Array.from({ length: count }, (_, index) => ({
  date: new Date(Date.UTC(2025, 0, index + 1)).toISOString().slice(0, 10),
  universe: 80,
  numbers: Array.from({ length: 20 }, (_, n) => ((index * 7 + n * 3) % 80) + 1)
}));

test("uses the baseline and reports insufficient data below the sample threshold", () => {
  const result = analyzeLearning(makeDraws(25));
  assert.equal(result.status, "insufficient");
  assert.deepEqual(result.config, BASE_LEARNING_CONFIG);
});

test("keeps a deterministic, bounded micro-adjustment and never changes the input draws", () => {
  const draws = makeDraws(60);
  const before = JSON.stringify(draws);
  const first = analyzeLearning(draws);
  const second = analyzeLearning(draws);
  assert.deepEqual(first, second);
  assert.equal(JSON.stringify(draws), before);
  assert.ok(["adjusted", "baseline"].includes(first.status));
  assert.ok(first.config.frequencyRecencyWeight === 5 || Math.abs(first.config.frequencyRecencyWeight - 5) <= 0.15);
  assert.ok(first.config.diversifiedRecencyWeight === 3 || Math.abs(first.config.diversifiedRecencyWeight - 3) <= 0.09);
  assert.ok(first.validationDraws >= 8);
});

test("does not report a micro-adjustment unless validation beats baseline by the required margin", () => {
  const result = analyzeLearning(makeDraws(60));
  if (result.status !== "adjusted") {
    assert.deepEqual(result.config, BASE_LEARNING_CONFIG);
  } else {
    assert.ok(result.delta >= 0.10);
    assert.ok(result.wins > result.losses);
  }
});

test("reports an exact split and accounts for every validation comparison", () => {
  const result = analyzeLearning(makeDraws(60));
  assert.equal(result.evaluatedDraws, 48);
  assert.equal(result.tuningDraws, 33);
  assert.equal(result.validationDraws, 15);
  assert.equal(result.tuningDraws + result.validationDraws, result.evaluatedDraws);
  assert.equal(result.wins + result.ties + result.losses, result.validationDraws);
});

test("uses actually evaluable rows for the split when a draw is malformed", () => {
  const draws = makeDraws(60);
  draws[30] = { ...draws[30], universe: 0 };
  const result = analyzeLearning(draws);
  assert.equal(result.evaluatedDraws, 47);
  assert.equal(result.tuningDraws + result.validationDraws, 47);
  assert.equal(result.wins + result.ties + result.losses, result.validationDraws);
});
