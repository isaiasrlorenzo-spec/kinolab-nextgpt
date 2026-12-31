export const STORAGE_KEY = "kinolab_next_mvp_v1";

export function parseNumbers(raw) {
  const tokens = String(raw ?? "").trim().split(/[\s,;|-]+/).filter(Boolean);
  if (tokens.some(token => !/^\d{1,2}$/.test(token))) {
    throw new Error("Usa únicamente números enteros separados por espacios, comas o guiones.");
  }
  return tokens.map(Number);
}

export function validateDraw({ date, universe, numbers }, existingDraws = []) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error("Selecciona una fecha válida.");
  }
  const max = Number(universe);
  if (![80, 84].includes(max)) throw new Error("El universo debe ser 80 u 84.");
  if (!Array.isArray(numbers) || numbers.length !== 20) {
    throw new Error("El sorteo debe contener exactamente 20 números.");
  }
  if (new Set(numbers).size !== 20) throw new Error("Hay números repetidos en el sorteo.");
  if (numbers.some(n => !Number.isInteger(n) || n < 1 || n > max)) {
    throw new Error(`Todos los números deben estar entre 1 y ${max}.`);
  }
  if (existingDraws.some(draw => draw.date === date)) {
    throw new Error("Ya existe un sorteo registrado para esa fecha. Revisa el historial antes de continuar.");
  }
  return true;
}

export function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.draws)) {
      return { schemaVersion: 1, draws: [], calendar: [], predictions: [], rangePredictions: [] };
    }
    return { ...parsed, calendar: Array.isArray(parsed.calendar) ? parsed.calendar : [], predictions: Array.isArray(parsed.predictions) ? parsed.predictions : [], rangePredictions: Array.isArray(parsed.rangePredictions) ? parsed.rangePredictions : [] };
  } catch {
    return { schemaVersion: 1, draws: [], calendar: [], predictions: [], rangePredictions: [] };
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    draws: state.draws,
    calendar: Array.isArray(state.calendar) ? state.calendar : [],
    predictions: Array.isArray(state.predictions) ? state.predictions : [],
    rangePredictions: Array.isArray(state.rangePredictions) ? state.rangePredictions : [],
    learningHistory: Array.isArray(state.learningHistory) ? state.learningHistory : []
  }));
}

export function getUniverseForDate(date, periods = [{ effectiveFrom: "2026-09-15", size: 84 }]) {
  const eligible = periods.filter(period => period.effectiveFrom <= date)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return eligible.length ? Number(eligible[eligible.length - 1].size) : 80;
}