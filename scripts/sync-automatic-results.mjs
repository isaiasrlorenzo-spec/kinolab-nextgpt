import { readFile, writeFile, mkdir, appendFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { compareExternalDraws, parseLaBancaHtml, parseDomiLotoHtml } from "../src/source-comparison.js";

const OUTPUT = new URL("../data/automatic-results.json", import.meta.url);
const SOURCES = {
  domiloto: "https://domiloto.com/loterias/leidsa/kino-tv/",
  laBanca: month => "https://labanca.do/loterias/leidsa/super-kino-tv/archivo/" + month + "/"
};

export function santoDomingoMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santo_Domingo", year: "numeric", month: "2-digit"
  }).formatToParts(now);
  const year = parts.find(part => part.type === "year").value;
  const month = parts.find(part => part.type === "month").value;
  return year + "-" + month;
}

function universeFor(date) {
  return date >= "2026-09-15" ? 84 : 80;
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function fetchHtmlWithRetry(url, fetchImpl = fetch, {
  attempts = 3,
  delayMs = 1000,
  sleep = wait
} = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        headers: {
          "user-agent": "KinoLab-Next-Automatic-Results/1.1",
          accept: "text/html,application/xhtml+xml",
          "cache-control": "no-cache, no-store, max-age=0",
          pragma: "no-cache"
        },
        redirect: "follow",
        signal: AbortSignal.timeout(25000)
      });
      if (!response.ok) {
        const error = new Error("HTTP " + response.status + " al consultar " + url);
        const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
        if (!retryable || attempt === attempts) throw error;
        lastError = error;
      } else {
        const type = response.headers.get("content-type") || "";
        if (type && !type.toLowerCase().includes("text/html")) {
          throw new Error("Respuesta no HTML desde " + url);
        }
        const html = await response.text();
        if (html.length < 500) throw new Error("Respuesta incompleta desde " + url);
        return html;
      }
    } catch (error) {
      lastError = error;
      const isHttpClientError = /^HTTP 4\d\d/.test(error?.message || "") &&
        !/^HTTP (408|429)/.test(error.message);
      if (isHttpClientError || attempt === attempts) throw error;
    }
    await sleep(delayMs * (2 ** (attempt - 1)));
  }
  throw lastError || new Error("No fue posible consultar " + url);
}

async function readPrevious() {
  try {
    return JSON.parse(await readFile(OUTPUT, "utf8"));
  } catch {
    return { schemaVersion: 1, draws: [] };
  }
}

export async function buildAutomaticFeed({ fetchImpl = fetch, previous = { schemaVersion: 1, draws: [] }, now = new Date() } = {}) {
  const month = santoDomingoMonth(now);
  const urls = {
    domiloto: SOURCES.domiloto,
    laBanca: SOURCES.laBanca(month),
    laBancaLatest: "https://labanca.do/loterias/leidsa/super-kino-tv/"
  };
  // Per-run cache-busting plus no-cache headers avoids stale provider pages.
  const freshUrl = url => {
    const parsed = new URL(url);
    parsed.searchParams.set("_kinolab_refresh", String(now.getTime()));
    return parsed.toString();
  };
  const fetched = await Promise.allSettled([
    fetchHtmlWithRetry(freshUrl(urls.domiloto), fetchImpl),
    fetchHtmlWithRetry(freshUrl(urls.laBanca), fetchImpl),
    fetchHtmlWithRetry(freshUrl(urls.laBancaLatest), fetchImpl)
  ]);
  const labels = ["DomiLoto", "La Banca (archivo)", "La Banca (último resultado)"];
  fetched.forEach((result, index) => {
    console.log(labels[index] + ": " +
      (result.status === "fulfilled" ? "consulta HTTP completada" : "ERROR: " + result.reason.message));
  });
  if (fetched[0].status === "rejected" || (fetched[1].status === "rejected" && fetched[2].status === "rejected")) {
    throw new Error("No se pudo consultar DomiLoto o ninguna página de La Banca; se reintentará en la próxima comprobación.");
  }
  const leftHtml = fetched[0].value;
  const bancaHtml = fetched.slice(1).filter(result => result.status === "fulfilled").map(result => result.value);
  const left = parseDomiLotoHtml(leftHtml);
  const rightByKey = new Map();
  for (const html of bancaHtml) {
    for (const record of parseLaBancaHtml(html)) rightByKey.set(record.date, record);
  }
  const right = [...rightByKey.values()];
  const latestDate = records => records.map(record => record.date).sort().at(-1) || null;
  console.log("Registros extraídos: DomiLoto=" + left.length + " (último " + latestDate(left) +
    "), La Banca=" + right.length + " (último " + latestDate(right) + ")");
  const rightByDate = new Map(right.map(record => [record.date, record]));
  const leftByDate = new Map(left.map(record => [record.date, record]));
  const overlaps = [...leftByDate.keys()].filter(date => rightByDate.has(date)).sort();
  const matched = [];
  const held = [];

  for (const date of overlaps) {
    const comparison = compareExternalDraws([leftByDate.get(date), rightByDate.get(date)], {
      universeMax: universeFor(date)
    });
    if (comparison.status !== "matched-pending-review") {
      held.push({ date, status: comparison.status, reason: comparison.reason });
      continue;
    }
    matched.push({
      date,
      universe: universeFor(date),
      numbers: comparison.numbers,
      source: "Verificación automática: DomiLoto + La Banca",
      verification: {
        status: "secondary_match",
        primarySource: "DomiLoto (fuente externa)",
        secondarySource: { name: "La Banca", url: urls.laBanca },
        checkedAt: now.toISOString()
      },
      sources: urls
    });
  }

  const oldDraws = Array.isArray(previous.draws) ? previous.draws : [];
  const byDate = new Map(oldDraws.map(draw => [draw.date, draw]));
  const added = [];
  for (const draw of matched) {
    if (byDate.has(draw.date)) {
      const old = byDate.get(draw.date);
      const same = old.universe === draw.universe &&
        Array.isArray(old.numbers) &&
        [...old.numbers].sort((a,b)=>a-b).join(",") === draw.numbers.join(",");
      if (!same) held.push({ date: draw.date, status: "existing-record-conflict", reason: "El feed ya contiene un resultado distinto; no se sobrescribe." });
      continue;
    }
    byDate.set(draw.date, draw);
    added.push(draw.date);
  }

  const feed = {
    schemaVersion: 1,
    generatedAt: now.toISOString(),
    timeZone: "America/Santo_Domingo",
    schedule: "01:30 UTC (21:30 America/Santo_Domingo)",
    policy: {
      sourceAgreementRequired: true,
      requireSameDate: true,
      requireExactly20UniqueNumbers: true,
      validateUniverseByDrawDate: true,
      overwriteExistingDates: false,
      modifyPredictions: false
    },
    sources: {
      domiloto: { url: urls.domiloto, sha256: createHash("sha256").update(leftHtml).digest("hex") },
      laBanca: {
        url: urls.laBanca,
        latestUrl: urls.laBancaLatest,
        sha256: createHash("sha256").update(bancaHtml.join("\n<!-- KinoLab source boundary -->\n")).digest("hex")
      }
    },
    sourceChecks: {
      domiloto: { status: "fetched", records: left.length },
      laBanca: {
        status: "fetched",
        records: right.length,
        archiveStatus: fetched[1].status,
        latestPageStatus: fetched[2].status
      }
    },
    matchedDates: overlaps.filter(date => matched.some(item => item.date === date)),
    held,
    newlyAddedDates: added,
    draws: [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date))
  };
  return feed;
}

if (process.argv[1] && new URL("file://" + process.argv[1]).href === import.meta.url) {
  const previous = await readPrevious();
  const feed = await buildAutomaticFeed({ previous });
  await mkdir(new URL("../data/", import.meta.url), { recursive: true });
  const previousMatched = JSON.stringify(previous.matchedDates || []);
  const nextMatched = JSON.stringify(feed.matchedDates || []);
  const previousHeld = JSON.stringify(previous.held || []);
  const nextHeld = JSON.stringify(feed.held || []);
  const meaningfulChange = feed.newlyAddedDates.length > 0 ||
    previousMatched !== nextMatched || previousHeld !== nextHeld;
  if (meaningfulChange) {
    await writeFile(OUTPUT, JSON.stringify(feed, null, 2) + "\n");
  } else {
    console.log("Sin cambios verificables en el feed; se conserva el archivo para evitar commits repetitivos.");
  }
  const summary = {
    generatedAt: feed.generatedAt,
    matchedDates: feed.matchedDates,
    sourceChecks: feed.sourceChecks,
    newlyAddedDates: feed.newlyAddedDates,
    held: feed.held,
    totalPublishedDraws: feed.draws.length
  };
  console.log(JSON.stringify(summary, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) {
    const lines = [
      "## KinoLab · Informe de sincronización",
      "",
      "- Fecha de ejecución: " + summary.generatedAt,
      "- Fechas coincidentes entre ambas fuentes: " + summary.matchedDates.length,
      "- Nuevos resultados incorporados: " + (summary.newlyAddedDates.length ? summary.newlyAddedDates.join(", ") : "ninguno"),
      "- Registros retenidos para revisión: " + summary.held.length,
      "- Total de sorteos en el feed: " + summary.totalPublishedDraws,
      "- Histórico y predicciones: sin modificaciones",
      ""
    ];
    await appendFile(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
  }
}
