export const LEIDSA_RESULT_URL = "https://www.leidsa.com/play/draw/leidsa-kinotv";

/**
 * Comprueba que el navegador puede leer una página pública de resultados.
 * No interpreta ni importa números: la extracción se implementará tras validar
 * el acceso y estudiar el HTML real servido por LEIDSA.
 */
export async function probeLeidsaConnection(fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== "function") {
    const error = new Error("Este navegador no dispone de una función fetch compatible.");
    error.code = "FETCH_UNAVAILABLE";
    throw error;
  }

  let response;
  try {
    response = await fetchImpl(LEIDSA_RESULT_URL, {
      method: "GET",
      cache: "no-store",
      headers: { Accept: "text/html" }
    });
  } catch (cause) {
    const error = new Error(
      "El navegador no permitió leer la página de LEIDSA. Puede tratarse de una restricción CORS o de conectividad; el siguiente paso será probar un intermediario seguro."
    );
    error.code = "CORS";
    error.cause = cause;
    throw error;
  }

  if (!response || !response.ok) {
    const error = new Error("LEIDSA respondió con un estado HTTP " + (response?.status ?? "desconocido") + ".");
    error.code = "HTTP_ERROR";
    error.status = response?.status ?? null;
    throw error;
  }

  const contentType = response.headers?.get?.("content-type") || "";
  if (contentType && !contentType.toLowerCase().includes("text/html")) {
    const error = new Error("La dirección respondió, pero el contenido no parece ser una página HTML de resultados.");
    error.code = "UNEXPECTED_CONTENT";
    throw error;
  }

  const html = await response.text();
  if (!html || html.length < 100) {
    const error = new Error("LEIDSA respondió, pero el contenido recibido está vacío o incompleto.");
    error.code = "EMPTY_RESPONSE";
    throw error;
  }

  const title = html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1]
    ?.replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .trim() || "Página de resultados LEIDSA";

  return {
    ok: true,
    status: response.status,
    title,
    bytes: new TextEncoder().encode(html).length,
    checkedAt: new Date().toISOString(),
    dataImported: false
  };
}

/**
 * Devuelve la siguiente comprobación programada, no solo la hora del sorteo.
 * KinoLab consulta cada diez minutos desde el inicio de cada ventana hasta
 * las 02:00 del día siguiente, en hora de República Dominicana.
 */
export function nextScheduledSync(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santo_Domingo",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now).map(part => [part.type, part.value]));
  const base = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));

  for (let offset = 0; offset <= 8; offset += 1) {
    const day = new Date(base);
    day.setUTCDate(base.getUTCDate() + offset);
    const startMinute = day.getUTCDay() === 0 ? 16 * 60 + 30 : 21 * 60 + 30;
    const endMinute = 26 * 60 + 50;

    for (let minuteOfWindow = startMinute; minuteOfWindow <= endMinute; minuteOfWindow += 10) {
      const dayOffset = Math.floor(minuteOfWindow / (24 * 60));
      const minuteOfDay = minuteOfWindow % (24 * 60);
      const candidateDay = new Date(day);
      candidateDay.setUTCDate(day.getUTCDate() + dayOffset);
      const candidate = new Date(Date.UTC(
        candidateDay.getUTCFullYear(), candidateDay.getUTCMonth(), candidateDay.getUTCDate(),
        Math.floor(minuteOfDay / 60) + 4, minuteOfDay % 60
      ));
      if (candidate > now) return candidate;
    }
  }
  return null;
}
