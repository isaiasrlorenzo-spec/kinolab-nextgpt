import test from "node:test";
import assert from "node:assert/strict";
import { evaluateHistoricalStrategies } from "../src/backtest.js";

function makeDraw(date, universe, numbers) {
  return { date, universe, numbers };
}

test("walk-forward evaluates only after 12 prior draws and returns three strategies", () => {
  const draws = Array.from({ length: 14 }, (_, index) =>
    makeDraw(`2026-01-${String(index + 1).padStart(2, "0")}`, 80,
      Array.from({ length: 20 }, (_, number) => number + 1 + (index % 3)))
  );
  const result = evaluateHistoricalStrategies(draws);
  assert.equal(result.totalDraws, 14);
  assert.equal(result.evaluatedDraws, 2);
  assert.equal(result.excludedInitialDraws, 12);
  assert.equal(result.strategies.length, 3);
  assert.ok(result.strategies.every(strategy => strategy.evaluatedDraws === 2));
  assert.equal(result.observations.length, 2);
  assert.equal(result.observations[0].universe, 80);
  assert.ok(Object.keys(result.observations[0].hitsByStrategy).length === 3);
});

test("uses the target draw universe at the 80-to-84 transition", () => {
  const draws = Array.from({ length: 13 }, (_, index) =>
    makeDraw(`2026-09-${String(index + 3).padStart(2, "0")}`,
      index === 12 ? 84 : 80,
      Array.from({ length: 20 }, (_, number) => number + 1))
  );
  const result = evaluateHistoricalStrategies(draws);
  assert.equal(result.evaluatedDraws, 1);
  assert.ok(result.randomExpectedAverage > 2.3 && result.randomExpectedAverage < 2.4);
  assert.equal(result.observations[0].universe, 84);
});

test("returns no evaluations when fewer than 13 draws are available", () => {
  const result = evaluateHistoricalStrategies([]);
  assert.equal(result.evaluatedDraws, 0);
  assert.equal(result.strategies.length, 0);
});


test("paired comparison counts wins, ties, losses and produces deterministic block intervals", async () => {
  const { compareHistoricalStrategies } = await import("../src/backtest.js");
  const observations = Array.from({ length: 35 }, (_, index) => ({
    hitsByStrategy: { A: 4 + (index % 3 === 0 ? 1 : 0), B: 4, C: 3 }
  }));
  const options = { blockLength: 7, repetitions: 300, seed: 12345 };
  const first = compareHistoricalStrategies(observations, ["A", "B", "C"], options);
  const ab = first.pairs.find(pair => pair.strategyA === "A" && pair.strategyB === "B");
  assert.equal(ab.wins, 12);
  assert.equal(ab.ties, 23);
  assert.equal(ab.losses, 0);
  assert.equal(ab.sampleSize, 35);
  assert.ok(ab.interval.lower <= ab.interval.upper);
  const second = compareHistoricalStrategies(observations, ["A", "B", "C"], options);
  assert.deepEqual(ab.interval, second.pairs[0].interval);
});

test("paired comparison omits confidence interval for small samples", async () => {
  const { compareHistoricalStrategies } = await import("../src/backtest.js");
  const observations = Array.from({ length: 10 }, () => ({ hitsByStrategy: { A: 3, B: 2 } }));
  const result = compareHistoricalStrategies(observations, ["A", "B"]);
  assert.equal(result.pairs[0].wins, 10);
  assert.equal(result.pairs[0].interval, null);
});
