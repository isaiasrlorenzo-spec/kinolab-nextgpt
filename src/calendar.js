export const CALENDAR_STATUSES = Object.freeze({
  DRAW_RECORDED: "draw_recorded",
  SUSPENSION_CONFIRMED: "suspension_confirmed",
  NO_DRAW_ASSUMED: "no_draw_assumed",
  RESULT_PENDING: "result_pending",
  INVESTIGATION_PENDING: "investigation_pending",
  DISCREPANCY: "discrepancy"
});

const VALID_STATUSES = new Set(Object.values(CALENDAR_STATUSES));

/**
 * Valida una anotación del calendario. Una ausencia asumida nunca equivale
 * a una suspensión confirmada y debe conservar su justificación.
 */
export function validateCalendarEntry(entry) {
  if (!entry || typeof entry !== "object") {
    throw new Error("La anotación del calendario debe ser un objeto.");
  }
  const { date, status, note = "", source = "" } = entry;
  const parsedDate = new Date(String(date ?? "") + "T00:00:00.000Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? "")) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error("La fecha del calendario no es válida.");
  }
  if (!VALID_STATUSES.has(status)) {
    throw new Error("El estado del calendario no está reconocido.");
  }
  if (status === CALENDAR_STATUSES.NO_DRAW_ASSUMED && !String(note).trim()) {
    throw new Error("Un día sin sorteo asumido requiere una nota que explique que es una decisión provisional.");
  }
  if (status === CALENDAR_STATUSES.SUSPENSION_CONFIRMED && !String(source).trim()) {
    throw new Error("Una suspensión confirmada requiere indicar la fuente de verificación.");
  }
  return {
    date,
    status,
    note: String(note).trim(),
    source: String(source).trim(),
    provisional: status === CALENDAR_STATUSES.NO_DRAW_ASSUMED
  };
}
