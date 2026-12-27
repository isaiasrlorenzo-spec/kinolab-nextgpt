function isValidIsoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Returns an immutable chronological training snapshot strictly before the
 * target draw date. The target result and every later result are excluded.
 */
export function getTrainingDrawsBefore(draws, targetDate) {
  if (!isValidIsoDate(targetDate)) {
    throw new Error("La fecha objetivo debe tener el formato YYYY-MM-DD.");
  }
  return [...(draws || [])]
    .filter(draw => isValidIsoDate(draw?.date) && draw.date < targetDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Snapshot for a future prediction: includes the latest known draw as the
 * base, but never includes records dated after that base date.
 */
export function getDrawsThroughDate(draws, baseDate) {
  if (!isValidIsoDate(baseDate)) {
    throw new Error("La fecha base debe tener el formato YYYY-MM-DD.");
  }
  return [...(draws || [])]
    .filter(draw => isValidIsoDate(draw?.date) && draw.date <= baseDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}
