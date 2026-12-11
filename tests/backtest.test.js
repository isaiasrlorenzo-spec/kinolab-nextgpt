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
