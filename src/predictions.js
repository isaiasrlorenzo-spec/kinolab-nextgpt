/**
 * Incorpora únicamente sorteos nuevos y resuelve cada predicción pendiente
 * contra el primer resultado recién incorporado que sea posterior a su fecha base.
 * Un mismo sorteo puede evaluar predicciones pendientes distintas; ninguna
 * predicción se evalúa dos veces ni contra resultados que ya estaban guardados.
 */
export function incorporateDraws(currentState, incomingDraws) {
  const existingDates = new Set((currentState.draws || []).map(draw => draw.date));
  const seenDates = new Set(existingDates);
  const newDraws = [...(incomingDraws || [])]
    .sort((a, b) => a.date.localeCompare(b.date))
    .filter(draw => {
      if (!draw?.date || seenDates.has(draw.date)) return false;
      seenDates.add(draw.date);
      return true;
    });

  if (!newDraws.length) return currentState;

  const now = new Date().toISOString();
  const predictions = (currentState.predictions || []).map(prediction => {
    if (prediction.status !== "pending" || !prediction.baseDrawDate) return prediction;
    const resultDraw = newDraws.find(draw => draw.date > prediction.baseDrawDate);
    if (!resultDraw) return prediction;

    const resultSet = new Set(resultDraw.numbers);
    const hitsByStrategy = {};
    for (const play of prediction.plays || []) {
      hitsByStrategy[play.title] = (play.numbers || [])
        .filter(number => resultSet.has(number)).length;
    }
    return {
      ...prediction,
      status: "evaluated",
      targetDrawDate: resultDraw.date,
      resultNumbers: [...resultDraw.numbers],
      hitsByStrategy,
      evaluatedAt: now
    };
  });

  const rangePredictions = (currentState.rangePredictions || []).map(prediction => {
    if (prediction.status !== "pending" || !prediction.baseDrawDate) return prediction;
    const resultDraw = newDraws.find(draw => draw.date > prediction.baseDrawDate);
    if (!resultDraw) return prediction;
    const resultSet = new Set(resultDraw.numbers);
    const hitsByRange = {};
    for (const play of prediction.plays || []) {
      hitsByRange[play.title] = (play.numbers || []).filter(number => resultSet.has(number)).length;
    }
    return { ...prediction, status: "evaluated", targetDrawDate: resultDraw.date,
      resultNumbers: [...resultDraw.numbers], hitsByRange, evaluatedAt: now };
  });

  return {
    ...currentState,
    draws: [...(currentState.draws || []), ...newDraws]
      .sort((a, b) => a.date.localeCompare(b.date)),
    predictions,
    rangePredictions
  };
}

