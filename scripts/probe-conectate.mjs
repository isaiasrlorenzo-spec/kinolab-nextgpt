import { parseConectateHtml } from "../src/source-comparison.js";

const url = "https://www.conectate.com.do/loterias/leidsa/super-kino-tv/";
const response = await fetch(url, {
  headers: {
    "user-agent": "KinoLab-Next-Conectate-Probe/1.0",
    accept: "text/html,application/xhtml+xml"
  },
  redirect: "follow",
  signal: AbortSignal.timeout(30000)
});
if (!response.ok) throw new Error(`Conéctate respondió HTTP ${response.status}`);
const html = await response.text();
const records = parseConectateHtml(html);
console.log(JSON.stringify({
  url: response.url,
  status: response.status,
  contentType: response.headers.get("content-type"),
  htmlBytes: Buffer.byteLength(html),
  extractedRecords: records.length,
  records: records.map(record => ({ date: record.date, count: record.numbers.length, numbers: record.numbers }))
}, null, 2));
if (!records.length) {
  throw new Error("La respuesta HTML directa no contiene bloques de resultados que el lector pueda extraer. Puede que los números se carguen después mediante JavaScript o una API.");
}
