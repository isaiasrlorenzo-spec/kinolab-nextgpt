import test from "node:test";
import assert from "node:assert/strict";
import { generateRangeFrequencyPlays } from "../src/range-predictor.js";

const makeDraw = (day, universe = 84, numbers = []) => ({
  date: "2026-12-" + String(day).padStart(2, "0"), universe, numbers
});

test("generates ten numbers per range from only the latest seven draws, displayed ascending", () => {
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
  for (const play of plays) assert.deepEqual(play.numbers, [...play.numbers].sort((a, b) => a - b));
});

test("selects by seven-draw frequency but displays the selected numbers ascending", () => {
  const draws = Array.from({ length: 7 }, (_, index) => makeDraw(index + 1, 84, [
    39, 12, 7, 35, 22, 3, 18, 29, 31, 40,
    45, 51, 63, 72, 84, 48, 57, 66, 75, 80
  ]));
  const plays = generateRangeFrequencyPlays(draws, 84);
  assert.deepEqual(plays[0].numbers, [3, 7, 12, 18, 22, 29, 31, 35, 39, 40]);
  assert.deepEqual(plays[1].numbers, [45, 48, 51, 57, 63, 66, 72, 75, 80, 84]);
});

test("limits the upper range to 80 when the active universe is 80", () => {
  const draws = Array.from({ length: 7 }, (_, index) => makeDraw(index + 1, 80,
    Array.from({ length: 20 }, (_, n) => ((index + n) % 80) + 1)));
  const plays = generateRangeFrequencyPlays(draws, 80);
  assert.ok(plays[1].numbers.every(number => number >= 41 && number <= 80));
  assert.equal(plays[1].numbers.length, 10);
  assert.deepEqual(plays[1].numbers, [...plays[1].numbers].sort((a, b) => a - b));
});

test("requires seven draws and rejects unsupported universes", () => {
  assert.throws(() => generateRangeFrequencyPlays(Array.from({ length: 6 }, (_, i) => makeDraw(i + 1))), /7 sorteos/);
  assert.throws(() => generateRangeFrequencyPlays(Array.from({ length: 7 }, (_, i) => makeDraw(i + 1, 81))), /universo/);
});
