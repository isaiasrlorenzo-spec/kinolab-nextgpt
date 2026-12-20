import { generateExperimentalPlays } from "./predictor.js";

const MIN_TRAINING = 12;
const WINDOW = 50;
const PLAY_SIZE = 10;
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

function buildAssociationStats(draws, universe) {
  const pair = new Map();
  const triple = new Map();
  const frequency = Array(universe + 1).fill(0);
  const lastSeen = Array(universe + 1).fill(Infinity);
  const ordered = draws.slice(-WINDOW);
  const key2 = (a, b) => a < b ? a + ":" + b : b + ":" + a;
  const key3 = (a, b, c) => [a, b, c].sort((x, y) => x - y).join(":");

  ordered.forEach((draw, ageIndex) => {
    const values = [...new Set(draw.numbers)].filter(n => Number.isInteger(n) && n >= 1 && n <= universe).sort((a, b) => a - b);
    values.forEach(n => {
      frequency[n] += 1;
      lastSeen[n] = Math.min(lastSeen[n], ordered.length - 1 - ageIndex);
    });
    for (let i = 0; i < values.length; i += 1) {
      for (let j = i + 1; j < values.length; j += 1) {
        const k = key2(values[i], values[j]);
        pair.set(k, (pair.get(k) || 0) + 1);
        for (let z = j + 1; z < values.length; z += 1) {
          const t = key3(values[i], values[j], values[z]);
          triple.set(t, (triple.get(t) || 0) + 1);
        }
      }
    }
  });
  return { pair, triple, frequency, lastSeen, drawCount: ordered.length, key2, key3 };
}

function topAnchors(stats, universe, count = 12) {
  return Array.from({ length: universe }, (_, i) => i + 1)
    .sort((a, b) => stats.frequency[b] - stats.frequency[a] || a - b)
    .slice(0, count);
}

function rankAssociationPlays(stats, universe, anchors) {
  const pairScores = [];
  const tripleScores = [];
  for (let n = 1; n <= universe; n += 1) {
    let pairScore = 0;
    let tripleScore = 0;
    for (const a of anchors) {
      if (a === n) continue;
      const observed = stats.pair.get(stats.key2(n, a)) || 0;
      const expected = stats.frequency[n] * stats.frequency[a] / Math.max(1, stats.drawCount);
      pairScore += (observed - expected) / Math.sqrt(expected + 1);
      for (const b of anchors) {
        if (b <= a || b === n) continue;
        const tripleObserved = stats.triple.get(stats.key3(n, a, b)) || 0;
        const tripleExpected = stats.frequency[n] * stats.frequency[a] * stats.frequency[b] /
          Math.max(1, stats.drawCount * stats.drawCount);
        tripleScore += (tripleObserved - tripleExpected) / Math.sqrt(tripleExpected + 1);
      }
    }
    pairScores.push({ number: n, score: pairScore });
    tripleScores.push({ number: n, score: tripleScore });
  }
  return { pairScores, tripleScores };
}

function selectTop(scores, count = PLAY_SIZE) {
  return [...scores].sort((a, b) => b.score - a.score || a.number - b.number)
    .slice(0, count).map(item => item.number).sort((a, b) => a - b);
}

function makeGapRangePlay(stats, universe) {
  const candidates = [];
  for (let n = 1; n <= universe; n += 1) {
    const gap = stats.lastSeen[n];
    const frequencyRate = stats.frequency[n] / Math.max(1, stats.drawCount);
    // Gap is deliberately a weak exploratory feature, not an "overdue" claim.
    const gapSignal = gap === Infinity ? 0 : Math.min(gap, WINDOW) / WINDOW;
    candidates.push({ number: n, score: frequencyRate * 0.7 + gapSignal * 0.3 });
  }
  const bands = Array.from({ length: 10 }, (_, index) => {
    const start = Math.floor(index * universe / 10) + 1;
    const end = Math.floor((index + 1) * universe / 10);
    return candidates.filter(item => item.number >= start && item.number <= end)
      .sort((a, b) => b.score - a.score || a.number - b.number);
  });
  const selected = [];
  let cursor = 0;
  while (selected.length < PLAY_SIZE && bands.some(band => band[cursor])) {
    for (const band of bands) {
      if (selected.length >= PLAY_SIZE) break;
      if (band[cursor]) selected.push(band[cursor].number);
    }
    cursor += 1;
  }
  return selected.sort((a, b) => a - b);
}

function evaluatePlay(numbers, target) {
  const result = new Set(target.numbers);
  return numbers.filter(number => result.has(number)).length;
}

/**
 * Exploratory lab: evaluates three new feature families independently from
 * the four production strategies. It never writes to draws or predictions.
 */
export function analyzeExperimentalLab(draws) {
  const ordered = [...(draws || [])].filter(draw =>
    draw && typeof draw.date === "string" && Array.isArray(draw.numbers) &&
    [80, 84].includes(Number(draw.universe))
  ).sort((a, b) => a.date.localeCompare(b.date));
  const strategies = [
    { id: "pairs", title: "Asociaciones de parejas", description: "Coocurrencia de pares ajustada por frecuencia individual." },
    { id: "triples", title: "Asociaciones de tríos", description: "Coocurrencia de tríos; señal exploratoria de mayor complejidad." },
    { id: "gapRange", title: "Intervalos + distribución por rangos", description: "Combina frecuencia e intervalo desde la última aparición y reparte la jugada entre 10 rangos." }
  ];
  const results = Object.fromEntries(strategies.map(strategy => [strategy.id, {
    ...strategy, totalHits: 0, evaluatedDraws: 0, distribution: Array(11).fill(0), atLeast3: 0, atLeast4: 0, atLeast5: 0, maximum: 0
  }]));
  const observations = [];

  for (let index = MIN_TRAINING; index < ordered.length; index += 1) {
    const target = ordered[index];
    const training = ordered.slice(0, index);
    const universe = Number(target.universe);
    const recent = training.filter(draw => draw.numbers.every(n => Number.isInteger(n) && n >= 1 && n <= universe));
    if (recent.length < MIN_TRAINING || target.numbers.length !== 20) continue;
    const stats = buildAssociationStats(recent, universe);
    const anchors = topAnchors(stats, universe);
    const ranked = rankAssociationPlays(stats, universe, anchors);
    const plays = {
      pairs: selectTop(ranked.pairScores),
      triples: selectTop(ranked.tripleScores),
      gapRange: makeGapRangePlay(stats, universe)
    };
    const hitsByStrategy = {};
    for (const strategy of strategies) {
      const hits = evaluatePlay(plays[strategy.id], target);
      hitsByStrategy[strategy.id] = hits;
      const row = results[strategy.id];
      row.totalHits += hits;
      row.evaluatedDraws += 1;
      row.distribution[hits] += 1;
      if (hits >= 3) row.atLeast3 += 1;
      if (hits >= 4) row.atLeast4 += 1;
      if (hits >= 5) row.atLeast5 += 1;
      row.maximum = Math.max(row.maximum, hits);
    }
    observations.push({ date: target.date, universe, hitsByStrategy });
  }

  const baselineTitles = ["Frecuencia reciente", "Frecuencia + recencia", "Selección diversificada", "Frecuencia últimos 7 sorteos"];
  const baselineRows = [];
  for (let index = MIN_TRAINING; index < ordered.length; index += 1) {
    const target = ordered[index];
    const training = ordered.slice(0, index);
    if (training.length < MIN_TRAINING || target.numbers.length !== 20) continue;
    const plays = generateExperimentalPlays(training, target.universe);
    const targetSet = new Set(target.numbers);
    const selected = plays.filter(play => baselineTitles.includes(play.title));
    if (selected.length === 4) baselineRows.push(selected.reduce((sum, play) =>
      sum + play.numbers.filter(number => targetSet.has(number)).length, 0) / selected.length);
  }
  const baselineAverage = mean(baselineRows);
  const strategyResults = Object.values(results).map(row => ({
    ...row,
    averageHits: row.evaluatedDraws ? row.totalHits / row.evaluatedDraws : 0,
    differenceVsBaseline: row.evaluatedDraws === baselineRows.length
      ? row.totalHits / row.evaluatedDraws - baselineAverage : null
  }));
  return {
    status: observations.length ? "evaluated" : "insufficient",
    totalDraws: ordered.length,
    evaluatedDraws: observations.length,
    excludedInitialDraws: Math.min(ordered.length, MIN_TRAINING),
    baselineAverage,
    baselineEvaluatedDraws: baselineRows.length,
    strategies: strategyResults,
    observations,
    note: "Resultados retrospectivos exploratorios. No demuestran capacidad predictiva ni modifican las cuatro estrategias principales."
  };
}
