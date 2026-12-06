import { parseNumbers, validateDraw } from "./domain.js";
import { validateCalendarEntry } from "./calendar.js";

/**
 * Valida un respaldo JSON antes de permitir que sus sorteos se incorporen.
 * No escribe en localStorage: la importación es siempre una operación en dos pasos.
 */
export function previewHistoricalImport(payload, existingDraws = [], existingCalendar = []) {
  const issues = [];
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.draws)) {
    return { valid: false, records: [], issues: ["El archivo debe ser JSON y contener una lista 'draws'."], count: 0 };
  }

  const seenDates = new Set();
  const existingDates = new Set(existingDraws.map(draw => draw.date));
  const records = [];
  const calendarRecords = [];
  const seenCalendarDates = new Set();
  const existingCalendarDates = new Set(existingCalendar.map(entry => entry.date));

  payload.draws.forEach((item, index) => {
    const row = index + 1;
    if (!item || typeof item !== "object") {
      issues.push(`Registro ${row}: formato inválido.`);
      return;
    }

    const date = String(item.date ?? "").trim();
    const universe = Number(item.universe);
    let numbers;

    try {
      numbers = Array.isArray(item.numbers)
        ? item.numbers.map(Number)
        : parseNumbers(item.numbers);
    } catch (error) {
      issues.push(`Registro ${row} (${date || "sin fecha"}): ${error.message}`);
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) ||
        new Date(date + "T00:00:00.000Z").toISOString().slice(0, 10) !== date) {
      issues.push(`Registro ${row}: fecha inválida.`);
      return;
    }
    if (seenDates.has(date)) {
      issues.push(`Registro ${row}: la fecha ${date} está repetida dentro del archivo.`);
      return;
    }
    if (existingDates.has(date)) {
      issues.push(`Registro ${row}: ya existe un sorteo local para ${date}; no se sobrescribirá.`);
      return;
    }

    try {
      validateDraw({ date, universe, numbers });
    } catch (error) {
      issues.push(`Registro ${row} (${date}): ${error.message}`);
      return;
    }

    seenDates.add(date);
    records.push({
      date,
      universe,
      numbers: [...numbers].sort((a, b) => a - b),
      source: String(item.source ?? "Importación histórica").slice(0, 160),
      imported: true
    });
  });

  if (payload.calendar !== undefined && !Array.isArray(payload.calendar)) {
    issues.push("La propiedad calendar debe ser una lista de anotaciones.");
  } else {
    (payload.calendar ?? []).forEach((item, index) => {
      const row = index + 1;
      try {
        const entry = validateCalendarEntry(item);
        if (seenCalendarDates.has(entry.date)) {
          issues.push("Calendario " + row + ": fecha repetida dentro del archivo (" + entry.date + ").");
          return;
        }
        if (existingCalendarDates.has(entry.date)) {
          issues.push("Calendario " + row + ": ya existe anotación local para " + entry.date + "; no se sobrescribirá.");
          return;
        }
        if (existingDates.has(entry.date) || seenDates.has(entry.date)) {
          issues.push("Calendario " + row + ": " + entry.date + " también figura como sorteo; revisa la clasificación.");
          return;
        }
        seenCalendarDates.add(entry.date);
        calendarRecords.push(entry);
      } catch (error) {
        issues.push("Calendario " + row + ": " + error.message);
      }
    });
  }
  if (payload.draws.length === 0 && calendarRecords.length === 0) issues.push("El archivo no contiene sorteos ni anotaciones de calendario.");
  return { valid: issues.length === 0, records, calendarRecords, issues, count: records.length, calendarCount: calendarRecords.length };
}
