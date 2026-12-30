import { loadState, saveState, parseNumbers, validateDraw } from "./domain.js";
import { previewHistoricalImport } from "./import.js";
import { CALENDAR_STATUSES, validateCalendarEntry } from "./calendar.js";
import { generateExperimentalPlays } from "./predictor.js";
import { evaluateHistoricalStrategies, compareHistoricalStrategies } from "./backtest.js";
import { incorporateDraws } from "./predictions.js";
import { analyzeLearning } from "./learning.js";
import { analyzeExperimentalLab } from "./experimental-lab.js";
import { probeLeidsaConnection, nextScheduledSync } from "./operations.js";
import { getDrawsThroughDate } from "./chronology.js";
import { generateRetrospectiveComparison } from "./retrospective.js";

let state = loadState();
state = { ...state, calendar: Array.isArray(state.calendar) ? state.calendar : [], predictions: Array.isArray(state.predictions) ? state.predictions : [], learningHistory: Array.isArray(state.learningHistory) ? state.learningHistory : [] };
let learningReport = analyzeLearning(state.draws);
let experimentalReport = analyzeExperimentalLab(state.draws);

function recordLearningUpdate() {
  learningReport = analyzeLearning(state.draws);
  experimentalReport = analyzeExperimentalLab(state.draws);
  const latestDate = [...state.draws].sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.date;
  if (!latestDate || (state.learningHistory.at(-1)?.date === latestDate && state.learningHistory.at(-1)?.drawCount === state.draws.length)) return;
  state = { ...state, learningHistory: [...state.learningHistory, {
    date: latestDate,
    drawCount: state.draws.length,
    status: learningReport.status,
    reason: learningReport.reason,
    delta: learningReport.delta || 0,
    wins: learningReport.wins || 0,
    losses: learningReport.losses || 0,
    config: { ...learningReport.config }
  }].slice(-100) };
}
if (state.draws.length && !state.learningHistory.length) {
  recordLearningUpdate();
  saveState(state);
}
const $ = selector => document.querySelector(selector);
const dateInput = $("#drawDate");
const today = new Date();
const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
dateInput.value = localDate;
$("#todayLabel").textContent = today.toLocaleDateString("es-DO", { day: "numeric", month: "short", year: "numeric" });


function renderBacktest() {
  const output = $("#backtestResults");
  const summary = evaluateHistoricalStrategies(state.draws);
  if (!summary.evaluatedDraws) {
    output.innerHTML = '<div class="empty-state">Se necesitan al menos 13 sorteos para iniciar la evaluación histórica.</div>';
    return;
  }
  const average = value => value.toFixed(3);
  const pendingSecondary = state.draws.filter(draw => draw.verification?.status === "primary_only_pending_secondary").length;
  const secondaryMatched = state.draws.filter(draw => draw.verification?.status === "secondary_match").length;
  const rows = summary.strategies.map(strategy => `
    <tr>
      <th scope="row">${escapeHtml(strategy.title)}</th>
      <td>${strategy.evaluatedDraws}</td>
      <td><strong>${average(strategy.averageHits)}</strong></td>
      <td>${strategy.atLeast3}</td>
      <td>${strategy.atLeast4}</td>
      <td>${strategy.atLeast5}</td>
      <td>${strategy.maximum}</td>
    </tr>`).join("");
  const distributionRows = Array.from({ length: 11 }, (_, hits) => `
    <tr><th scope="row">${hits}</th>${summary.strategies.map(strategy =>
      `<td>${strategy.distribution[hits]}</td>`).join("")}</tr>`).join("");

  const comparisons = compareHistoricalStrategies(summary.observations, summary.strategies.map(strategy => strategy.title));
  const comparisonRows = comparisons.pairs.map(pair => {
    const interval = pair.interval ? "[" + average(pair.interval.lower) + ", " + average(pair.interval.upper) + "]" : "Muestra insuficiente";
    const interpretation = !pair.interval ? "No estimado" : pair.interval.lower > 0 ? "Ventaja de A" : pair.interval.upper < 0 ? "Ventaja de B" : "Sin diferencia concluyente";
    return "<tr><th scope=\"row\">" + escapeHtml(pair.strategyA) + "<br><small>vs. " + escapeHtml(pair.strategyB) + "</small></th>" +
      "<td>" + pair.wins + "</td><td>" + pair.ties + "</td><td>" + pair.losses + "</td>" +
      "<td><strong>" + (pair.meanDifference >= 0 ? "+" : "") + average(pair.meanDifference) + "</strong></td>" +
      "<td>" + interval + "</td><td>" + interpretation + "</td></tr>";
  }).join("");
  const quarterGroups = new Map();
  for (const observation of summary.observations) {
    const [year, month] = observation.date.split("-").map(Number);
    const quarter = `T${Math.floor((month - 1) / 3) + 1} ${year}`;
    if (!quarterGroups.has(quarter)) quarterGroups.set(quarter, []);
    quarterGroups.get(quarter).push(observation);
  }
  const universeGroups = [80, 84].map(universe => [
    `Universo ${universe}`,
    summary.observations.filter(item => item.universe === universe)
  ]).filter(([, entries]) => entries.length);

  const breakdownTable = groups => groups.map(([label, entries]) => {
    const expected = entries.reduce((sum, item) => sum + 200 / item.universe, 0) / entries.length;
    const cells = summary.strategies.map(strategy => {
      const hits = entries.map(item => item.hitsByStrategy[strategy.title]).filter(Number.isFinite);
      const mean = hits.reduce((sum, value) => sum + value, 0) / hits.length;
      const ge4 = hits.filter(value => value >= 4).length / hits.length * 100;
      return `<td><strong>${average(mean)}</strong><small class="breakdown-sub">${ge4.toFixed(1)}% con ≥4</small></td>`;
    }).join("");
    return `<tr><th scope="row">${escapeHtml(label)}</th><td>${entries.length}</td><td>${average(expected)}</td>${cells}</tr>`;
  }).join("");
  const strategyHeaders = summary.strategies.map(strategy => `<th>${escapeHtml(strategy.title)}</th>`).join("");
  const quarterRows = breakdownTable([...quarterGroups.entries()]);
  const universeRows = breakdownTable(universeGroups);
  output.innerHTML = `
    <div class="backtest-meta">
      <div><span>Sorteos en histórico</span><strong>${summary.totalDraws}</strong></div>
      <div><span>Sorteos evaluados</span><strong>${summary.evaluatedDraws}</strong></div>
      <div><span>Entrenamiento mínimo</span><strong>${summary.minimumTrainingDraws}</strong></div>
      <div><span>Referencia aleatoria teórica</span><strong>${average(summary.randomExpectedAverage)}</strong></div>
    </div>
    <p class="field-hint">Cada evaluación usa únicamente los sorteos anteriores a la fecha objetivo. Las primeras ${summary.excludedInitialDraws} fechas quedan fuera por falta de historial de entrenamiento.</p>
    <div class="table-scroll"><table class="backtest-table">
      <thead><tr><th>Estrategia</th><th>Sorteos</th><th>Media / 10</th><th>≥3</th><th>≥4</th><th>≥5</th><th>Máx.</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <h3 class="distribution-title">Comparación estadística entre estrategias</h3>
    <p class="field-hint">Comparación pareada: las dos estrategias se miden sobre los mismos sorteos. A gana cuando obtiene más aciertos que B; también se cuentan empates y derrotas.</p>
    <div class="table-scroll"><table class="backtest-table comparison-stats-table">
      <thead><tr><th>Comparación (A vs. B)</th><th>A gana</th><th>Empate</th><th>B gana</th><th>Diferencia media A−B</th><th>IC 95% aproximado</th><th>Lectura</th></tr></thead>
      <tbody>${comparisonRows}</tbody>
    </table></div>
    <p class="field-hint">Intervalos estimados con 2,000 remuestreos bootstrap por bloques contiguos de 7 sorteos y semilla fija. Si el intervalo incluye cero, no hay evidencia de una ventaja consistente en este histórico. Es una estimación aproximada, no una garantía predictiva.</p>
    <h3 class="distribution-title">Desglose por trimestre</h3>
    <p class="field-hint">Media de aciertos por jugada. Debajo de cada media aparece el porcentaje de jugadas con cuatro o más aciertos.</p>
    <div class="table-scroll"><table class="backtest-table breakdown-table">
      <thead><tr><th>Período</th><th>Sorteos</th><th>Referencia aleatoria</th>${strategyHeaders}</tr></thead>
      <tbody>${quarterRows}</tbody>
    </table></div>
    <h3 class="distribution-title">Desglose por universo</h3>
    <div class="table-scroll"><table class="backtest-table breakdown-table">
      <thead><tr><th>Universo</th><th>Sorteos</th><th>Referencia aleatoria</th>${strategyHeaders}</tr></thead>
      <tbody>${universeRows}</tbody>
    </table></div>
    <h3 class="distribution-title">Distribución de aciertos por jugada</h3>
    <div class="table-scroll"><table class="backtest-table distribution-table">
      <thead><tr><th>Aciertos</th>${summary.strategies.map(strategy => `<th>${escapeHtml(strategy.title)}</th>`).join("")}</tr></thead>
      <tbody>${distributionRows}</tbody>
    </table></div>
    <p class="field-hint">Verificación de las fuentes: ${secondaryMatched} sorteos contrastados con una segunda fuente y ${pendingSecondary} pendientes de ese contraste. La referencia aleatoria es el promedio esperado de una jugada aleatoria de 10 números: 2.50 aciertos en universo 80 y aproximadamente 2.38 en universo 84, ponderado por los sorteos evaluados. No es una predicción ni una garantía.</p>
  `;
}


function renderLearning() {
  const output = $("#learningResults");
  const report = learningReport;
  const history = [...state.learningHistory].slice(-8).reverse();
  const formatHitsDelta = value => (value >= 0 ? "+" : "") + Number(value || 0).toFixed(3) + " aciertos";
  const status = report.status === "adjusted" ? "Microajuste validado y activo"
    : report.status === "insufficient" ? "Muestra todavía insuficiente"
    : "Se conserva el modelo base";
  const historyRows = history.map(item => `<tr><td>${escapeHtml(item.date)}</td><td>${item.status === "adjusted" ? "Ajuste validado" : "Modelo base"}</td><td>${formatHitsDelta(item.delta)}</td><td>${Number(item.config?.frequencyRecencyWeight ?? 5).toFixed(3)}</td><td>${Number(item.config?.diversifiedRecencyWeight ?? 3).toFixed(3)}</td></tr>`).join("");
  output.innerHTML = `
    <div class="learning-status"><span class="learning-indicator ${report.status === "adjusted" ? "is-adjusted" : ""}"></span><div><strong>${status}</strong><p>${escapeHtml(report.reason)}</p></div></div>
    <div class="learning-metrics">
      <div><span>Evaluaciones walk-forward</span><strong>${report.evaluatedDraws}</strong></div>
      <div><span>Muestra de ajuste</span><strong>${report.tuningDraws}</strong></div>
      <div><span>Validación independiente</span><strong>${report.validationDraws}</strong></div>
      <div><span>Diferencia media validada (aciertos)</span><strong>${report.validationDraws ? formatHitsDelta(report.delta) : "—"}</strong></div>
    </div>
    <h3 class="distribution-title">Parámetros de recencia</h3>
    <div class="table-scroll"><table class="backtest-table learning-table">
      <thead><tr><th>Parámetro</th><th>Base</th><th>Aplicado</th></tr></thead>
      <tbody>
        <tr><th>Frecuencia + recencia</th><td>5.000</td><td>${Number(report.config.frequencyRecencyWeight).toFixed(3)}</td></tr>
        <tr><th>Selección diversificada</th><td>3.000</td><td>${Number(report.config.diversifiedRecencyWeight).toFixed(3)}</td></tr>
      </tbody>
    </table></div>
    ${report.validationDraws ? `<p class="field-hint">En validación: media base ${report.baselineAverage.toFixed(3)} frente a ${report.candidateAverage.toFixed(3)} aciertos combinados por sorteo; el candidato ganó ${report.wins} y perdió ${report.losses} comparaciones.</p>` : ""}
    <h3 class="distribution-title">Registro de decisiones recientes</h3>
    ${historyRows ? `<div class="table-scroll"><table class="backtest-table learning-table"><thead><tr><th>Histórico hasta</th><th>Decisión</th><th>Δ media (aciertos)</th><th>Peso recencia</th><th>Peso diversificado</th></tr></thead><tbody>${historyRows}</tbody></table></div>` : '<div class="empty-state">El registro se actualizará cuando se incorporen nuevos sorteos.</div>'}
    <p class="field-hint">Regla de seguridad: se prueban cambios de ±3% en un solo parámetro. El sistema exige al menos 8 sorteos de validación, una mejora media mínima de 0.10 aciertos combinados y más victorias que derrotas. Si no se cumple todo, vuelve al modelo base. Los ajustes no se acumulan indefinidamente.</p>
  `;
}

function renderExperimentalLab() {
  const output = $("#experimentalLabResults");
  const report = experimentalReport;
  if (!report || report.status === "insufficient") {
    output.innerHTML = '<div class="empty-state">Se necesitan al menos 13 sorteos para evaluar los modelos experimentales.</div>';
    return;
  }
  const fmt = value => Number(value || 0).toFixed(3);
  const rows = report.strategies.map(item => `
    <tr>
      <th scope="row">${escapeHtml(item.title)}<small class="lab-subtitle">${escapeHtml(item.description)}</small></th>
      <td>${item.evaluatedDraws}</td>
      <td><strong>${fmt(item.averageHits)}</strong></td>
      <td>${item.atLeast3}</td><td>${item.atLeast4}</td><td>${item.atLeast5}</td>
      <td>${item.maximum}</td>
      <td>${item.differenceVsBaseline === null ? "—" : (item.differenceVsBaseline >= 0 ? "+" : "") + fmt(item.differenceVsBaseline)}</td>
    </tr>`).join("");
  output.innerHTML = `
    <div class="backtest-meta">
      <div><span>Sorteos en histórico</span><strong>${report.totalDraws}</strong></div>
      <div><span>Evaluaciones walk-forward</span><strong>${report.evaluatedDraws}</strong></div>
      <div><span>Referencia: media de 4 modelos actuales</span><strong>${fmt(report.baselineAverage)}</strong></div>
      <div><span>Evaluaciones de referencia</span><strong>${report.baselineEvaluatedDraws}</strong></div>
    </div>
    <div class="table-scroll"><table class="backtest-table experimental-table">
      <thead><tr><th>Modelo experimental</th><th>Sorteos</th><th>Media / 10</th><th>≥3</th><th>≥4</th><th>≥5</th><th>Máx.</th><th>Δ vs. referencia</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>
    <p class="field-hint">${escapeHtml(report.note)} La diferencia se calcula contra el promedio de las cuatro estrategias principales sobre los mismos sorteos.</p>
    <p class="field-hint">Los modelos de parejas y tríos usan coocurrencias observadas ajustadas por frecuencia individual. El modelo de intervalos + rangos combina frecuencia reciente con tiempo desde la última aparición y distribuye la jugada en diez bandas numéricas. Ninguna de estas señales implica que un número esté «debido» a salir.</p>
    <h4 class="experimental-heading">Estabilidad de asociaciones entre períodos</h4>
    <p class="field-hint">Se divide el histórico en tres bloques cronológicos y se comparan los primeros 20, 50 y 100 patrones de cada bloque. Para que la comparación sea justa tras el cambio del universo, se consideran únicamente los números 1–80.</p>
    <div class="table-scroll"><table class="backtest-table experimental-table">
      <thead><tr><th>Período</th><th>Sorteos</th></tr></thead>
      <tbody>${report.temporalStability.blocks.map(block => `<tr><th>${block.from} a ${block.to}</th><td>${block.draws}</td></tr>`).join("")}</tbody>
    </table></div>
    <div class="backtest-meta">
      <div><span>Parejas repetidas · top 20</span><strong>${report.temporalStability.pairs.top20.pairwise.map(item => item.shared).join(" / ") || "—"}</strong></div>
      <div><span>Tríos repetidos · top 20</span><strong>${report.temporalStability.triples.top20.pairwise.map(item => item.shared).join(" / ") || "—"}</strong></div>
      <div><span>Parejas repetidas · top 100</span><strong>${report.temporalStability.pairs.top100.pairwise.map(item => item.shared).join(" / ") || "—"}</strong></div>
      <div><span>Tríos repetidos · top 100</span><strong>${report.temporalStability.triples.top100.pairwise.map(item => item.shared).join(" / ") || "—"}</strong></div>
    </div>
    <p class="field-hint">Los valores se leen por pares de períodos (1–2 / 1–3 / 2–3). Un patrón que aparece en un solo bloque no se considera estable. Este análisis es descriptivo y no se usa para alterar las jugadas principales.</p>
  `;
}

function render() {
  const draws = [...state.draws].sort((a, b) => b.date.localeCompare(a.date));
  $("#drawCount").textContent = String(draws.length);
  $("#lastDrawDate").textContent = draws[0] ? new Date(draws[0].date + "T12:00:00").toLocaleDateString("es-DO") : "—";
  $("#lastDrawState").textContent = draws[0] ? "20 números validados" : "Sin registros";
  $("#activeUniverse").textContent = draws[0]?.universe ?? "84";
  $("#integrityState").textContent = "Correcta";
  $("#predictionDrawCount").textContent = String(draws.length);
  $("#predictionUniverse").textContent = draws[0]?.universe ?? "—";
  $("#generatePredictions").disabled = draws.length < 12;
  const comparisonSelect = $("#comparisonDraw");
  const previousSelection = comparisonSelect.value;
  comparisonSelect.innerHTML = draws.map(draw =>
    `<option value="${escapeHtml(draw.date)}">${new Date(draw.date + "T12:00:00").toLocaleDateString("es-DO")} · ${draw.numbers.length} números</option>`
  ).join("");
  comparisonSelect.value = draws.some(draw => draw.date === previousSelection)
    ? previousSelection : (draws[0]?.date || "");
  const recent = draws.slice(0, 4);
  $("#recentDraws").innerHTML = recent.length ? recent.map(draw => drawCard(draw)).join("") : "Todavía no hay sorteos registrados. Puedes comenzar con un registro de prueba.";
  $("#drawHistory").innerHTML = draws.length ? draws.map(draw => drawCard(draw)).join("") : '<div class="empty-state">El historial aparecerá aquí después del primer registro.</div>';
  const calendarEntries = [...state.calendar].sort((x, y) => y.date.localeCompare(x.date));
  const labels = {
    suspension_confirmed: "Suspensión confirmada",
    no_draw_assumed: "Sin sorteo asumido · provisional",
    result_pending: "Resultado pendiente",
    investigation_pending: "Pendiente de investigación",
    discrepancy: "Discrepancia entre fuentes"
  };
  $("#calendarHistory").innerHTML = calendarEntries.length ? calendarEntries.map(entry =>
    `<article class="history-item"><header><span>${new Date(entry.date + "T12:00:00").toLocaleDateString("es-DO")}</span><span>${labels[entry.status] || entry.status}</span></header><p>${escapeHtml(entry.note || "Sin nota")}${entry.source ? "<br>Fuente: " + escapeHtml(entry.source) : ""}</p></article>`  ).join("") : '<div class="empty-state">Todavía no hay fechas clasificadas.</div>';
  renderBacktest();
  renderLearning();
  renderExperimentalLab();
  renderLatestPrediction();
}

function drawCard(draw) {
  const balls = draw.numbers.map(n => `<span class="ball">${String(n).padStart(2, "0")}</span>`).join("");
  const status = draw.verification?.status;
  const verificationLabels = {
    secondary_match: "Dos fuentes coincidentes",
    primary_only_pending_secondary: "Pendiente de segunda fuente",
    discrepancy: "Discrepancia entre fuentes"
  };
  const verificationClass = status === "secondary_match" ? "verification-good"
    : status === "primary_only_pending_secondary" ? "verification-pending"
    : status === "discrepancy" ? "verification-alert" : "verification-neutral";
  const verificationLabel = verificationLabels[status] || "Verificación no clasificada";
  const source = draw.verification?.primarySource || draw.source || "Fuente no especificada";
  const secondary = draw.verification?.secondarySource?.name;
  return `<article class="history-item">
    <header><span>${new Date(draw.date + "T12:00:00").toLocaleDateString("es-DO")} · Universo ${draw.universe}</span><span class="verification-tag ${verificationClass}">${verificationLabel}</span></header>
    <p>${balls}</p>
    <div class="record-meta">Fuente de registro: ${escapeHtml(source)}${secondary ? " · Contraste: " + escapeHtml(secondary) : ""}</div>
  </article>`;
}

$("#drawForm").addEventListener("submit", event => {
  event.preventDefault();
  const message = $("#formMessage");
  try {
    const numbers = parseNumbers($("#drawNumbers").value);
    const record = {
      id: crypto.randomUUID(),
      date: dateInput.value,
      universe: Number($("#drawUniverse").value),
      numbers: [...numbers].sort((a, b) => a - b),
      source: $("#drawSource").value.trim(),
      recordedAt: new Date().toISOString(),
      validation: "valid"
    };
    validateDraw(record, state.draws);
    state = incorporateDraws(state, [record]);
    recordLearningUpdate();
    saveState(state);
    message.className = "form-message success";
    message.textContent = "Sorteo validado y guardado en este navegador.";
    $("#drawNumbers").value = "";
    $("#drawSource").value = "";
    render();
  } catch (error) {
    message.className = "form-message error";
    message.textContent = error.message || "No se pudo guardar el sorteo.";
  }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

$("#calendarForm").addEventListener("submit", event => {
  event.preventDefault();
  const message = $("#calendarMessage");
  try {
    const entry = validateCalendarEntry({
      date: $("#calendarDate").value,
      status: $("#calendarStatus").value,
      note: $("#calendarNote").value,
      source: $("#calendarSource").value
    });
    const existing = state.calendar.find(item => item.date === entry.date);
    if (existing) {
      throw new Error("Esa fecha ya está clasificada. No se sobrescribirá automáticamente.");
    }
    state = { ...state, calendar: [...state.calendar, entry] };
    saveState(state);
    message.className = "form-message success";
    message.textContent = entry.provisional
      ? "Fecha guardada como ausencia asumida provisional. No equivale a una suspensión confirmada."
      : "Estado de fecha guardado.";
    $("#calendarNote").value = "";
    $("#calendarSource").value = "";
    render();
  } catch (error) {
    message.className = "form-message error";
    message.textContent = error.message || "No se pudo guardar la fecha.";
  }
});

$("#goRegister").addEventListener("click", () => location.hash = "sorteos");

let currentPlays = [];

function renderPredictionResults(plays, targetDraw, trainingCount) {
  const output = $("#predictionResults");
  const message = $("#predictionMessage");
  const targetNumbers = new Set(targetDraw.numbers);
  output.innerHTML = plays.map((play, index) => {
    const hits = play.numbers.filter(number => targetNumbers.has(number));
    const balls = play.numbers.map(number => {
      const matched = targetNumbers.has(number);
      return `<span class="prediction-ball${matched ? " is-hit" : ""}"${matched ? ' title="Coincide con el sorteo"' : ""}>${String(number).padStart(2, "0")}</span>`;
    }).join("");
    return `
      <article class="prediction-card">
        <div class="prediction-card-head"><span class="prediction-index">0${index + 1}</span><span class="prediction-method">${escapeHtml(play.method)}</span></div>
        <h3>${escapeHtml(play.title)}</h3>
        <div class="prediction-balls">${balls}</div>
        <div class="hit-summary"><strong>${hits.length}/10</strong><span>coincidencias con el sorteo</span></div>
        <p>${escapeHtml(play.description)}</p>
      </article>`;
  }).join("");
  const dateLabel = new Date(targetDraw.date + "T12:00:00").toLocaleDateString("es-DO");
  message.className = "form-message success";
  message.textContent = "Comparación del " + dateLabel + ": las jugadas se calcularon usando únicamente los " + trainingCount + " sorteos anteriores. Los números verdes son coincidencias.";
}

function renderFrozenPrediction(prediction) {
  const output = $("#predictionResults");
  const message = $("#predictionMessage");
  if (!prediction) {
    output.innerHTML = '<div class="prediction-card prediction-empty">Todavía no hay una predicción guardada. Genera las cuatro jugadas para el próximo sorteo.</div>';
    message.className = "form-message";
    message.textContent = state.draws.length < 12 ? "Se necesitan al menos 12 sorteos históricos para generar las cuatro estrategias." : "Las predicciones nuevas quedarán pendientes hasta que se registre el próximo resultado.";
    return;
  }
  const evaluated = prediction.status === "evaluated";
  const resultSet = new Set(evaluated ? (prediction.resultNumbers || []) : []);
  output.innerHTML = prediction.plays.map((play, index) => {
    const hits = evaluated ? play.numbers.filter(number => resultSet.has(number)) : [];
    const balls = play.numbers.map(number => {
      const matched = evaluated && resultSet.has(number);
      return '<span class="prediction-ball' + (matched ? " is-hit" : "") + '"' + (matched ? ' title="Acierto confirmado"' : "") + '>' + String(number).padStart(2, "0") + '</span>';
    }).join("");
    return '<article class="prediction-card"><div class="prediction-card-head"><span class="prediction-index">0' + (index + 1) + '</span><span class="prediction-method">' + escapeHtml(play.method) + '</span></div><h3>' + escapeHtml(play.title) + '</h3><div class="prediction-balls">' + balls + '</div><div class="hit-summary"><strong>' + (evaluated ? hits.length + "/10" : "Pendiente") + '</strong><span>' + (evaluated ? "aciertos en el sorteo evaluado" : "sin comparar todavía") + '</span></div><p>' + escapeHtml(play.description) + '</p></article>';
  }).join("");
  const baseLabel = new Date(prediction.baseDrawDate + "T12:00:00").toLocaleDateString("es-DO");
  if (evaluated) {
    const resultLabel = new Date(prediction.targetDrawDate + "T12:00:00").toLocaleDateString("es-DO");
    message.className = "form-message success";
    message.textContent = "Predicción congelada después del sorteo base " + baseLabel + " y evaluada contra el resultado del " + resultLabel + ". Los números verdes son aciertos reales; la jugada original se conservó sin regenerarla.";
  } else {
    message.className = "form-message";
    message.textContent = "Predicción pendiente para el próximo sorteo, generada con el histórico disponible hasta el " + baseLabel + ". No se compara con resultados anteriores y no muestra aciertos hasta registrar el siguiente sorteo." + (prediction.learning?.status === "adjusted" ? " Se aplicó un microajuste validado." : " Se utilizó el modelo base.");
  }
}

function renderLatestPrediction() {
  const latest = [...(state.predictions || [])].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
  renderFrozenPrediction(latest || null);
}

function generateNextPrediction() {
  const message = $("#predictionMessage");
  const ordered = [...state.draws].sort((a, b) => a.date.localeCompare(b.date));
  if (ordered.length < 12) { message.className = "form-message error"; message.textContent = "Se necesitan al menos 12 sorteos anteriores para generar las cuatro jugadas."; return; }
  const baseDraw = ordered[ordered.length - 1];
  try {
    const trainingDraws = getDrawsThroughDate(ordered, baseDraw.date);
    learningReport = analyzeLearning(trainingDraws);
    const plays = generateExperimentalPlays(trainingDraws, baseDraw.universe, learningReport.config);
    const prediction = { id: crypto.randomUUID(), status: "pending", baseDrawDate: baseDraw.date, targetDrawDate: null, createdAt: new Date().toISOString(), trainingCount: trainingDraws.length, universe: baseDraw.universe, learning: { status: learningReport.status, reason: learningReport.reason, config: { ...learningReport.config }, validationDelta: learningReport.delta || 0 }, plays: plays.map(play => ({ ...play, numbers: [...play.numbers] })) };
    state = { ...state, predictions: [...(state.predictions || []).filter(item => item.status !== "pending"), prediction] };
    saveState(state);
    renderFrozenPrediction(prediction);
  } catch (error) { message.className = "form-message error"; message.textContent = error.message || "No se pudieron generar las predicciones."; }
}
function generateAndCompare() {
  const message = $("#predictionMessage");
  const selectedDate = $("#comparisonDraw").value;
  const targetDraw = state.draws.find(draw => draw.date === selectedDate);
  if (!targetDraw) {
    currentPlays = [];
    message.className = "form-message error";
    message.textContent = "Selecciona un sorteo válido para realizar la comparación.";
    return;
  }
  try {
    const comparison = generateRetrospectiveComparison(state.draws, targetDraw);
    currentPlays = comparison.plays;
    renderPredictionResults(currentPlays, targetDraw, comparison.trainingDraws.length);
  } catch (error) {
    currentPlays = [];
    $("#predictionResults").innerHTML = '<div class="prediction-card prediction-empty">No hay suficientes sorteos anteriores a la fecha seleccionada.</div>';
    message.className = "form-message error";
    message.textContent = error.message;
  }
}

$("#generatePredictions").addEventListener("click", generateNextPrediction);
$("#comparisonDraw").addEventListener("change", generateAndCompare);
let pendingImport = null;

function reviewImportPayload(payload) {
  const output = $("#importPreview");
  const confirmButton = $("#confirmImport");
  pendingImport = null;
  confirmButton.disabled = true;
  confirmButton.hidden = true;

  const preview = previewHistoricalImport(payload, state.draws, state.calendar);
  if (!preview.valid) {
    output.className = "form-message error";
    output.textContent = "No se puede importar todavía: " + preview.issues.slice(0, 5).join(" · ");
    return false;
  }

  const dates = preview.records.map(item => item.date).sort();
  pendingImport = { draws: preview.records, calendar: preview.calendarRecords };
  const verification = preview.verificationSummary;
  output.className = "form-message success";
  output.innerHTML = `<strong>Vista previa correcta.</strong>
    <div class="import-summary">
      <div><b>${preview.count}</b><span>sorteos</span></div>
      <div><b>${preview.calendarCount}</b><span>fechas de calendario</span></div>
      <div><b>${verification.secondaryMatch}</b><span>dos fuentes coincidentes</span></div>
      <div><b>${verification.primaryOnlyPendingSecondary}</b><span>pendientes de segunda fuente</span></div>
    </div>
    <p>${dates.length ? "Período: " + dates[0] + " a " + dates[dates.length - 1] + ". " : ""}No se ha guardado nada todavía. Los resultados pendientes conservarán esa etiqueta.</p>`;
  confirmButton.textContent = "Confirmar e incorporar " + preview.count + " sorteos y " + preview.calendarCount + " fechas";
  confirmButton.disabled = false;
  confirmButton.hidden = false;
  return true;
}

$("#previewImport").addEventListener("click", async () => {
  const file = $("#historyFile").files?.[0];
  const output = $("#importPreview");
  pendingImport = null;
  $("#confirmImport").disabled = true;
  $("#confirmImport").hidden = true;

  if (!file) {
    output.className = "form-message error";
    output.textContent = "Selecciona primero un archivo JSON.";
    return;
  }

  try {
    reviewImportPayload(JSON.parse(await file.text()));
  } catch {
    output.className = "form-message error";
    output.textContent = "No se pudo leer el archivo. Comprueba que sea un JSON válido.";
  }
});

$("#loadAnnualHistory").addEventListener("click", async () => {  const output = $("#importPreview");
  const button = $("#loadAnnualHistory");
  pendingImport = null;
  $("#confirmImport").disabled = true;
  $("#confirmImport").hidden = true;
  button.disabled = true;
  button.textContent = "Cargando histórico…";
  output.className = "form-message";
  output.textContent = "Descargando el histórico anual guardado en GitHub.";

  try {
    const url = "https://raw.githubusercontent.com/isaiasrlorenzo-spec/kinolab-nextgpt/spec/kinolab-next-blueprint/data/historico-super-kino-tv-2025-12-06_2026-12-06.json";
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const payload = await response.json();
    reviewImportPayload(payload);
  } catch (error) {
    output.className = "form-message error";
    output.textContent = "No se pudo descargar el histórico desde GitHub. Puedes descargar el JSON desde el repositorio y seleccionarlo manualmente. Detalle: " + error.message;
  } finally {
    button.disabled = false;
    button.textContent = "Cargar histórico anual desde GitHub";
  }
});

$("#historyFile").addEventListener("change", () => {
  pendingImport = null;
  $("#confirmImport").disabled = true;
  $("#confirmImport").hidden = true;
});
$("#confirmImport").addEventListener("click", () => {
  if (!pendingImport || (!pendingImport.draws.length && !pendingImport.calendar.length)) return;
  const now = new Date().toISOString();
  const imported = pendingImport.draws.map(record => ({
    ...record,
    id: crypto.randomUUID(),
    recordedAt: now,
    validation: "valid"
  }));
  const importedCalendar = pendingImport.calendar;
  const importedOrdered = [...imported].sort((a, b) => a.date.localeCompare(b.date));
  const nextState = incorporateDraws(state, importedOrdered);
  state = { ...nextState, calendar: [...state.calendar, ...importedCalendar] };
  recordLearningUpdate();
  saveState(state);
  pendingImport = null;
  $("#importPreview").className = "form-message success";
  const matched = imported.filter(item => item.verification?.status === "secondary_match").length;
  const pending = imported.filter(item => item.verification?.status === "primary_only_pending_secondary").length;
  $("#importPreview").textContent = "Importación completada: " + imported.length + " sorteos y " + importedCalendar.length + " anotaciones. Se conservaron " + matched + " resultados contrastados y " + pending + " pendientes de segunda fuente. Exporta un respaldo como medida de seguridad.";
  $("#confirmImport").disabled = true;
  $("#confirmImport").hidden = true;
  $("#historyFile").value = "";
  render();
});

$("#exportJson").addEventListener("click", () => {
  const payload = JSON.stringify({ app: "KinoLab Next", schemaVersion: 1, exportedAt: new Date().toISOString(), draws: state.draws, calendar: state.calendar, predictions: state.predictions || [] }, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "kinolab-next-respaldo.json";
  link.click();
  URL.revokeObjectURL(url);
});


const operationsLog = [];
function addOperationsEvent(message, type = "info") {
  const stamp = new Date().toLocaleString("es-DO", { dateStyle: "short", timeStyle: "medium" });
  operationsLog.unshift({ stamp, message, type });
  const output = $("#operationsLog");
  output.innerHTML = operationsLog.slice(0, 12).map(item =>
    '<div class="operations-log-entry"><span class="operations-log-dot ' + item.type + '"></span><time>' +
    escapeHtml(item.stamp) + '</time><p>' + escapeHtml(item.message) + '</p></div>'
  ).join("");
}
function renderOperationsSummary() {
  $("#operationsDrawCount").textContent = state.draws.length;
  const latest = [...state.draws].sort((a, b) => b.date.localeCompare(a.date))[0];
  $("#operationsHistoryDetail").textContent = latest ? "Último registro: " + latest.date : "No hay sorteos en este dispositivo";
}
$("#testLeidsaConnection").addEventListener("click", async () => {
  const button = $("#testLeidsaConnection");
  const message = $("#leidsaConnectionMessage");
  button.disabled = true;
  button.textContent = "Comprobando…";
  $("#leidsaConnectionState").textContent = "Consultando";
  $("#leidsaConnectionDetail").textContent = "Esperando respuesta de LEIDSA";
  $("#leidsaTag").textContent = "EN CURSO";
  message.className = "form-message";
  message.textContent = "Consultando la página pública de resultados. Esta prueba no modifica tus datos.";
  try {
    const result = await probeLeidsaConnection();
    $("#leidsaConnectionState").textContent = "Acceso confirmado";
    $("#leidsaConnectionDetail").textContent = "Respuesta HTTP " + result.status;
    $("#leidsaTag").textContent = "ACCESIBLE";
    $("#leidsaTag").className = "operations-tag operations-tag-safe";
    $("#operationsPulse").classList.add("is-online");
    $("#operationsOverall").textContent = "Fuente oficial accesible";
    $("#operationsSummary").textContent = "Se pudo leer la página de LEIDSA desde este navegador; falta validar el formato de los resultados.";
    message.className = "form-message success";
    message.textContent = "Acceso web confirmado. Página: " + result.title + ". Aún no se ha extraído ni guardado ningún resultado.";
    addOperationsEvent("Acceso web a LEIDSA confirmado; el lector de números sigue pendiente.", "success");
  } catch (error) {
    $("#leidsaConnectionState").textContent = "No disponible";
    $("#leidsaConnectionDetail").textContent = error.code === "CORS" ? "El navegador bloqueó la lectura directa" : "No se pudo completar la consulta";
    $("#leidsaTag").textContent = "SIN ACCESO";
    $("#leidsaTag").className = "operations-tag operations-tag-warning";
    $("#operationsPulse").classList.remove("is-online");
    $("#operationsOverall").textContent = "Conexión directa no disponible";
    $("#operationsSummary").textContent = "Será necesario un servicio intermediario seguro para consultar LEIDSA.";
    message.className = "form-message error";
    message.textContent = error.message + " No se modificó el histórico.";
    addOperationsEvent("La prueba directa no pudo leer LEIDSA: " + error.message, "warning");
  } finally {
    $("#leidsaLastCheck").textContent = new Date().toLocaleTimeString("es-DO", { hour: "2-digit", minute: "2-digit" });
    button.disabled = false;
    button.textContent = "Probar conexión oficial";
  }
});
$("#clearOperationsLog").addEventListener("click", () => {
  operationsLog.length = 0;
  $("#operationsLog").innerHTML = '<div class="empty-state">Vista de eventos limpiada.</div>';
});
renderOperationsSummary();

document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", () => {
  document.querySelectorAll(".nav-link").forEach(item => item.classList.toggle("active", item === link));
}));

render();


let automaticSyncInProgress = false;
function renderAutomaticFeedStatus(feed) {
  const generated = feed.generatedAt ? new Date(feed.generatedAt) : null;
  $("#feedGeneratedAt").textContent = generated && !Number.isNaN(generated.getTime())
    ? generated.toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "short", timeStyle: "short" })
    : "Sin dato";
  const nextCheck = nextScheduledSync();
  $("#feedNextRun").textContent = nextCheck
    ? nextCheck.toLocaleString("es-DO", {
      timeZone: "America/Santo_Domingo", weekday: "short", day: "2-digit",
      month: "short", hour: "2-digit", minute: "2-digit"
    })
    : "No calculada";
  $("#feedMatchedCount").textContent = Array.isArray(feed.matchedDates) ? feed.matchedDates.length : "—";
  $("#feedHeldCount").textContent = Array.isArray(feed.held) ? feed.held.length : "—";
  $("#feedDrawCount").textContent = feed.draws.length;
  const sourceConfig = [
    ["domiloto", "domilotoSourceDot", "domilotoSourceState"],
    ["laBanca", "laBancaSourceDot", "laBancaSourceState"]
  ];
  for (const [key, dotId, stateId] of sourceConfig) {
    const source = feed.sources?.[key];
    const dot = $("#" + dotId);
    dot.classList.toggle("is-ok", Boolean(source?.url && source?.sha256));
    dot.classList.toggle("is-error", !source?.url || !source?.sha256);
    $("#" + stateId).textContent = source?.url && source?.sha256
      ? "Incluida en la última ejecución publicada"
      : "Sin evidencia en el feed";
  }
  const tag = $("#feedStatusTag");
  const heldCount = Array.isArray(feed.held) ? feed.held.length : 0;
  const ageHours = generated ? (Date.now() - generated.getTime()) / 3600000 : Infinity;
  const stale = ageHours > 36;
  const latestDate = feed.draws?.length ? feed.draws.reduce((latest, item) => item.date > latest ? item.date : latest, "") : "";
  const nowParts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santo_Domingo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(new Date()).map(part => [part.type, part.value]));
  const localToday = nowParts.year + "-" + nowParts.month + "-" + nowParts.day;
  // Use UTC noon for weekday arithmetic so the browser's own timezone cannot shift the Dominican date.
  const localDateUtc = new Date(localToday + "T12:00:00Z");
  const isSunday = localDateUtc.getUTCDay() === 0;
  const drawStart = isSunday ? 16 * 60 + 30 : 21 * 60 + 30;
  const minutesNow = Number(nowParts.hour) * 60 + Number(nowParts.minute);
  // Before 03:00 RD, the expected result belongs to the previous calendar day.
  const expectedDrawDate = minutesNow >= drawStart
    ? localToday
    : minutesNow < 3 * 60
      ? new Date(localDateUtc.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      : "";
  const resultBehind = Boolean(expectedDrawDate) && latestDate < expectedDrawDate;
  const needsReview = heldCount > 0;
  const statusText = needsReview ? "REVISIÓN REQUERIDA" : resultBehind ? "RESULTADO PENDIENTE" : stale ? "FEED DESACTUALIZADO" : "FEED PUBLICADO";
  const warning = needsReview || resultBehind || stale;
  tag.textContent = statusText;
  tag.className = "operations-tag" + (warning ? " operations-tag-warning" : " operations-tag-safe");
  $("#operationsOverall").textContent = needsReview ? "Hay resultados pendientes de revisión" : resultBehind ? "El sorteo de hoy aún no aparece en el feed" : stale ? "Feed automático desactualizado" : "Último feed publicado recientemente";
  $("#operationsSummary").textContent = needsReview
    ? "La última ejecución dejó resultados retenidos. Revisa el resumen de GitHub Actions antes de incorporarlos."
    : resultBehind
      ? "El feed se pudo consultar, pero su último sorteo es anterior a la fecha esperada. Comprueba la ejecución programada y las fuentes externas."
      : stale
        ? "La última publicación del feed supera las 36 horas. Revisa la ejecución programada de GitHub Actions."
        : "El feed publicado por GitHub Actions se consulta localmente cada 15 minutos. Este indicador refleja la antigüedad del feed, no confirma por sí solo que el sorteo de hoy esté incorporado.";
  const domilotoUrl = feed.sources?.domiloto?.url;
  const laBancaUrl = feed.sources?.laBanca?.url;
  if (domilotoUrl) $("#domilotoSourceLink").href = domilotoUrl;
  if (laBancaUrl) $("#laBancaSourceLink").href = laBancaUrl;
}
async function syncAutomaticResults() {
  if (automaticSyncInProgress) return;
  automaticSyncInProgress = true;
  try {
    const response = await fetch("./data/automatic-results.json?refresh=" + Date.now(), { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const feed = await response.json();
    if (feed.schemaVersion !== 1 || !Array.isArray(feed.draws)) throw new Error("Formato de feed automático no reconocido.");
    renderAutomaticFeedStatus(feed);
    const pending = [];
    const held = [];
    for (const item of feed.draws) {
      if (state.draws.some(draw => draw.date === item.date)) {
        const existing = state.draws.find(draw => draw.date === item.date);
        const same = existing.universe === Number(item.universe) &&
          [...existing.numbers].sort((x,y)=>x-y).join(",") === [...item.numbers].sort((x,y)=>x-y).join(",");
        if (!same) held.push(item.date);
        continue;
      }
      if (state.calendar.some(entry => entry.date === item.date)) {
        held.push(item.date);
        continue;
      }
      const record = {
        id: crypto.randomUUID(),
        date: item.date,
        universe: Number(item.universe),
        numbers: [...item.numbers].map(Number).sort((x,y)=>x-y),
        source: item.source || "Verificación automática de dos fuentes",
        verification: item.verification,
        recordedAt: new Date().toISOString(),
        validation: "valid",
        imported: true
      };
      try {
        validateDraw(record, state.draws);
        if (record.verification?.status !== "secondary_match") throw new Error("El resultado no tiene doble verificación.");
        pending.push(record);
      } catch {
        held.push(item.date);
      }
    }
    if (pending.length) {
      state = incorporateDraws(state, pending);
      recordLearningUpdate();
      saveState(state);
      render();
      addOperationsEvent("Sincronización automática: " + pending.length + " nuevo(s) sorteo(s) incorporado(s) tras coincidencia de dos fuentes.", "success");
    }
    const latest = feed.draws.at(-1)?.date || "sin resultados";
    $("#automaticSyncState").textContent = pending.length ? pending.length + " nuevo(s)" : "Al día";
    $("#automaticSyncDetail").textContent = "Feed consultado " + new Date().toLocaleTimeString("es-DO", { hour: "2-digit", minute: "2-digit" }) + " · último resultado " + latest;
    if (held.length) addOperationsEvent("Se retuvo la incorporación de fechas con conflicto local: " + held.join(", "), "warning");
    if (Array.isArray(feed.held) && feed.held.length) {
      addOperationsEvent("El proceso externo mantiene " + feed.held.length + " fecha(s) en revisión por falta de coincidencia o validación.", "warning");
    }
  } catch (error) {
    $("#automaticSyncState").textContent = "No disponible";
    $("#automaticSyncDetail").textContent = "No se pudo leer el feed automático: " + error.message;
    addOperationsEvent("No se pudo sincronizar el feed automático: " + error.message, "warning");
  } finally {
    automaticSyncInProgress = false;
  }
}

async function bootstrapHistoricalData() {
  // Solo inicializa instalaciones realmente vacías. Nunca reemplaza datos locales.
  if (state.draws.length || state.calendar.length) return;
  const message = $("#predictionMessage");
  message.textContent = "Preparando el histórico inicial de KinoLab Next…";
  try {
    const response = await fetch("./data/historico-super-kino-tv-2025-12-06_2026-12-06.json", { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const payload = await response.json();
    const preview = previewHistoricalImport(payload, [], []);
    if (!preview.valid) throw new Error(preview.issues.slice(0, 3).join(" · "));
    const now = new Date().toISOString();
    const importedDraws = preview.records.map(record => ({
      ...record,
      id: crypto.randomUUID(),
      recordedAt: now,
      validation: "valid"
    }));
    state = incorporateDraws(state, importedDraws);
    state = { ...state, calendar: preview.calendarRecords };
    recordLearningUpdate();
    saveState(state);
    render();
    message.className = "form-message success";
    message.textContent = "Histórico inicial cargado: " + importedDraws.length +
      " sorteos y " + preview.calendarCount +
      " fechas de calendario. Se conservaron las etiquetas de verificación originales.";
  } catch (error) {
    message.className = "form-message error";
    message.textContent = "No se pudo preparar el histórico automáticamente: " + error.message +
      ". Puedes cargarlo desde la sección Sorteos.";
  }
}

bootstrapHistoricalData().then(() => syncAutomaticResults());
setInterval(syncAutomaticResults, 15 * 60 * 1000);