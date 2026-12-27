import { generateExperimentalPlays } from "./predictor.js";

export const BASE_LEARNING_CONFIG = Object.freeze({
  frequencyRecencyWeight: 5,
  diversifiedRecencyWeight: 3
});

const MIN_TRAINING = 12;
const MIN_TUNING = 12;
const MIN_VALIDATION = 8;
const MICRO_STEP = 0.03;
const MIN_VALIDATION_GAIN = 0.10;

function candidateConfigs(base) {
  return [
    { ...base, frequencyRecencyWeight: base.frequencyRecencyWeight * (1 - MICRO_STEP), change: "frequencyRecencyWeight", direction: "−3%" },
    { ...base, frequencyRecencyWeight: base.frequencyRecencyWeight * (1 + MICRO_STEP), change: "frequencyRecencyWeight", direction: "+3%" },
    { ...base, diversifiedRecencyWeight: base.diversifiedRecencyWeight * (1 - MICRO_STEP), change: "diversifiedRecencyWeight", direction: "−3%" },
    { ...base, diversifiedRecencyWeight: base.diversifiedRecencyWeight * (1 + MICRO_STEP), change: "diversifiedRecencyWeight", direction: "+3%" }
  ];
}

function evaluateConfig(draws, config) {
  const ordered = [...draws].sort((a, b) => a.date.localeCompare(b.date));
  const rows = [];
  for (let index = MIN_TRAINING; index < ordered.length; index += 1) {
    const target = ordered[index];
    if (![80, 84].includes(Number(target.universe)) || !Array.isArray(target.numbers)) continue;
    const plays = generateExperimentalPlays(ordered.slice(0, index), target.universe, config);
    const result = new Set(target.numbers);
    const selected = plays.filter(play =>
      play.title === "Frecuencia + recencia" || play.title === "Selección diversificada"
    );
    const hits = selected.map(play => play.numbers.filter(number => result.has(number)).length);
    if (hits.length === 2) rows.push({ date: target.date, hits: (hits[0] + hits[1]) / 2 });
  }
  return rows;
}

const mean = rows => rows.length ? rows.reduce((sum, row) => sum + row.hits, 0) / rows.length : 0;

export function analyzeLearning(draws, baseConfig = BASE_LEARNING_CONFIG) {
  const ordered = [...(draws || [])].sort((a, b) => a.date.localeCompare(b.date));
  const eligibleCount = Math.max(0, ordered.length - MIN_TRAINING);
  const tuningCount = Math.floor(eligibleCount * 0.7);
  const validationCount = eligibleCount - tuningCount;
  const base = {
    frequencyRecencyWeight: Number(baseConfig.frequencyRecencyWeight ?? BASE_LEARNING_CONFIG.frequencyRecencyWeight),
    diversifiedRecencyWeight: Number(baseConfig.diversifiedRecencyWeight ?? BASE_LEARNING_CONFIG.diversifiedRecencyWeight)
  };

  if (tuningCount < MIN_TUNING || validationCount < MIN_VALIDATION) {
    return {
      status: "insufficient",
      reason: "Se necesitan al menos 39 sorteos válidos para separar entrenamiento y validación.",
      evaluatedDraws: eligibleCount,
      tuningDraws: tuningCount,
      validationDraws: validationCount,
      config: { ...BASE_LEARNING_CONFIG },
      baselineConfig: { ...BASE_LEARNING_CONFIG },
      delta: 0,
      wins: 0,
      losses: 0
    };
  }

  const candidates = [{ ...base, change: "baseline", direction: "Sin cambio" }, ...candidateConfigs(base)];
  const evaluated = candidates.map(config => ({
    config,
    rows: evaluateConfig(ordered, config)
  }));
  const split = tuningCount;
  const ranked = evaluated.map(item => ({
    ...item,
    tuningRows: item.rows.slice(0, split),
    validationRows: item.rows.slice(split)
  })).sort((a, b) => mean(b.tuningRows) - mean(a.tuningRows));
  const chosen = ranked[0];
  const baseline = evaluated[0];
  const baseValidation = baseline.rows.slice(split);
  const candidateValidation = chosen.rows.slice(split);
  const differences = candidateValidation.map((row, index) => row.hits - (baseValidation[index]?.hits ?? row.hits));
  const delta = mean(candidateValidation) - mean(baseValidation);
  const wins = differences.filter(value => value > 0).length;
  const losses = differences.filter(value => value < 0).length;
  const applied = chosen.config.change !== "baseline" &&
    candidateValidation.length >= MIN_VALIDATION &&
    delta >= MIN_VALIDATION_GAIN && wins > losses;

  return {
    status: applied ? "adjusted" : "baseline",
    reason: applied
      ? "El microajuste superó al modelo base en la validación cronológica separada."
      : "La validación independiente no confirmó una mejora suficiente; se conserva el modelo base.",
    evaluatedDraws: eligibleCount,
    tuningDraws: tuningCount,
    validationDraws: candidateValidation.length,
    config: applied ? {
      frequencyRecencyWeight: chosen.config.frequencyRecencyWeight,
      diversifiedRecencyWeight: chosen.config.diversifiedRecencyWeight
    } : { ...BASE_LEARNING_CONFIG },
    baselineConfig: { ...BASE_LEARNING_CONFIG },
    proposedConfig: {
      frequencyRecencyWeight: chosen.config.frequencyRecencyWeight,
      diversifiedRecencyWeight: chosen.config.diversifiedRecencyWeight
    },
    proposedChange: chosen.config.change,
    direction: chosen.config.direction,
    baselineAverage: mean(baseValidation),
    candidateAverage: mean(candidateValidation),
    delta,
    wins,
    losses
  };
}
