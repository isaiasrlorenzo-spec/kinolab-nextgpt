import test from "node:test";
import assert from "node:assert/strict";
import { fetchHtmlWithRetry } from "../scripts/sync-automatic-results.mjs";

test("temporary HTTP 503 is retried and succeeds", async () => {
  let calls = 0;
  const delays = [];
  const fetchImpl = async () => {
    calls += 1;
    if (calls === 1) return new Response("temporary", { status: 503 });
    return new Response("x".repeat(600), { status: 200, headers: { "content-type": "text/html" } });
  };
  const html = await fetchHtmlWithRetry("https://example.test", fetchImpl, {
    sleep: async ms => delays.push(ms)
  });
  assert.equal(html.length, 600);
  assert.equal(calls, 2);
  assert.deepEqual(delays, [1000]);
});

test("HTTP 403 is not retried", async () => {
  let calls = 0;
  await assert.rejects(
    fetchHtmlWithRetry("https://example.test", async () => {
      calls += 1;
      return new Response("forbidden", { status: 403 });
    }, { sleep: async () => {} }),
    /HTTP 403/
  );
  assert.equal(calls, 1);
});

test("network failures use bounded exponential backoff", async () => {
  let calls = 0;
  const delays = [];
  await assert.rejects(
    fetchHtmlWithRetry("https://example.test", async () => {
      calls += 1;
      throw new Error("network unavailable");
    }, { sleep: async ms => delays.push(ms) }),
    /network unavailable/
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [1000, 2000]);
});
