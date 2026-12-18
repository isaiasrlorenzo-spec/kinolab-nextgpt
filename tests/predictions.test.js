import test from "node:test";
import assert from "node:assert/strict";
import { incorporateDraws } from "../src/predictions.js";

const draw = (date, numbers = [1, 2, 3]) => ({ date, universe: 84, numbers });
const prediction = (id, baseDrawDate, status = "pending") => ({
  id,
  status,
  baseDrawDate,
  plays: [
    { title: "Estrategia A", numbers: [1, 4, 5] },
    { title: "Estrategia B", numbers: [2, 3, 6] }
  ]
});

test("evaluates a pending prediction against the first new draw after its base date", () => {
  const state = { draws: [draw("2026-12-01")], predictions: [prediction("p1", "2026-12-01")] };
  const next = incorporateDraws(state, [draw("2026-12-03", [1, 2, 8]), draw("2026-12-02", [1, 3, 7])]);
  assert.equal(next.predictions[0].status, "evaluated");
  assert.equal(next.predictions[0].targetDrawDate, "2026-12-02");
  assert.deepEqual(next.predictions[0].hitsByStrategy, { "Estrategia A": 1, "Estrategia B": 1 });
  assert.deepEqual(next.draws.map(item => item.date), ["2026-12-01", "2026-12-02", "2026-12-03"]);
});

test("does not evaluate against a result on or before the prediction base date", () => {
  const state = { draws: [], predictions: [prediction("p1", "2026-12-02")] };
  const next = incorporateDraws(state, [draw("2026-12-01"), draw("2026-12-02")]);
  assert.equal(next.predictions[0].status, "pending");
});

test("keeps a prediction pending when no new draw follows its base date", () => {
  const state = { draws: [draw("2026-12-01")], predictions: [prediction("p1", "2026-12-01")] };
  const next = incorporateDraws(state, [draw("2026-12-01")]);
  assert.equal(next.predictions[0].status, "pending");
  assert.equal(next.draws.length, 1);
});

test("does not duplicate a draw or reevaluate an already evaluated prediction", () => {
  const evaluated = { ...prediction("p1", "2026-12-01", "evaluated"), targetDrawDate: "2026-12-02", hitsByStrategy: { "Estrategia A": 1 } };
  const state = { draws: [draw("2026-12-02")], predictions: [evaluated] };
  const next = incorporateDraws(state, [draw("2026-12-02", [9, 10, 11])]);
  assert.equal(next.draws.length, 1);
  assert.deepEqual(next.predictions[0], evaluated);
});

test("one newly incorporated result resolves each eligible pending prediction only once", () => {
  const state = {
    draws: [draw("2026-12-01")],
    predictions: [prediction("p1", "2026-12-01"), prediction("p2", "2026-12-01")]
  };
  const next = incorporateDraws(state, [draw("2026-12-02", [1, 2, 8])]);
  assert.deepEqual(next.predictions.map(item => item.targetDrawDate), ["2026-12-02", "2026-12-02"]);
  assert.ok(next.predictions.every(item => item.status === "evaluated"));
});

test("does not mutate the original state", () => {
  const state = { draws: [draw("2026-12-01")], predictions: [prediction("p1", "2026-12-01")] };
  const next = incorporateDraws(state, [draw("2026-12-02")]);
  assert.equal(state.draws.length, 1);
  assert.equal(state.predictions[0].status, "pending");
  assert.equal(next.draws.length, 2);
});
