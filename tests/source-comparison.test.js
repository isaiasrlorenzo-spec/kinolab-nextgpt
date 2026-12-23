import test from "node:test";
import assert from "node:assert/strict";
import {
  compareExternalDraws,
  compareExternalHistories,
  parseConectateHtml,
  parseLaBancaHtml
} from "../src/source-comparison.js";

const numbers = [13,15,18,29,31,32,43,44,50,51,54,56,58,60,68,75,77,79,81,83];
const pair = (a = numbers, b = numbers, dateA = "2026-12-22", dateB = dateA) => [
  { source: "conectate", date: dateA, numbers: a },
  { source: "laBanca", date: dateB, numbers: b }
];
const conectateRow = (dateText = "martes 22 diciembre 2026", values = numbers) =>
  '<section class="draw-result"><div class="draw-date">' + dateText + '</div><div class="draw-numbers">' +
  values.map(n => '<span class="ball">' + String(n).padStart(2,"0") + '</span>').join("") +
  '</div></section>';

test("two external sources matching date and 20 numbers remain pending review", () => {
  const result = compareExternalDraws(pair(), { universeMax: 84 });
  assert.equal(result.status, "matched-pending-review");
  assert.equal(result.matched, true);
  assert.equal(result.importAllowed, false);
  assert.equal(result.numbers.length, 20);
});

test("date and number mismatches are held", () => {
  assert.equal(compareExternalDraws(pair(numbers, numbers, "2026-12-22", "2026-12-21"), { universeMax: 84 }).status, "date-conflict");
  const changed = [...numbers.slice(0, 19), 84];
  assert.equal(compareExternalDraws(pair(numbers, changed), { universeMax: 84 }).status, "number-conflict");
});

test("invalid records are rejected for count, duplicates, invalid date, and universe", () => {
  assert.equal(compareExternalDraws(pair(numbers.slice(1)), { universeMax: 84 }).status, "invalid-record");
  assert.equal(compareExternalDraws(pair([...numbers.slice(0, 19), 75]), { universeMax: 84 }).status, "invalid-record");
  assert.equal(compareExternalDraws(pair([...numbers.slice(0, 19), 85]), { universeMax: 84 }).status, "invalid-record");
  assert.equal(compareExternalDraws(pair(numbers, numbers, "2026-13-40"), { universeMax: 84 }).status, "invalid-record");
});

test("missing sources and invalid configuration are rejected", () => {
  assert.equal(compareExternalDraws([{ source: "conectate", date: "2026-12-22", numbers }], { universeMax: 84 }).status, "incomplete");
  assert.equal(compareExternalDraws(pair(), {}).status, "invalid-config");
});

test("source-specific parsers extract dated draw rows and exactly 20 values", () => {
  const lb = '<a class="row" href="/loterias/leidsa/super-kino-tv/2026-12-22/"><div class="minis">' +
    numbers.map(n => '<span class="mini">' + n + '</span>').join("") +
    '</div></a>';
  assert.deepEqual(parseConectateHtml(conectateRow())[0], { source: "conectate", date: "2026-12-22", numbers });
  assert.deepEqual(parseLaBancaHtml(lb)[0], { source: "laBanca", date: "2026-12-22", numbers });
});

test("history comparison reports matching dates but never enables import", () => {
  const lb = '<a class="row" href="/2026-12-22/"><div class="minis">' +
    numbers.map(n => '<span class="mini">' + n + '</span>').join("") + '</div></a>';
  const result = compareExternalHistories(conectateRow(), lb, { universeMax: 84 });
  assert.deepEqual(result.matchedDates, ["2026-12-22"]);
  assert.equal(result.importAllowed, false);
});
