function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function getTrainingDrawsBefore(draws, targetDate) {
  if (!isValidIsoDate(targetDate)) throw new Error("La fecha objetivo debe tener el formato YYYY-MM-DD.");
  const source = [...(draws || [])];
  if (source.some(draw => !isValidIsoDate(draw?.date))) throw new Error("El histórico contiene una fecha inválida; no se generará una predicción.");
  return source.filter(draw => draw.date < targetDate).sort((a, b) => a.date.localeCompare(b.date));
}

export function getDrawsThroughDate(draws, baseDate) {
  if (!isValidIsoDate(baseDate)) throw new Error("La fecha base debe tener el formato YYYY-MM-DD.");
  const source = [...(draws || [])];
  if (source.some(draw => !isValidIsoDate(draw?.date))) throw new Error("El histórico contiene una fecha inválida; no se generará una predicción.");
  return source.filter(draw => draw.date <= baseDate).sort((a, b) => a.date.localeCompare(b.date));
}