import test from "node:test";
import assert from "node:assert/strict";
import {
  compareExternalDraws,
  compareExternalHistories,
  parseLaBancaHtml,
  parseLoteriasHoyHtml
} from "../src/source-comparison.js";

const numbers = [3, 6, 12, 18, 21, 22, 31, 33, 37, 48, 53, 54, 55, 56, 64, 68, 72, 73, 75, 76];
const pair = (a = numbers, b = numbers, dateA = "2026-12-20", dateB = dateA) => [
  { source: "loteriasHoy", date: dateA, numbers: a },
  { source: "laBanca", date: dateB, numbers: b }
];

test("two external sources matching date and 20 numbers remain pending review", () => {
  const result = compareExternalDraws(pair(), { universeMax: 84 });
  assert.equal(result.status, "matched-pending-review");
  assert.equal(result.matched, true);
  assert.equal(result.importAllowed, false);
  assert.equal(result.numbers.length, 20);
});

test("date and number mismatches are held", () => {
  assert.equal(compareExternalDraws(pair(numbers, numbers, "2026-12-20", "2026-12-19"), { universeMax: 84 }).status, "date-conflict");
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
  assert.equal(compareExternalDraws([{ source: "loteriasHoy", date: "2026-12-20", numbers }], { universeMax: 84 }).status, "incomplete");
  assert.equal(compareExternalDraws(pair(), {}).status, "invalid-config");
});

test("source-specific parsers extract dated draw rows and exactly 20 values", () => {
  const lh = '<div class="whl-history__row"><a class="whl-history__date" href="/2026-12-20/">Dom 20 Dic 2026</a><ol>' +
    numbers.map(n => '<li><span class="whl-ball__n">' + String(n).padStart(2, "0") + '</span></li>').join("") +
    '</ol></div>';
  const lb = '<a class="row" href="/loterias/leidsa/super-kino-tv/2026-12-20/"><div class="minis">' +
    numbers.map(n => '<span class="mini">' + n + '</span>').join("") +
    '</div></a>';
  assert.deepEqual(parseLoteriasHoyHtml(lh)[0], { source: "loteriasHoy", date: "2026-12-20", numbers });
  assert.deepEqual(parseLaBancaHtml(lb)[0], { source: "laBanca", date: "2026-12-20", numbers });
});

test("history comparison reports matching dates but never enables import", () => {
  const lh = '<div class="whl-history__row"><a href="/2026-12-20/">20 Dic</a><ol>' +
    numbers.map(n => '<span class="whl-ball__n">' + n + '</span>').join("") + '</ol></div>';
  const lb = '<a class="row" href="/2026-12-20/"><div class="minis">' +
    numbers.map(n => '<span class="mini">' + n + '</span>').join("") + '</div></a>';
  const result = compareExternalHistories(lh, lb, { universeMax: 84 });
  assert.deepEqual(result.matchedDates, ["2026-12-20"]);
  assert.equal(result.importAllowed, false);
});
