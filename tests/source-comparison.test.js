import test from "node:test";
import assert from "node:assert/strict";
import { compareExternalDraws } from "../src/source-comparison.js";

const numbers = [3, 6, 12, 18, 21, 22, 31, 33, 37, 48, 53, 54, 55, 56, 64, 68, 72, 73, 75, 76];
const pair = (a = numbers, b = numbers, dateA = "2026-12-20", dateB = dateA) => [
  { source: "loteriasHoy", date: dateA, numbers: a },
  { source: "laBanca", date: dateB, numbers: b }
];

test("two external sources matching date and 20 numbers become review-ready only", () => {
  const result = compareExternalDraws(pair(), { universeMax: 84 });
  assert.equal(result.status, "matched");
  assert.equal(result.matched, true);
  assert.equal(result.importAllowed, false);
  assert.equal(result.numbers.length, 20);
});

test("a date mismatch is held and never imported", () => {
  const result = compareExternalDraws(pair(numbers, numbers, "2026-12-20", "2026-12-19"), { universeMax: 84 });
  assert.equal(result.status, "date-conflict");
  assert.equal(result.importAllowed, false);
});

test("a number mismatch is held and never imported", () => {
  const changed = [...numbers.slice(0, 19), 84];
  const result = compareExternalDraws(pair(numbers, changed), { universeMax: 84 });
  assert.equal(result.status, "number-conflict");
  assert.equal(result.importAllowed, false);
});

test("invalid records are rejected for count, duplicates, and universe", () => {
  assert.equal(compareExternalDraws(pair(numbers.slice(1)), { universeMax: 84 }).status, "invalid-record");
  assert.equal(compareExternalDraws(pair([...numbers.slice(0, 19), 75]), { universeMax: 84 }).status, "invalid-record");
  assert.equal(compareExternalDraws(pair([...numbers.slice(0, 19), 85]), { universeMax: 84 }).status, "invalid-record");
});

test("missing source or invalid universe configuration is rejected", () => {
  assert.equal(compareExternalDraws([{ source: "loteriasHoy", date: "2026-12-20", numbers }], { universeMax: 84 }).status, "incomplete");
  assert.equal(compareExternalDraws(pair(), {}).status, "invalid-config");
});
