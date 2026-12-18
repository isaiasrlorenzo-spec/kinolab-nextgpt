function scoreNumbers(draws, universe, mode) {
  const scores = Array.from({ length: universe }, (_, i) => ({ number: i + 1, frequency: 0, lastSeen: Infinity }));
  const recent = draws.slice(-Math.min(draws.length, mode.window));
  const total = recent.length;
  recent.forEach((draw, index) => {
    const age = total - 1 - index;
    for (const value of draw.numbers) {
      const item = scores[value - 1];
      item.frequency += mode.recency ? (1 / (1 + age * 0.12)) : 1;
      item.lastSeen = Math.min(item.lastSeen, age);
    }
  });
  for (const item of scores) {
    const recencyScore = item.lastSeen === Infinity ? 0 : 1 / (1 + item.lastSeen);
    item.score = item.frequency * mode.frequencyWeight + recencyScore * mode.recencyWeight;
  }
  return scores;
}

function chooseDiverse(scores, count, offset = 0) {
  const ranked = [...scores].sort((a, b) => b.score - a.score || a.number - b.number);
  const selected = [];
  const pool = ranked.slice(0, Math.min(ranked.length, count * 3 + offset));
  while (selected.length < count && pool.length) {
    let bestIndex = 0;
    let bestValue = -Infinity;
    pool.forEach((candidate, index) => {
      const distance = selected.length
        ? Math.min(...selected.map(n => Math.abs(n - candidate.number)))
        : 0;
      const diversity = selected.length ? Math.min(distance, 12) * 0.025 : 0;
      const value = candidate.score + diversity - (index < offset ? 0.00001 : 0);
      if (value > bestValue) { bestValue = value; bestIndex = index; }
    });
    selected.push(pool.splice(bestIndex, 1)[0].number);
  }
  return selected.sort((a, b) => a - b);
}

export function generateExperimentalPlays(draws, targetUniverse = null, adaptiveConfig = null) {
  if (!Array.isArray(draws) || draws.length < 12) {
    throw new Error("Se necesitan al menos 12 sorteos válidos para generar el primer experimento.");
  }
  const ordered = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  const universe = Number(targetUniverse ?? ordered.at(-1).universe);
  if (![80, 84].includes(universe)) throw new Error("No se pudo determinar el universo del sorteo más reciente.");
  const modes = [
    { title: "Frecuencia reciente", method: "Ventana de 20 sorteos", window: 20, recency: false, frequencyWeight: 1, recencyWeight: 0 },
    { title: "Frecuencia + recencia", method: "Ventana de 50 sorteos", window: 50, recency: true, frequencyWeight: 0.8, recencyWeight: Number(adaptiveConfig?.frequencyRecencyWeight ?? 5) },
    { title: "Selección diversificada", method: "Ventana de hasta 100 sorteos", window: 100, recency: true, frequencyWeight: 0.65, recencyWeight: Number(adaptiveConfig?.diversifiedRecencyWeight ?? 3) },
    { title: "Frecuencia últimos 7 sorteos", method: "Ventana experimental de 7 sorteos", window: 7, recency: false, frequencyWeight: 1, recencyWeight: 0 }
  ];
  return modes.map((mode, index) => ({
    ...mode,
    numbers: chooseDiverse(scoreNumbers(ordered, universe, mode), 10, index * 2),
    description: mode.window === 7
      ? "Estrategia experimental: frecuencia simple de los últimos 7 sorteos, sin ponderación adicional por recencia. Resultado exploratorio, sin ventaja predictiva demostrada."
      : "Cálculo exploratorio sobre " + Math.min(ordered.length, mode.window) + " sorteos recientes. No es una predicción con ventaja demostrada."
  }));
}
