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

test("the actual retrospective generator is unchanged when target and future draws are already stored", async () => {
  const { generateExperimentalPlays } = await import("./src/predictor.js");
  const earlier = Array.from({ length: 12 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 11, index + 1)).toISOString().slice(0, 10),
    universe: 84,
    numbers: Array.from({ length: 20 }, (_, n) => ((index * 7 + n * 3) % 84) + 1)
  }));
  const draw22 = { date: "2026-12-22", universe: 84, numbers: [13,15,18,29,31,32,43,44,50,51,54,56,58,60,68,75,77,79,81,83] };
  const draw23 = { date: "2026-12-23", universe: 84, numbers: [1,3,10,16,21,23,24,28,31,44,50,65,70,73,75,76,77,79,80,83] };
  const target26 = { date: "2026-12-26", universe: 84, numbers: [1,2,3,4,9,10,11,12,17,28,41,47,49,52,55,56,62,74,78,79] };
  const future27 = draw("2026-12-27");
  const operationalHistory = [...earlier, draw22, draw23, target26, future27];
  const training = getTrainingDrawsBefore(operationalHistory, target26.date);
  const playsWithOperationalHistory = generateExperimentalPlays(training, target26.universe);
  const playsWithOnlyPastHistory = generateExperimentalPlays([...earlier, draw22, draw23], target26.universe);
  assert.deepEqual(playsWithOperationalHistory.map(play => play.numbers), playsWithOnlyPastHistory.map(play => play.numbers));
  assert.deepEqual(training.map(item => item.date).slice(-2), ["2026-12-22", "2026-12-23"]);
  assert.ok(training.every(item => item.date < target26.date));
  assert.equal(operationalHistory.includes(target26), true);
  assert.equal(operationalHistory.includes(future27), true);
  const targetSet = new Set(target26.numbers);
  const hits = playsWithOperationalHistory.map(play => play.numbers.filter(number => targetSet.has(number)).length);
  assert.deepEqual(hits, playsWithOnlyPastHistory.map(play => play.numbers.filter(number => targetSet.has(number)).length));
});


test("real 2025-12-06 to 2026-12-06 history plus 22/23/26 operational results: prediction for 26 excludes 26 and later", async () => {
  const { readFileSync } = await import("node:fs");
  const { generateExperimentalPlays } = await import("./src/predictor.js");
  const historical = JSON.parse(readFileSync(new URL("./data/historico-super-kino-tv-2025-12-06_2026-12-06.json", import.meta.url), "utf8"));
  const automatic = JSON.parse(readFileSync(new URL("./data/automatic-results.json", import.meta.url), "utf8"));
  const draw22 = { date: "2026-12-22", universe: 84, numbers: [13,15,18,29,31,32,43,44,50,51,54,56,58,60,68,75,77,79,81,83] };
  const draw23 = { date: "2026-12-23", universe: 84, numbers: [1,3,10,16,21,23,24,28,31,44,50,65,70,73,75,76,77,79,80,83] };
  const target26 = automatic.draws.find(item => item.date === "2026-12-26");
  assert.ok(target26, "the operational feed must contain the actual 26-Dec draw");
  const operationalByDate = new Map([...historical.draws, ...automatic.draws, draw22, draw23].map(item => [item.date, item]));
  operationalByDate.set(target26.date, target26);
  const future27 = draw("2026-12-27");
  operationalByDate.set(future27.date, future27);
  const operational = [...operationalByDate.values()];
  const training = getTrainingDrawsBefore(operational, "2026-12-26");
  const expectedTraining = [...operationalByDate.values()]
    .filter(item => item.date < "2026-12-26")
    .sort((a, b) => a.date.localeCompare(b.date));
  const actualTraining = [...training].sort((a, b) => a.date.localeCompare(b.date));
  assert.deepEqual(actualTraining.map(item => item.date), expectedTraining.map(item => item.date));
  assert.ok(actualTraining.every(item => item.date < target26.date));
  assert.ok(!actualTraining.some(item => item.date >= "2026-12-26"));
  const predicted = generateExperimentalPlays(actualTraining, target26.universe);
  const predictedWithoutOperationalFuture = generateExperimentalPlays(expectedTraining, target26.universe);
  assert.deepEqual(predicted.map(play => play.numbers), predictedWithoutOperationalFuture.map(play => play.numbers));
  assert.deepEqual(target26.numbers, [1,2,3,4,9,10,11,12,17,28,41,47,49,52,55,56,62,74,78,79]);
});
