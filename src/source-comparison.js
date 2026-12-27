const SOURCES = ["loteriasHoy", "laBanca"];

function validDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
}

function extractNumbers(fragment, pattern) {
  return [...fragment.matchAll(pattern)].map(match => Number(match[1]));
}

export function parseLoteriasHoyHtml(html) {
  const records = [];
  const rows = html.matchAll(/<div class="whl-history__row">([\s\S]*?)<\/ol>\s*<\/div>/gi);
  for (const row of rows) {
    const fragment = row[1];
    const date = fragment.match(/href="[^"]*\/(\d{4}-\d{2}-\d{2})\/"/i)?.[1];
    const numbers = extractNumbers(fragment, /<span class="whl-ball__n">(\d{1,2})<\/span>/gi);
    if (date && numbers.length) records.push({ source: "loteriasHoy", date, numbers });
  }
  return records;
}

export function parseLaBancaHtml(html) {
  const records = [];
  const rows = html.matchAll(/<a class="row" href="[^"]*\/(\d{4}-\d{2}-\d{2})\/">([\s\S]*?)<\/a>/gi);
  for (const row of rows) {
    const date = row[1];
    const numbers = extractNumbers(row[2], /<span class="mini">(\d{1,2})<\/span>/gi);
    if (numbers.length) records.push({ source: "laBanca", date, numbers });
  }
  return records;
}

/**
 * Compara dos registros ya extraídos de fuentes externas.
 * Nunca corrige fechas ni autoriza importar.
 */
export function compareExternalDraws(records, { universeMax } = {}) {
  if (!Number.isInteger(universeMax) || universeMax < 20 || universeMax > 84) {
    return { status: "invalid-config", matched: false, importAllowed: false, reason: "universeMax debe ser un entero entre 20 y 84." };
  }
  if (!Array.isArray(records)) {
    return { status: "invalid-input", matched: false, importAllowed: false, reason: "Se esperaba una lista de registros." };
  }
  if (records.length !== 2) {
    return { status: "incomplete", matched: false, importAllowed: false, reason: "Se requieren exactamente dos registros, uno por fuente." };
  }

  const bySource = new Map(records.map(record => [record?.source, record]));
  if (SOURCES.some(source => !bySource.has(source)) || bySource.size !== 2) {
    return { status: "incomplete", matched: false, importAllowed: false, reason: "Se requieren registros únicos de Loterías Hoy y La Banca." };
  }

  const [a, b] = SOURCES.map(source => bySource.get(source));
  const validate = record => {
    if (!validDate(record?.date)) return "Fecha inválida.";
    if (!Array.isArray(record?.numbers) || record.numbers.length !== 20) return "El sorteo debe contener exactamente 20 números.";
    if (record.numbers.some(n => !Number.isInteger(n) || n < 1 || n > universeMax)) return "Hay números fuera del universo permitido.";
    if (new Set(record.numbers).size !== 20) return "Hay números duplicados.";
    return null;
  };

  const invalid = [a, b].map(validate);
  if (invalid.some(Boolean)) {
    return { status: "invalid-record", matched: false, importAllowed: false, reason: invalid.filter(Boolean).join(" ") };
  }
  if (a.date !== b.date) {
    return { status: "date-conflict", matched: false, importAllowed: false, dates: { loteriasHoy: a.date, laBanca: b.date }, reason: "Las fuentes no asignan el resultado a la misma fecha." };
  }

  const left = [...a.numbers].sort((x, y) => x - y);
  const right = [...b.numbers].sort((x, y) => x - y);
  const sameNumbers = left.every((number, index) => number === right[index]);
  if (!sameNumbers) {
    return { status: "number-conflict", matched: false, importAllowed: false, date: a.date, reason: "Las fuentes discrepan en uno o más números." };
  }
  return {
    status: "matched-pending-review",
    matched: true,
    importAllowed: false,
    date: a.date,
    numbers: left,
    sources: [...SOURCES],
    reason: "Las dos fuentes coinciden; la fecha y la procedencia aún requieren revisión. No se importa automáticamente."
  };
}

export function compareExternalHistories(loteriasHoyHtml, laBancaHtml, { universeMax } = {}) {
  const left = parseLoteriasHoyHtml(loteriasHoyHtml);
  const right = parseLaBancaHtml(laBancaHtml);
  const rightByDate = new Map(right.map(record => [record.date, record]));
  const leftByDate = new Map(left.map(record => [record.date, record]));
  const overlapDates = [...leftByDate.keys()].filter(date => rightByDate.has(date)).sort();
  const comparisons = overlapDates.map(date => compareExternalDraws(
    [leftByDate.get(date), rightByDate.get(date)],
    { universeMax }
  ));
  return {
    loteriasHoyRecords: left.length,
    laBancaRecords: right.length,
    overlapDates,
    matchedDates: comparisons.filter(item => item.status === "matched-pending-review").map(item => item.date),
    conflictDates: comparisons.filter(item => item.status !== "matched-pending-review").map(item => ({ date: item.date, status: item.status, reason: item.reason })),
    importAllowed: false
  };
}
