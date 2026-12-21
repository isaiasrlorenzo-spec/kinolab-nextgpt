import { writeFile } from "node:fs/promises";

const target = "https://www.leidsa.com/play/draw/leidsa-kinotv";
const response = await fetch(target, {
  headers: {
    "user-agent": "KinoLab-Next-Source-Diagnostic/1.0",
    "accept": "text/html,application/xhtml+xml"
  },
  redirect: "follow",
  signal: AbortSignal.timeout(30000)
});
const html = await response.text();

const links = [...html.matchAll(/(?:href|src)=["']([^"']+)["']/gi)]
  .map(match => match[1])
  .filter(value => /result|kino|api|ajax|draw|\.js(?:\?|$)/i.test(value));
const resultIds = [...new Set(html.match(/(?:results\\/Leidsa\\/KinoTV\\/3_\\d+)/g) || [])];
const scripts = [...new Set(links.filter(value => /\\.js(?:\\?|$)/i.test(value)))];
const diagnostics = {
  requestedUrl: target,
  finalUrl: response.url,
  status: response.status,
  contentType: response.headers.get("content-type"),
  bytes: Buffer.byteLength(html),
  fetchedAt: new Date().toISOString(),
  pageTitle: html.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/i)?.[1]?.replace(/\\s+/g, " ").trim() ?? null,
  resultIds,
  candidateLinks: links.slice(0, 150),
  scriptSources: scripts.slice(0, 80),
  keywordMatches: [...new Set((html.match(/.{0,100}(?:api|ajax|result|draw|kino).{0,140}/gi) || []).slice(0, 100))]
};
await writeFile("leidsa-diagnostics.json", JSON.stringify(diagnostics, null, 2));
await writeFile("leidsa-page.html", html);
console.log(JSON.stringify({ ...diagnostics, candidateLinks: links.length, scriptSources: scripts.length }, null, 2));
if (!response.ok) process.exitCode = 1;
