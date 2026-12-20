import test from "node:test";
import assert from "node:assert/strict";
import { parseNumbers, validateDraw } from "../src/domain.js";

const validNumbers = Array.from({ length: 20 }, (_, i) => i + 1);

test("parses numbers separated by spaces, commas and hyphens", () => {
  assert.deepEqual(parseNumbers("01, 02-03 04"), [1, 2, 3, 4]);
});

test("requires exactly 20 numbers", () => {
  assert.throws(() => validateDraw({ date: "2026-12-06", universe: 84, numbers: [1, 2] }), /exactamente 20/);
});

test("rejects repeated numbers", () => {
  const repeated = [...validNumbers.slice(0, 19), 19];
  assert.throws(() => validateDraw({ date: "2026-12-06", universe: 84, numbers: repeated }), /repetidos/);
});

test("rejects numbers outside the selected universe", () => {
  const outside = [...validNumbers.slice(0, 19), 81];
  assert.throws(() => validateDraw({ date: "2026-12-06", universe: 80, numbers: outside }), /entre 1 y 80/);
});

test("rejects duplicate draw dates", () => {
  const draw = { date: "2026-12-06", universe: 84, numbers: validNumbers };
  assert.throws(() => validateDraw(draw, [draw]), /Ya existe un sorteo/);
});

test("accepts a complete valid draw", () => {
  assert.equal(validateDraw({ date: "2026-12-06", universe: 84, numbers: validNumbers }), true);
});
import { previewHistoricalImport } from "../src/import.js";

test("previews a valid historical JSON without writing it", () => {
  const preview = previewHistoricalImport({
    app: "KinoLab Next",
    draws: [{ date: "2026-12-05", universe: 84, numbers: validNumbers }]
  });
  assert.equal(preview.valid, true);
  assert.equal(preview.count, 1);
  assert.equal(preview.records[0].imported, true);
});

test("rejects duplicate dates inside an import file", () => {
  const draw = { date: "2026-12-05", universe: 84, numbers: validNumbers };
  const preview = previewHistoricalImport({ draws: [draw, draw] });
  assert.equal(preview.valid, false);
  assert.match(preview.issues.join(" "), /repetida dentro del archivo/);
});

test("blocks dates that already exist locally instead of overwriting", () => {
  const draw = { date: "2026-12-05", universe: 84, numbers: validNumbers };
  const preview = previewHistoricalImport({ draws: [draw] }, [draw]);
  assert.equal(preview.valid, false);
  assert.match(preview.issues.join(" "), /no se sobrescribirá/);
});

test("rejects a historical record with an invalid date or incomplete numbers", () => {
  const preview = previewHistoricalImport({
    draws: [{ date: "2026-02-30", universe: 84, numbers: validNumbers.slice(0, 19) }]
  });
  assert.equal(preview.valid, false);
  assert.ok(preview.issues.length > 0);
});

test("rejects an import file without a draws array", () => {
  const preview = previewHistoricalImport({ results: [] });
  assert.equal(preview.valid, false);
});


import { CALENDAR_STATUSES, validateCalendarEntry } from "../src/calendar.js";

test("keeps an assumed no-draw date explicitly provisional", () => {
  const entry = validateCalendarEntry({
    date: "2025-12-24",
    status: CALENDAR_STATUSES.NO_DRAW_ASSUMED,
    note: "No se localizó resultado; se asume sin sorteo para este experimento."
  });
  assert.equal(entry.provisional, true);
  assert.equal(entry.status, "no_draw_assumed");
});

test("does not allow an assumed no-draw date without an explanatory note", () => {
  assert.throws(() => validateCalendarEntry({
    date: "2025-12-24",
    status: CALENDAR_STATUSES.NO_DRAW_ASSUMED
  }), /nota/);
});

test("requires a source for confirmed suspensions", () => {
  assert.throws(() => validateCalendarEntry({
    date: "2025-12-25",
    status: CALENDAR_STATUSES.SUSPENSION_CONFIRMED
  }), /fuente/);
});

test("accepts a confirmed suspension when its source is recorded", () => {
  const entry = validateCalendarEntry({
    date: "2025-12-25",
    status: CALENDAR_STATUSES.SUSPENSION_CONFIRMED,
    source: "Registro consultado del calendario de resultados"
  });
  assert.equal(entry.provisional, false);
});

test("rejects unknown calendar statuses", () => {
  assert.throws(() => validateCalendarEntry({
    date: "2025-12-26",
    status: "probably_no_draw"
  }), /no está reconocido/);
});

test("rejects impossible calendar dates", () => {
  assert.throws(() => validateCalendarEntry({
    date: "2026-02-30",
    status: CALENDAR_STATUSES.NO_DRAW_ASSUMED,
    note: "Prueba de fecha imposible."
  }), /fecha.*válida/);
});

test("restores calendar annotations from a JSON backup and preserves provisional status", () => {
  const preview = previewHistoricalImport({
    draws: [],
    calendar: [{ date: "2025-12-24", status: "no_draw_assumed", note: "Ausencia asumida provisionalmente." }]
  });
  assert.equal(preview.valid, true);
  assert.equal(preview.count, 0);
  assert.equal(preview.calendarCount, 1);
  assert.equal(preview.calendarRecords[0].provisional, true);
});

test("rejects calendar dates already present locally", () => {
  const entry = { date: "2025-12-24", status: "no_draw_assumed", note: "Provisional." };
  const preview = previewHistoricalImport({ draws: [], calendar: [entry] }, [], [entry]);
  assert.equal(preview.valid, false);
  assert.match(preview.issues.join(" "), /no se sobrescribirá/);
});

test("rejects malformed calendar data instead of silently ignoring it", () => {
  const preview = previewHistoricalImport({ draws: [], calendar: "incorrecto" });
  assert.equal(preview.valid, false);
  assert.match(preview.issues.join(" "), /debe ser una lista/);
});

test("rejects a calendar annotation that conflicts with a draw on the same date", () => {
  const draw = { date: "2025-12-24", universe: 84, numbers: validNumbers };
  const entry = { date: "2025-12-24", status: "no_draw_assumed", note: "Provisional." };
  const preview = previewHistoricalImport({ draws: [draw], calendar: [entry] });
  assert.equal(preview.valid, false);
  assert.match(preview.issues.join(" "), /también figura como sorteo/);
});

import { readFileSync } from "node:fs";

test("provisional calendar package can be previewed by the historical importer", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/calendario-ausencias-provisionales-2025-2026.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 0);
  assert.equal(preview.calendarCount, 8);
  assert.ok(preview.calendarRecords.every((entry) => entry.provisional === true));
});


test("staged Dec 2025–Jan 2026 history contains 53 in-period draws for review", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-staging-2025-12_2026-01.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 53);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2025-12")).length, 23);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2026-01")).length, 30);
  assert.ok(preview.records.every((draw) => draw.source.includes("RDLotto")));
  assert.ok(preview.records.every((draw) => draw.date >= "2025-12-06" && draw.date <= "2026-01-31"));
});


test("consolidated history preserves per-draw secondary verification metadata", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-super-kino-tv-2025-12_2026-01.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 53);
  assert.equal(preview.records.filter((draw) => draw.verification?.status === "secondary_match").length, 4);
  assert.equal(preview.records.filter((draw) => draw.verification?.status === "primary_only_pending_secondary").length, 49);
  assert.ok(preview.records.find((draw) => draw.date === "2025-12-08").verification.secondarySource.url.includes("diariolibre.com"));
  assert.ok(preview.records.every((draw) => draw.date >= "2025-12-06" && draw.date <= "2026-01-31"));
});


test("annual historical coverage control targets 358 draws and tracks all collected records", () => {
  const control = JSON.parse(readFileSync(new URL("../data/control-cobertura-historica-2025-12-06_2026-12-06.json", import.meta.url), "utf8"));
  assert.equal(control.calendarDays, 366);
  assert.equal(control.assumedNoDrawDates.length, 8);
  assert.equal(control.expectedDraws, 358);
  assert.equal(control.collectedDraws, 358);
  assert.equal(control.remainingExpectedDraws, 0);
  assert.equal(control.status, "complete_primary_source_pending_secondary_verification");
  assert.equal(control.coverageComplete, true);
  assert.equal(control.calendarEntries, 8);
  assert.equal(control.secondaryMatches, 4);
  assert.equal(control.pendingSecondary, 354);
  assert.equal(control.monthTargets.reduce((sum, month) => sum + month.collectedDraws, 0), 358);
  assert.equal(control.monthTargets.reduce((sum, month) => sum + month.expectedDraws, 0), 358);
});


test("February–March 2026 staging package contains 59 valid RDLotto draws", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-staging-2026-02_2026-03.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 59);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2026-02")).length, 28);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2026-03")).length, 31);
  assert.ok(preview.records.every((draw) => draw.universe === 80 && draw.source.includes("RDLotto")));
});

test("April 2026 staging package contains 28 valid RDLotto draws", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-staging-2026-04.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 28);
  assert.ok(preview.records.every((draw) => draw.universe === 80 && draw.source.includes("RDLotto")));
});

test("May–June 2026 staging package contains 61 valid RDLotto draws", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-staging-2026-05_2026-06.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 61);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2026-05")).length, 31);
  assert.equal(preview.records.filter((draw) => draw.date.startsWith("2026-06")).length, 30);
  assert.ok(preview.records.every((draw) => draw.universe === 80 && draw.source.includes("RDLotto")));
});


test("July–September 2026 staging package contains 90 valid draws and applies the 80/84 universe boundary", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-staging-2026-07_2026-09.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 90);
  assert.equal(preview.records.filter((draw) => draw.universe === 80).length, 74);
  assert.equal(preview.records.filter((draw) => draw.universe === 84).length, 16);
  assert.ok(preview.records.every((draw) => draw.source.includes("RDLotto")));
});


test("complete annual history contains exactly 358 draws and eight provisional no-draw calendar entries", () => {
  const payload = JSON.parse(readFileSync(new URL("../data/historico-super-kino-tv-2025-12-06_2026-12-06.json", import.meta.url), "utf8"));
  const preview = previewHistoricalImport(payload);
  assert.equal(preview.valid, true, preview.issues.join(" "));
  assert.equal(preview.count, 358);
  assert.equal(preview.calendarCount, 8);
  assert.equal(preview.records.filter((draw) => draw.verification?.status === "secondary_match").length, 4);
  assert.equal(preview.records.filter((draw) => draw.verification?.status === "primary_only_pending_secondary").length, 354);
  assert.deepEqual(preview.verificationSummary, {
    secondaryMatch: 4,
    primaryOnlyPendingSecondary: 354,
    discrepancies: 0,
    unclassified: 0
  });
  assert.ok(preview.records.every((draw) => draw.date >= "2025-12-06" && draw.date <= "2026-12-06"));
  assert.ok(preview.calendarRecords.every((entry) => entry.status === "no_draw_assumed" && entry.provisional));
  assert.equal(new Set(preview.records.map((draw) => draw.date)).size, 358);
  assert.equal(preview.records.filter((draw) => draw.universe === 80).length, 275);
  assert.equal(preview.records.filter((draw) => draw.universe === 84).length, 83);
  const noDrawDates = new Set(preview.calendarRecords.map((entry) => entry.date));
  const expectedDates = [];
  for (let time = Date.parse("2025-12-06T00:00:00.000Z"); time <= Date.parse("2026-12-06T00:00:00.000Z"); time += 86400000) {
    const date = new Date(time).toISOString().slice(0, 10);
    if (!noDrawDates.has(date)) expectedDates.push(date);
  }
  assert.deepEqual(preview.records.map((draw) => draw.date).sort(), expectedDates.sort());
});
