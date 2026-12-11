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


function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function quantile(sorted, p) {
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * p;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return low === high ? sorted[low] : sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

export function compareHistoricalStrategies(observations, strategyTitles, options = {}) {
  const blockLength = options.blockLength || 7;
  const repetitions = options.repetitions || 2000;
  const random = seededRandom(options.seed || 20261211);
  const pairs = [];
  for (let i = 0; i < strategyTitles.length; i += 1) {
    for (let j = i + 1; j < strategyTitles.length; j += 1) {
      const a = strategyTitles[i];
      const b = strategyTitles[j];
      const differences = observations.map(row => row.hitsByStrategy[a] - row.hitsByStrategy[b]).filter(Number.isFinite);
      const wins = differences.filter(value => value > 0).length;
      const ties = differences.filter(value => value === 0).length;
      const losses = differences.filter(value => value < 0).length;
      let interval = null;
      if (differences.length >= Math.max(14, blockLength * 2) && repetitions > 0) {
        const estimates = [];
        for (let rep = 0; rep < repetitions; rep += 1) {
          let total = 0;
          let count = 0;
          while (count < differences.length) {
            const start = Math.floor(random() * differences.length);
            for (let offset = 0; offset < blockLength && count < differences.length; offset += 1) {
              total += differences[(start + offset) % differences.length];
              count += 1;
            }
          }
          estimates.push(total / differences.length);
        }
        estimates.sort((x, y) => x - y);
        interval = { lower: quantile(estimates, 0.025), upper: quantile(estimates, 0.975), repetitions, blockLength };
      }
      pairs.push({ strategyA: a, strategyB: b, sampleSize: differences.length, wins, ties, losses, meanDifference: average(differences), interval });
    }
  }
  return { pairs, method: "bootstrap por bloques contiguos" };
}
