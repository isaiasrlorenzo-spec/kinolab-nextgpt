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
