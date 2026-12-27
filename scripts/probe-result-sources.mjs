import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const candidates = [
  { key: "loteriasDominicanas", url: "https://www.loteriasdominicanas.us/leidsa/super-kino-tv/historial" },
  { key: "premiosDeHoy", url: "https://premiosdehoy.com/resultados-super-kino-tv/" },
  { key: "domiloto", url: "https://domiloto.com/loterias/leidsa/kino-tv/" },
  { key: "laBanca", url: "https://labanca.do/loterias/leidsa/super-kino-tv/archivo/2026-12/" },
  { key: "leidsaOfficial", url: "https://www.leidsa.com/play/draw/leidsa-kinotv" }
];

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
    const title = html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]?.replace(/<[^>]+>/g,"").replace(/\\s+/g," ").trim() ?? null;
    const clean = html
      .replace(/<script[\\s\\S]*?<\\/script>/gi," ")
      .replace(/<style[\\s\\S]*?<\\/style>/gi," ")
      .replace(/<[^>]+>/g," ")
      .replace(/&nbsp;|&#160;/gi," ")
      .replace(/&amp;/gi,"&")
      .replace(/&#(\\d+);/g,(_,n)=>String.fromCharCode(Number(n)))
      .replace(/\\s+/g," ");
    await writeFile("probe-" + source.key + ".html", html);
    return {
      ...source, status: response.status, ok: response.ok, finalUrl: response.url,
      contentType: response.headers.get("content-type"), bytes: Buffer.byteLength(html),
      title, kinoMentions: (clean.match(/kino\\s*tv|super\\s*kino/gi)||[]).length,
      dateMentions: (clean.match(/(?:20\\d{2}-\\d{2}-\\d{2}|\\d{1,2}\\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\\s+del?\\s+20\\d{2}|(?:lun|mar|mié|mie|jue|vie|sáb|sab|dom)[,.]?\\s+\\d{1,2}\\s+(?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\\s+20\\d{2})/gi)||[]).slice(0,20),
      hasTwentyNumberRun: /(?:\\b(?:0?[1-9]|[1-7]\\d|8[0-4])\\b[\\s,|-]*){20}/.test(clean),
      cloudflareChallenge: /just a moment|cf-chl-|cloudflare ray id/i.test(html.slice(0,20000)),
      sha256: createHash("sha256").update(html).digest("hex")
    };
  } catch (error) {
    return { ...source, ok: false, error: error?.name === "TimeoutError" ? "timeout" : String(error?.message ?? error) };
  }
}
const results = await Promise.all(candidates.map(probe));
const report = {
  generatedAt: new Date().toISOString(),
  purpose: "Read-only candidate-source access and content diagnostics; no historical feed or predictions are modified.",
  results
};
await writeFile("source-probe-report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
