const SOURCES = ["loteriasHoy", "laBanca"];

/**
 * Compara dos registros ya extraídos de fuentes externas.
 * La función no asigna fechas, no corrige números y nunca autoriza importar.
 */
export function compareExternalDraws(records, { universeMax } = {}) {
  if (!Number.isInteger(universeMax) || universeMax < 20 || universeMax > 84) {
    return { status: "invalid-config", matched: false, importAllowed: false, reason: "universeMax debe ser un entero entre 20 y 84." };
  }

  if (!Array.isArray(records)) {
    return { status: "invalid-input", matched: false, importAllowed: false, reason: "Se esperaba una lista de registros." };
  }

  const bySource = new Map(records.map(record => [record?.source, record]));
  if (SOURCES.some(source => !bySource.has(source))) {
    return { status: "incomplete", matched: false, importAllowed: false, reason: "Se requieren registros de Loterías Hoy y La Banca." };
  }

  const [a, b] = SOURCES.map(source => bySource.get(source));
  const validate = record => {
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(record?.date ?? "")) return "Fecha inválida.";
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
    status: "matched",
    matched: true,
    importAllowed: false,
    date: a.date,
    numbers: left,
    sources: [...SOURCES],
    reason: "Las dos fuentes coinciden; el registro queda listo para revisión, no para importación automática."
  };
}
