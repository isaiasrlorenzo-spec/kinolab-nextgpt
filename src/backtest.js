import { generateExperimentalPlays } from "./predictor.js";

export function evaluateHistoricalStrategies(draws, minimumTrainingDraws = 12) {
  if (!Array.isArray(draws)) throw new Error("El histórico debe ser una lista de sorteos.");
  const ordered = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  const strategies = new Map();
  let evaluatedDraws = 0;
  let randomExpectedTotal = 0;
  const observations = [];

  for (let index = minimumTrainingDraws; index < ordered.length; index += 1) {
    const target = ordered[index];
    const training = ordered.slice(0, index);
    const universe = Number(target.universe);
    if (![80, 84].includes(universe) || !Array.isArray(target.numbers)) continue;

    const plays = generateExperimentalPlays(training, universe);
    const targetNumbers = new Set(target.numbers);
    evaluatedDraws += 1;
    randomExpectedTotal += 200 / universe;
    const hitsByStrategy = {};

    for (const play of plays) {
      if (!strategies.has(play.title)) {
        strategies.set(play.title, {
          title: play.title,
          method: play.method,
          totalHits: 0,
          evaluatedDraws: 0,
          distribution: Array(11).fill(0),
          atLeast3: 0,
          atLeast4: 0,
          atLeast5: 0,
          maximum: 0
        });
      }
      const result = strategies.get(play.title);
      const hits = play.numbers.filter(number => targetNumbers.has(number)).length;
      hitsByStrategy[play.title] = hits;
      result.totalHits += hits;
      result.evaluatedDraws += 1;
      result.distribution[hits] += 1;
      if (hits >= 3) result.atLeast3 += 1;
      if (hits >= 4) result.atLeast4 += 1;
      if (hits >= 5) result.atLeast5 += 1;
      result.maximum = Math.max(result.maximum, hits);
    }
    observations.push({ date: target.date, universe, hitsByStrategy });
  }

  const results = [...strategies.values()].map(result => ({
    ...result,
    averageHits: result.evaluatedDraws
      ? result.totalHits / result.evaluatedDraws
      : 0
  }));

  return {
    totalDraws: ordered.length,
    minimumTrainingDraws,
    evaluatedDraws,
    excludedInitialDraws: Math.min(ordered.length, minimumTrainingDraws),
    randomExpectedAverage: evaluatedDraws ? randomExpectedTotal / evaluatedDraws : 0,
    strategies: results,
    observations
  };
}
