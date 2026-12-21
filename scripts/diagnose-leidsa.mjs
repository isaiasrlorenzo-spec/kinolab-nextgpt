import { writeFile } from "node:fs/promises";

const sources = [
  { key: "officialResults", role: "primary", url: "https://www.leidsa.com/play/draw/leidsa-kinotv" },
  { key: "officialHome", role: "official-secondary-entry", url: "https://www.leidsa.com/" },
  { key: "loteriasHoy", role: "unofficial-cross-check-only", url: "https://loteriashoy.net/leidsa/leidsa-super-kino-tv/" },
  { key: "laBanca", role: "unofficial-cross-check-only", url: "https://labanca.do/loterias/leidsa/super-kino-tv/archivo/2026-12/" }
];

async function probe(source) {
  try {
    const response = await fetch(source.url, {
      headers: {
        "user-agent": "KinoLab-Next-Source-Diagnostic/1.0",
        "accept": "text/html,application/xhtml+xml"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(20000)
    });
    const html = await response.text();
    return {
      ...source,
      finalUrl: response.url,
      status: response.status,
      ok: response.ok,
      contentType: response.headers.get("content-type"),
      bytes: Buffer.byteLength(html),
      pageTitle: html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]?.replace(/\\s+/g, " ").trim() ?? null,
      cloudflareChallenge: /just a moment|cf-chl-|cloudflare/i.test(html.slice(0, 12000)),
      fetchedAt: new Date().toISOString(),
      html: source.key === "officialResults" ? html : undefined
    };
  } catch (error) {
    return {
      ...source,
      ok: false,
      error: error?.name === "TimeoutError" ? "timeout" : String(error?.message ?? error),
      fetchedAt: new Date().toISOString()
    };
  }
}

const results = await Promise.all(sources.map(probe));
const official = results.find(item => item.key === "officialResults");
const officialHtml = official?.html ?? "";
const links = [...officialHtml.matchAll(/(?:href|src)=["']([^"']+)["']/gi)]
  .map(match => match[1])
  .filter(value => /result|kino|api|ajax|draw|\\.js(?:\\?|$)/i.test(value));
const diagnostics = {
  generatedAt: new Date().toISOString(),
  purpose: "Read-only connectivity diagnostics. No draw numbers are parsed, validated, or imported.",
  officialAccess: official ? {
    url: official.url,
    finalUrl: official.finalUrl ?? null,
    status: official.status ?? null,
    ok: official.ok,
    contentType: official.contentType ?? null,
    bytes: official.bytes ?? 0,
    pageTitle: official.pageTitle ?? null,
    cloudflareChallenge: official.cloudflareChallenge ?? false,
    resultIdsFoundInHtml: [...new Set(officialHtml.match(/results\\/Leidsa\\/KinoTV\\/3_\\d+/g) || [])],
    candidateLinks: links.slice(0, 100)
  } : null,
  probes: results.map(({ html, ...item }) => item),
  importEnabled: false
};
await writeFile("leidsa-diagnostics.json", JSON.stringify(diagnostics, null, 2));
await writeFile("leidsa-page.html", officialHtml);
console.log(JSON.stringify(diagnostics, null, 2));
