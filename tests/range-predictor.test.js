import test from "node:test";
import assert from "node:assert/strict";
import { generateRangeFrequencyPlays } from "../src/range-predictor.js";

const makeDraw = (day, universe = 84, numbers = []) => ({
  date: "2026-12-" + String(day).padStart(2, "0"), universe, numbers
});

test("generates ten numbers per range from only the latest seven draws", () => {
  const draws = Array.from({ length: 9 }, (_, index) => makeDraw(index + 1, 84,
    index < 2 ? Array.from({ length: 20 }, (_, n) => 60 + n) :
      [...Array.from({ length: 10 }, (_, n) => n + 1), ...Array.from({ length: 10 }, (_, n) => n + 41)]));
  const before = JSON.stringify(draws);
  const plays = generateRangeFrequencyPlays(draws, 84);
  assert.equal(JSON.stringify(draws), before);
  assert.equal(plays.length, 2);
  assert.equal(plays[0].numbers.length, 10);
  assert.ok(plays[0].numbers.every(number => number >= 1 && number <= 40));
  assert.equal(plays[1].numbers.length, 10);
  assert.ok(plays[1].numbers.every(number => number >= 41 && number <= 84));
  assert.deepEqual(plays[0].numbers, Array.from({ length: 10 }, (_, index) => index + 1));
  assert.deepEqual(plays[1].numbers, Array.from({ length: 10 }, (_, index) => index + 41));
});

test("limits the upper range to 80 when the active universe is 80", () => {
  const draws = Array.from({ length: 7 }, (_, index) => makeDraw(index + 1, 80,
    Array.from({ length: 20 }, (_, n) => ((index + n) % 80) + 1)));
  const plays = generateRangeFrequencyPlays(draws, 80);
  assert.ok(plays[1].numbers.every(number => number >= 41 && number <= 80));
  assert.equal(plays[1].numbers.length, 10);
});

test("requires seven draws and rejects unsupported universes", () => {
  assert.throws(() => generateRangeFrequencyPlays(Array.from({ length: 6 }, (_, i) => makeDraw(i + 1))), /7 sorteos/);
  assert.throws(() => generateRangeFrequencyPlays(Array.from({ length: 7 }, (_, i) => makeDraw(i + 1, 81))), /universo/);
});
