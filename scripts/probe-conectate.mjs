import { parseConectateHtml } from "../src/source-comparison.js";

const url = "https://www.conectate.com.do/loterias/leidsa/super-kino-tv/";
const response = await fetch(url, {
  headers: {
    "user-agent": "Mozilla/5.0 (compatible; KinoLab-Next-Validation/1.0)",
    accept: "text/html,application/xhtml+xml"
  },
  redirect: "follow",
  signal: AbortSignal.timeout(30000)
});
const html = await response.text();
const records = response.ok ? parseConectateHtml(html) : [];
console.log(JSON.stringify({
  requestedUrl: url,
  finalUrl: response.url,
  status: response.status,
  statusText: response.statusText,
  contentType: response.headers.get("content-type"),
  server: response.headers.get("server"),
  cfRay: response.headers.get("cf-ray"),
  requestId: response.headers.get("x-request-id"),
  htmlBytes: Buffer.byteLength(html),
  responseStart: html.slice(0, 1800),
  extractedRecords: records.length,
  records: records.map(record => ({ date: record.date, count: record.numbers.length, numbers: record.numbers }))
}, null, 2));
if (!response.ok) throw new Error(`Conéctate bloqueó la solicitud con HTTP ${response.status}; se registraron cabeceras y cuerpo para identificar el tipo de bloqueo.`);
if (!records.length) {
  throw new Error("La respuesta HTML no contiene resultados extraíbles. Hay que identificar la petición de datos usada por el calendario en el navegador.");
}
