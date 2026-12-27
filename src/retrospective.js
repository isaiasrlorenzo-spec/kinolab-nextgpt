import { getTrainingDrawsBefore } from "./chronology.js";
import { analyzeLearning } from "./learning.js";
import { generateExperimentalPlays } from "./predictor.js";

/**
 * Ejecuta la misma secuencia de aprendizaje y generación que corresponde
 * a una comparación retrospectiva: solo datos anteriores al sorteo objetivo.
 * El resultado objetivo se usa únicamente para medir coincidencias en la UI.
 */
export function generateRetrospectiveComparison(draws, targetDraw) {
  if (!targetDraw?.date || ![80, 84].includes(Number(targetDraw.universe))) {
    throw new Error("El sorteo objetivo no tiene una fecha o universo válidos.");
  }
  const trainingDraws = getTrainingDrawsBefore(draws, targetDraw.date);
  const learning = analyzeLearning(trainingDraws);
  const plays = generateExperimentalPlays(trainingDraws, targetDraw.universe, learning.config);
  return { trainingDraws, learning, plays };
}
