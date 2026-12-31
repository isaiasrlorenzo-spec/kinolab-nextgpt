import test from "node:test";
import assert from "node:assert/strict";
import { incorporateDraws } from "../src/predictions.js";

const draw = (date, numbers = [1, 2, 3]) => ({ date, universe: 84, numbers });

test("evaluates range predictions separately without changing main predictions", () => {
  const main = { id: "main", status: "pending", baseDrawDate: "2026-12-01", plays: [{ title: "Modelo principal", numbers: [1, 4] }] };
  const range = { id: "range", status: "pending", baseDrawDate: "2026-12-01", plays: [{ title: "Rango 1–40", numbers: [1, 5] }, { title: "Rango 41–84", numbers: [44, 45] }] };
  const state = { draws: [draw("2026-12-01")], predictions: [main], rangePredictions: [range] };
  const next = incorporateDraws(state, [draw("2026-12-02", [1, 44, 50])]);
  assert.equal(next.predictions[0].status, "evaluated");
  assert.equal(next.predictions[0].hitsByStrategy["Modelo principal"], 1);
  assert.equal(next.rangePredictions[0].status, "evaluated");
  assert.deepEqual(next.rangePredictions[0].hitsByRange, { "Rango 1–40": 1, "Rango 41–84": 1 });
  assert.equal(state.rangePredictions[0].status, "pending");
});
