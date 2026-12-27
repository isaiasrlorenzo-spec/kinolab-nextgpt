import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { compareExternalDraws, parseLaBancaHtml, parseLoteriasHoyHtml } from "../src/source-comparison.js";

const OUTPUT = new URL("../data/automatic-results.json", import.meta.url);
const SOURCES = {
  loteriasHoy: "https://loteriashoy.net/leidsa/leidsa-super-kino-tv/",
  laBanca: month => `https://labanca.do/loterias/leidsa/super-kino-tv/archivo/${month}/`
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

async function fetchHtml(url, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: { "user-agent": "KinoLab-Next-Automatic-Results/1.0", accept: "text/html,application/xhtml+xml" },
    redirect: "follow",
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} al consultar ${url}`);
  const type = response.headers.get("content-type") || "";
  if (type && !type.toLowerCase().includes("text/html")) throw new Error(`Respuesta no HTML desde ${url}`);
  const html = await response.text();
  if (html.length < 500) throw new Error(`Respuesta incompleta desde ${url}`);
  return html;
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
  const urls = { loteriasHoy: SOURCES.loteriasHoy, laBanca: SOURCES.laBanca(month) };
  const [leftHtml, rightHtml] = await Promise.all([
    fetchHtml(urls.loteriasHoy, fetchImpl),
    fetchHtml(urls.laBanca, fetchImpl)
  ]);
  const left = parseLoteriasHoyHtml(leftHtml);
  const right = parseLaBancaHtml(rightHtml);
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
      source: "Verificación automática: Loterías Hoy + La Banca",
      verification: {
        status: "secondary_match",
        primarySource: "Loterías Hoy (fuente externa)",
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
      loteriasHoy: { url: urls.loteriasHoy, sha256: createHash("sha256").update(leftHtml).digest("hex") },
      laBanca: { url: urls.laBanca, sha256: createHash("sha256").update(rightHtml).digest("hex") }
    },
    matchedDates: overlaps.filter(date => matched.some(item => item.date === date)),
    held,
    newlyAddedDates: added,
    draws: [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date))
  };
  return feed;
}

if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) {
  const previous = await readPrevious();
  const feed = await buildAutomaticFeed({ previous });
  await mkdir(new URL("../data/", import.meta.url), { recursive: true });
  await writeFile(OUTPUT, JSON.stringify(feed, null, 2) + "\n");
  console.log(JSON.stringify({
    generatedAt: feed.generatedAt,
    matchedDates: feed.matchedDates,
    newlyAddedDates: feed.newlyAddedDates,
    held: feed.held,
    totalPublishedDraws: feed.draws.length
  }, null, 2));
}
