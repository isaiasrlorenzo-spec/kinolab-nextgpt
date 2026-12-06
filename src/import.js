import { parseNumbers, validateDraw } from "./domain.js";

/**
 * Valida un respaldo JSON antes de permitir que sus sorteos se incorporen.
 * No escribe en localStorage: la importación es siempre una operación en dos pasos.
 */
export function previewHistoricalImport(payload, existingDraws = []) {
  const issues = [];
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.draws)) {
    return { valid: false, records: [], issues: ["El archivo debe ser JSON y contener una lista 'draws'."], count: 0 };
  }

  const seenDates = new Set();
  const existingDates = new Set(existingDraws.map(draw => draw.date));
  const records = [];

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

  if (payload.draws.length === 0) issues.push("El archivo no contiene sorteos.");
  return { valid: issues.length === 0, records, issues, count: records.length };
}
