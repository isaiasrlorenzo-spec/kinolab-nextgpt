import test from "node:test";
import assert from "node:assert/strict";
import { generateRetrospectiveComparison } from "./src/retrospective.js";
import { analyzeLearning } from "./src/learning.js";
import { generateExperimentalPlays } from "./src/predictor.js";

const makeDraw = (index) => ({
  date: new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10),
  universe: 84,
  numbers: Array.from({ length: 20 }, (_, n) => ((index * 11 + n * 3) % 84) + 1)
});

test("retrospective comparison uses learning configuration trained strictly before target date", () => {
  const prior = Array.from({ length: 60 }, (_, index) => makeDraw(index));
  const target = { date: "2026-03-10", universe: 84, numbers: Array.from({length:20},(_,n)=>n+1) };
  const future = [
    { date: "2026-03-11", universe: 84, numbers: Array.from({length:20},(_,n)=>n+21) },
    { date: "2026-03-12", universe: 84, numbers: Array.from({length:20},(_,n)=>n+41) }
  ];
  const completeStore = [...prior, target, ...future];
  const result = generateRetrospectiveComparison(completeStore, target);
  const expectedLearning = analyzeLearning(prior);
  const expectedPlays = generateExperimentalPlays(prior, target.universe, expectedLearning.config);

  assert.deepEqual(result.trainingDraws.map(item => item.date), prior.map(item => item.date));
  assert.deepEqual(result.learning.config, expectedLearning.config);
  assert.deepEqual(result.plays.map(play => play.numbers), expectedPlays.map(play => play.numbers));
  assert.ok(result.trainingDraws.every(item => item.date < target.date));
});

test("adding target and future draws cannot change retrospective learning or plays", () => {
  const prior = Array.from({ length: 60 }, (_, index) => makeDraw(index));
  const target = { date: "2026-03-10", universe: 84, numbers: Array.from({length:20},(_,n)=>n+1) };
  const future = [
    { date: "2026-03-11", universe: 84, numbers: Array.from({length:20},(_,n)=>n+21) },
    { date: "2026-03-12", universe: 84, numbers: Array.from({length:20},(_,n)=>n+41) }
  ];
  const withFuture = generateRetrospectiveComparison([...prior, target, ...future], target);
  const withoutFuture = generateRetrospectiveComparison(prior, target);

  assert.deepEqual(withFuture.learning.config, withoutFuture.learning.config);
  assert.deepEqual(withFuture.plays.map(play => play.numbers), withoutFuture.plays.map(play => play.numbers));
});
