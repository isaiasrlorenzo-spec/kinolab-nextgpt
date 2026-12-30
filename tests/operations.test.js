import test from "node:test";
import assert from "node:assert/strict";
import { LEIDSA_RESULT_URL, probeLeidsaConnection } from "../src/operations.js";

const html = "<!doctype html><html><head><title>Leidsa KinoTV Resultados</title></head><body>" + "x".repeat(150) + "</body></html>";

test("LEIDSA probe requests the official results page without importing data", async () => {
  let requestedUrl = "";
  const result = await probeLeidsaConnection(async (url, options) => {
    requestedUrl = url;
    assert.equal(options.cache, "no-store");
    return {
      ok: true,
      status: 200,
      headers: { get: () => "text/html; charset=utf-8" },
      text: async () => html
    };
  });

  assert.equal(requestedUrl, LEIDSA_RESULT_URL);
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.title, "Leidsa KinoTV Resultados");
  assert.equal(result.dataImported, false);
  assert.ok(result.bytes > 100);
});

test("LEIDSA probe reports browser/network access restrictions clearly", async () => {
  await assert.rejects(
    () => probeLeidsaConnection(async () => { throw new TypeError("Failed to fetch"); }),
    error => error.code === "CORS" && /intermediario seguro/.test(error.message)
  );
});

test("LEIDSA probe rejects non-success HTTP responses", async () => {
  await assert.rejects(
    () => probeLeidsaConnection(async () => ({
      ok: false, status: 503, headers: { get: () => "text/html" }, text: async () => "unavailable"
    })),
    error => error.code === "HTTP_ERROR" && error.status === 503
  );
});

test("next automatic check advances every ten minutes inside the evening window", async () => {
  const { nextScheduledSync } = await import("../src/operations.js");
  const now = new Date("2026-12-30T02:01:00.000Z"); // Tue 22:01 RD.
  assert.equal(nextScheduledSync(now).toISOString(), "2026-12-30T02:10:00.000Z");
});

test("next automatic check uses the Sunday 16:30 draw window", async () => {
  const { nextScheduledSync } = await import("../src/operations.js");
  const now = new Date("2026-12-27T20:31:00.000Z"); // Sun 16:31 RD.
  assert.equal(nextScheduledSync(now).toISOString(), "2026-12-27T20:40:00.000Z");
});
