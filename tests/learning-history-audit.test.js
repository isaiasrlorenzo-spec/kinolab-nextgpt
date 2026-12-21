import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyzeLearning, BASE_LEARNING_CONFIG } from "../src/learning.js";

const historyUrl = new URL("../data/historico-super-kino-tv-2025-12-06_2026-12-06.json", import.meta.url);
const history = JSON.parse(readFileSync(historyUrl, "utf8"));
const draws = history.draws;

test("audits the real annual history through the learning algorithm without changing it", t => {
  assert.equal(history.drawCount, 358);
  assert.equal(draws.length, 358);
  assert.equal(new Set(draws.map(draw => draw.date)).size, 358);
  assert.equal(draws[0].date, "2025-12-06");
  assert.equal(draws.at(-1).date, "2026-12-06");
  assert.ok(draws.every(draw =>
    Array.isArray(draw.numbers) &&
    draw.numbers.length === 20 &&
    new Set(draw.numbers).size === 20 &&
    [80, 84].includes(Number(draw.universe))
  ));

  const before = JSON.stringify(draws);
  const report = analyzeLearning(draws);

  assert.equal(JSON.stringify(draws), before, "learning must not mutate the annual history");
  assert.equal(report.evaluatedDraws, 346);
  assert.equal(report.tuningDraws, 242);
  assert.equal(report.validationDraws, 104);
  assert.equal(report.wins + report.ties + report.losses, 104);
  assert.ok(["baseline", "adjusted"].includes(report.status));

  if (report.status === "baseline") {
    assert.deepEqual(report.config, BASE_LEARNING_CONFIG);
  } else {
    assert.ok(report.delta >= 0.10);
    assert.ok(report.wins > report.losses);
  }

  t.diagnostic("REAL_HISTORY_LEARNING_AUDIT " + JSON.stringify({
    draws: draws.length,
    evaluatedDraws: report.evaluatedDraws,
    tuningDraws: report.tuningDraws,
    validationDraws: report.validationDraws,
    status: report.status,
    baselineAverage: report.baselineAverage,
    candidateAverage: report.candidateAverage,
    delta: report.delta,
    wins: report.wins,
    ties: report.ties,
    losses: report.losses,
    proposedChange: report.proposedChange,
    appliedConfig: report.config
  }));
});
