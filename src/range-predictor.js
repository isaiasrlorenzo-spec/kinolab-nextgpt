/**
 * Genera dos jugadas experimentales independientes usando exclusivamente
 * la frecuencia simple de los últimos siete sorteos.
 * Los empates se resuelven por orden numérico ascendente.
 */
export function generateRangeFrequencyPlays(draws, targetUniverse = null) {
  if (!Array.isArray(draws) || draws.length < 7) throw new Error("Se necesitan al menos 7 sorteos válidos para generar las jugadas por rango.");
  const ordered = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  const universe = Number(targetUniverse ?? ordered.at(-1)?.universe);
  if (![80, 84].includes(universe)) throw new Error("No se pudo determinar el universo del sorteo más reciente.");
  const frequencies = Array(universe + 1).fill(0);
  for (const draw of ordered.slice(-7)) {
    for (const number of new Set(draw.numbers || [])) {
      if (Number.isInteger(number) && number >= 1 && number <= universe) frequencies[number] += 1;
    }
  }
  return [
    { title: "Frecuencia 7 días · Rango 1–40", start: 1, end: 40 },
    { title: "Frecuencia 7 días · Rango 41–" + universe, start: 41, end: universe }
  ].map(range => ({
    ...range,
    method: "Frecuencia simple de los últimos 7 sorteos",
    numbers: Array.from({ length: range.end - range.start + 1 }, (_, index) => range.start + index)
      .sort((a, b) => frequencies[b] - frequencies[a] || a - b).slice(0, 10),
    description: "10 números con mayor frecuencia dentro del rango, calculados con los últimos 7 sorteos. Empates: menor número primero. Sin ponderación adicional ni ventaja predictiva demostrada."
  }));
}
