import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { parseLaBancaHtml } from "../src/source-comparison.js";

const candidates = [
  { key: "loteriasDominicanas", url: "https://www.loteriasdominicanas.us/leidsa/super-kino-tv/historial" },
  { key: "premiosDeHoy", url: "https://premiosdehoy.com/resultados-super-kino-tv/" },
  { key: "domiloto", url: "https://domiloto.com/loterias/leidsa/kino-tv/" },
  { key: "laBanca", url: "https://labanca.do/loterias/leidsa/super-kino-tv/archivo/2026-12/" },
  { key: "leidsaOfficial", url: "https://www.leidsa.com/play/draw/leidsa-kinotv" }
];

const monthMap = {
  enero:"01", febrero:"02", marzo:"03", abril:"04", mayo:"05", junio:"06",
  julio:"07", agosto:"08", septiembre:"09", octubre:"10", noviembre:"11", diciembre:"12"
};
const shortMonthMap = {
  ene:"01", feb:"02", mar:"03", abr:"04", may:"05", jun:"06",
  jul:"07", ago:"08", sep:"09", oct:"10", nov:"11", dic:"12"
};

function stripTags(value) {
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}
function numbersFrom(value) {
  return (value.match(/\d{1,2}/g) || []).map(Number);
}
function validRecord(date, numbers) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && numbers.length === 20 &&
    new Set(numbers).size === 20 && numbers.every(n => Number.isInteger(n) && n >= 1 && n <= 84);
}
function parseDomiLoto(html) {
  const records = [];
  const items = html.matchAll(/<li\b[\s\S]*?<\/li>/gi);
  for (const item of items) {
    const block = item[0];
    const date = block.match(/<time\b[^>]*datetime="(20\d{2}-\d{2}-\d{2})"/i)?.[1];
    const label = block.match(/aria-label="Números:\s*([^"]+)"/i)?.[1];
    if (!date || !label) continue;
    const numbers = numbersFrom(label);
    if (validRecord(date, numbers)) records.push({ date, numbers });
  }
  return records;
}
function parseLoteriasDominicanas(html) {
  const records = [];
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const text = stripTags(row[1]);
    const match = text.match(/^(\d{1,2})\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s+del?\s+(20\d{2})\s+(.+)$/i);
    if (!match) continue;
    const date = match[3] + "-" + monthMap[match[2].toLowerCase()] + "-" + String(Number(match[1])).padStart(2,"0");
    const numbers = numbersFrom(match[4]);
    if (validRecord(date, numbers)) records.push({ date, numbers });
  }
  return records;
}
function parsePremiosDeHoy(html) {
  const records = [];
  const pageText = stripTags(html);
  const year = pageText.match(/(?:domingo|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado),?\s+\d{1,2}\s+de\s+\w+\s+de\s+(20\d{2})/i)?.[1] || "2026";
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const text = stripTags(row[1]);
    const match = text.match(/^(?:lun|mar|mié|mie|jue|vie|sáb|sab|dom)[,.]?\s+(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\s+(.+)$/i);
    if (!match) continue;
    const date = year + "-" + shortMonthMap[match[2].slice(0,3).toLowerCase()] + "-" + String(Number(match[1])).padStart(2,"0");
    const numbers = numbersFrom(match[3]);
    if (validRecord(date, numbers)) records.push({ date, numbers });
  }
  return records;
}

async function probe(source) {
  try {
    const response = await fetch(source.url, {
      headers: {
        "user-agent": "Mozilla/5.0 (compatible; KinoLab-SourceAudit/1.0)",
        "accept": "text/html,application/xhtml+xml"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(25000)
    });
    const html = await response.text();
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim() ?? null;
    const clean = stripTags(html.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," "));
    await writeFile("probe-" + source.key + ".html", html);
    let records = [];
    if (source.key === "domiloto") records = parseDomiLoto(html);
    if (source.key === "loteriasDominicanas") records = parseLoteriasDominicanas(html);
    if (source.key === "premiosDeHoy") records = parsePremiosDeHoy(html);
    if (source.key === "laBanca") records = parseLaBancaHtml(html);
    return {
      ...source, status: response.status, ok: response.ok, finalUrl: response.url,
      contentType: response.headers.get("content-type"), bytes: Buffer.byteLength(html),
      title, kinoMentions: (clean.match(/kino\s*tv|super\s*kino/gi)||[]).length,
      recordsExtracted: records.length, records,
      cloudflareChallenge: /just a moment|cf-chl-|cloudflare ray id/i.test(html.slice(0,20000)),
      sha256: createHash("sha256").update(html).digest("hex")
    };
  } catch (error) {
    return { ...source, ok: false, error: error?.name === "TimeoutError" ? "timeout" : String(error?.message ?? error), records: [] };
  }
}
const results = await Promise.all(candidates.map(probe));
const laBanca = results.find(item => item.key === "laBanca")?.records ?? [];
const comparisons = {};
for (const key of ["loteriasDominicanas","premiosDeHoy","domiloto"]) {
  const records = results.find(item => item.key === key)?.records ?? [];
  const secondary = new Map(laBanca.map(item => [item.date,item]));
  const overlaps = records.filter(item => secondary.has(item.date));
  const matched = overlaps.filter(item => [...item.numbers].sort((a,b)=>a-b).join(",") === [...secondary.get(item.date).numbers].sort((a,b)=>a-b).join(","));
  const mismatches = overlaps.filter(item => !matched.includes(item)).map(item => ({
    date:item.date,
    candidateNumbers:[...item.numbers].sort((a,b)=>a-b),
    laBancaNumbers:[...secondary.get(item.date).numbers].sort((a,b)=>a-b)
  }));
  comparisons[key] = {
    candidateRecords: records.length,
    laBancaRecords: laBanca.length,
    overlapDates: overlaps.map(item=>item.date).sort(),
    matchedDates: matched.map(item=>item.date).sort(),
    mismatches,
    matchRate: overlaps.length ? matched.length / overlaps.length : null
  };
}
const report = {
  generatedAt: new Date().toISOString(),
  purpose: "Read-only source access, extraction and cross-check. No production feed, historical records or predictions are modified.",
  results, comparisons
};
await writeFile("source-probe-report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
