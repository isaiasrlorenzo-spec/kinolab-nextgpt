import test from "node:test";
import assert from "node:assert/strict";
import { evaluateHistoricalStrategies } from "../src/backtest.js";
import { generateExperimentalPlays } from "../src/predictor.js";

function makeDraw(date, universe, numbers) {
  return { date, universe, numbers };
}

test("walk-forward evaluates only after 12 prior draws and returns four strategies including the seven-draw experiment", () => {
  const draws = Array.from({ length: 14 }, (_, index) =>
    makeDraw(`2026-01-${String(index + 1).padStart(2, "0")}`, 80,
      Array.from({ length: 20 }, (_, number) => number + 1 + (index % 3)))
  );
  const result = evaluateHistoricalStrategies(draws);
  assert.equal(result.totalDraws, 14);
  assert.equal(result.evaluatedDraws, 2);
  assert.equal(result.excludedInitialDraws, 12);
  assert.equal(result.strategies.length, 4);
  assert.ok(result.strategies.every(strategy => strategy.evaluatedDraws === 2));
  assert.equal(result.observations.length, 2);
  assert.equal(result.observations[0].universe, 80);
  assert.ok(Object.keys(result.observations[0].hitsByStrategy).length === 4);
  assert.ok(result.strategies.some(strategy => strategy.title === "Frecuencia últimos 7 sorteos"));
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


test("seven-draw strategy depends only on the latest seven training draws", () => {
  const draws = Array.from({ length: 15 }, (_, index) =>
    makeDraw(`2026-02-${String(index + 1).padStart(2, "0")}`, 80,
      Array.from({ length: 20 }, (_, number) => ((number + index * 3) % 80) + 1))
  );
  const changedOlderHistory = draws.map((draw, index) => index < 8
    ? { ...draw, numbers: Array.from({ length: 20 }, (_, number) => number + 41) }
    : draw
  );
  const originalPlay = generateExperimentalPlays(draws).find(play => play.window === 7);
  const changedPlay = generateExperimentalPlays(changedOlderHistory).find(play => play.window === 7);
  assert.equal(originalPlay.title, "Frecuencia últimos 7 sorteos");
  assert.equal(originalPlay.method, "Ventana experimental de 7 sorteos");
  assert.deepEqual(originalPlay.numbers, changedPlay.numbers);
  assert.equal(originalPlay.numbers.length, 10);
  assert.ok(originalPlay.numbers.every(number => number >= 1 && number <= 80));
});
