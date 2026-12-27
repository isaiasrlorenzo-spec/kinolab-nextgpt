import test from "node:test";
import assert from "node:assert/strict";
import { getTrainingDrawsBefore, getDrawsThroughDate } from "./src/chronology.js";

const draw = date => ({ date, universe: 84, numbers: [1, 2, 3] });

test("retrospective training excludes the target draw and every future draw", () => {
  const input = [draw("2026-12-26"), draw("2026-12-22"), draw("2026-12-27"), draw("2026-12-23")];
  const before = JSON.stringify(input);
  const training = getTrainingDrawsBefore(input, "2026-12-26");
  assert.deepEqual(training.map(item => item.date), ["2026-12-22", "2026-12-23"]);
  assert.ok(training.every(item => item.date < "2026-12-26"));
  assert.equal(JSON.stringify(input), before);
});

test("future prediction snapshot includes the base date but excludes later records", () => {
  const training = getDrawsThroughDate([draw("2026-12-27"), draw("2026-12-23"), draw("2026-12-26")], "2026-12-26");
  assert.deepEqual(training.map(item => item.date), ["2026-12-23", "2026-12-26"]);
  assert.ok(training.every(item => item.date <= "2026-12-26"));
});

test("invalid target dates are rejected rather than silently weakening the cutoff", () => {
  assert.throws(() => getTrainingDrawsBefore([draw("2026-12-23")], "26/12/2026"));
  assert.throws(() => getDrawsThroughDate([], "2026-02-30"));
});