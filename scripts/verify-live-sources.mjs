import { fetchHtmlWithRetry } from "./sync-automatic-results.mjs";
import { parseDomiLotoHtml, parseLaBancaHtml, compareExternalDraws } from "../src/source-comparison.js";

const targetDate = process.env.KINOLAB_LIVE_TEST_DATE || "2026-12-29";
const refresh = url => {
  const parsed = new URL(url);
  parsed.searchParams.set("_kinolab_live_check", String(Date.now()));
  return parsed.toString();
};
const urls = {
  domiloto: "https://domiloto.com/loterias/leidsa/kino-tv/",
  laBancaArchive: "https://labanca.do/loterias/leidsa/super-kino-tv/archivo/2026-12/",
  laBancaLatest: "https://labanca.do/loterias/leidsa/super-kino-tv/"
};

const [domiHtml, archiveHtml, latestHtml] = await Promise.all([
  fetchHtmlWithRetry(refresh(urls.domiloto)),
  fetchHtmlWithRetry(refresh(urls.laBancaArchive)),
  fetchHtmlWithRetry(refresh(urls.laBancaLatest))
]);
const domi = parseDomiLotoHtml(domiHtml).filter(record => record.date === targetDate);
const bancaByDate = new Map();
for (const record of [...parseLaBancaHtml(archiveHtml), ...parseLaBancaHtml(latestHtml)]) {
  if (record.date === targetDate) bancaByDate.set(record.date, record);
}
const banca = [...bancaByDate.values()];
const comparison = compareExternalDraws([...domi, ...banca], { universeMax: 84 });
const report = {
  targetDate,
  domilotoRecordsForDate: domi.length,
  laBancaRecordsForDate: banca.length,
  domilotoNumbers: domi[0]?.numbers ?? null,
  laBancaNumbers: banca[0]?.numbers ?? null,
  comparison: comparison.status,
  matched: comparison.matched,
  importAllowed: comparison.importAllowed
};
console.log(JSON.stringify(report, null, 2));
if (!comparison.matched || comparison.status !== "matched-pending-review") {
  throw new Error("La validación en vivo no confirmó la misma fecha y los mismos 20 números en ambas fuentes.");
}
