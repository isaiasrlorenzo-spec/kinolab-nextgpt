const SOURCES = ["conectate", "laBanca"];
const MONTHS = {
  enero: "01", febrero: "02", marzo: "03", abril: "04",
  mayo: "05", junio: "06", julio: "07", agosto: "08",
  septiembre: "09", setiembre: "09", octubre: "10",
  noviembre: "11", diciembre: "12"
};

function validDate(date) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(date ?? "")) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === date;
}

function extractNumbers(fragment, pattern) {
  return [...fragment.matchAll(pattern)].map(match => Number(match[1]));
}

function parseSpanishDate(text) {
  const numeric = text.match(/\\b(\\d{1,2})[\\/.-](\\d{1,2})[\\/.-](\\d{4})\\b/);
  if (numeric) return `${numeric[3]}-${numeric[2].padStart(2, "0")}-${numeric[1].padStart(2, "0")}`;
  const named = text.toLocaleLowerCase("es").match(/\\b(\\d{1,2})\\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\\s+(\\d{4})\\b/);
  if (!named) return null;
  return `${named[3]}-${MONTHS[named[2]]}-${named[1].padStart(2, "0")}`;
}

function parseHtmlTree(html) {
  const root = { tag: "#root", parent: null, children: [], text: "" };
  const stack = [root];
  const voidTags = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
  const tokens = html.match(/<!--[\\s\\S]*?-->|<[^>]+>|[^<]+/g) || [];
  for (const token of tokens) {
    if (token.startsWith("<!--")) continue;
    if (/^<\\s*\\//.test(token)) {
      const tag = token.match(/^<\\s*\\/\\s*([\\w:-]+)/)?.[1]?.toLowerCase();
      if (tag) {
        for (let i = stack.length - 1; i > 0; i--) {
          if (stack[i].tag === tag) { stack.length = i; break; }
        }
      }
      continue;
    }
    if (/^<\\s*[!?]/.test(token)) continue;
    if (token.startsWith("<")) {
      const tag = token.match(/^<\\s*([\\w:-]+)/)?.[1]?.toLowerCase();
      if (!tag) continue;
      const node = { tag, parent: stack[stack.length - 1], children: [], text: "" };
      node.parent.children.push(node);
      if (!voidTags.has(tag) && !/\\/\\s*>$/.test(token)) stack.push(node);
      continue;
    }
    const parent = stack[stack.length - 1];
    if (parent.tag === "script" || parent.tag === "style" || parent.tag === "noscript") continue;
    parent.children.push({ tag: "#text", parent, children: [], text: token });
  }
  return root;
}

function nodeText(node) {
  if (node.tag === "#text") return node.text;
  return node.children.map(nodeText).join(" ");
}

function numericLeaves(node, output = []) {
  if (node.tag === "#text") {
    const value = node.text.trim();
    if (/^\\d{1,2}$/.test(value)) output.push(Number(value));
    return output;
  }
  for (const child of node.children) numericLeaves(child, output);
  return output;
}

/**
 * Lee filas renderizadas de Conéctate. Cada resultado debe estar agrupado
 * en un contenedor que incluya una fecha y exactamente 20 nodos numéricos.
 * Falla cerrado: no intenta adivinar ni completar números ausentes.
 */
export function parseConectateHtml(html) {
  const root = parseHtmlTree(html);
  const all = [];
  const walk = node => { all.push(node); for (const child of node.children) walk(child); };
  walk(root);
  const dateNodes = all.filter(node => node.tag !== "#text" && parseSpanishDate(nodeText(node)));
  const smallestDateNodes = dateNodes.filter(node =>
    !node.children.some(child => child.tag !== "#text" && parseSpanishDate(nodeText(child)))
  );
  const records = new Map();

  for (const dateNode of smallestDateNodes) {
    const date = parseSpanishDate(nodeText(dateNode));
    if (!validDate(date) || records.has(date)) continue;
    let container = dateNode;
    let numbers = [];
    while (container && container !== root) {
      numbers = numericLeaves(container);
      if (numbers.length === 20) break;
      container = container.parent;
    }
    if (!container || container === root || numbers.length !== 20) continue;
    if (new Set(numbers).size !== 20) continue;
    records.set(date, { source: "conectate", date, numbers });
  }
  return [...records.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function parseLaBancaHtml(html) {
  const records = [];
  const rows = html.matchAll(/<a class="row" href="[^"]*\\/(\\d{4}-\\d{2}-\\d{2})\\/">([\\s\\S]*?)<\\/a>/gi);
  for (const row of rows) {
    const date = row[1];
    const numbers = extractNumbers(row[2], /<span class="mini">(\\d{1,2})<\\/span>/gi);
    if (numbers.length) records.push({ source: "laBanca", date, numbers });
  }
  return records;
}

export function compareExternalDraws(records, { universeMax } = {}) {
  if (!Number.isInteger(universeMax) || universeMax < 20 || universeMax > 84) {
    return { status: "invalid-config", matched: false, importAllowed: false, reason: "universeMax debe ser un entero entre 20 y 84." };
  }
  if (!Array.isArray(records)) return { status: "invalid-input", matched: false, importAllowed: false, reason: "Se esperaba una lista de registros." };
  if (records.length !== 2) return { status: "incomplete", matched: false, importAllowed: false, reason: "Se requieren exactamente dos registros, uno por fuente." };
  const bySource = new Map(records.map(record => [record?.source, record]));
  if (SOURCES.some(source => !bySource.has(source)) || bySource.size !== 2) {
    return { status: "incomplete", matched: false, importAllowed: false, reason: "Se requieren registros únicos de Conéctate y La Banca." };
  }
  const [a, b] = SOURCES.map(source => bySource.get(source));
  const validate = record => {
    if (!validDate(record?.date)) return "Fecha inválida.";
    if (!Array.isArray(record?.numbers) || record.numbers.length !== 20) return "El sorteo debe contener exactamente 20 números.";
    if (record.numbers.some(n => !Number.isInteger(n) || n < 1 || n > universeMax)) return "Hay números fuera del universo permitido.";
    if (new Set(record.numbers).size !== 20) return "Hay números duplicados.";
    return null;
  };
  const invalid = [a, b].map(validate);
  if (invalid.some(Boolean)) return { status: "invalid-record", matched: false, importAllowed: false, reason: invalid.filter(Boolean).join(" ") };
  if (a.date !== b.date) return { status: "date-conflict", matched: false, importAllowed: false, dates: { conectate: a.date, laBanca: b.date }, reason: "Las fuentes no asignan el resultado a la misma fecha." };
  const left = [...a.numbers].sort((x, y) => x - y);
  const right = [...b.numbers].sort((x, y) => x - y);
  if (!left.every((number, index) => number === right[index])) {
    return { status: "number-conflict", matched: false, importAllowed: false, date: a.date, reason: "Las fuentes discrepan en uno o más números." };
  }
  return { status: "matched-pending-review", matched: true, importAllowed: false, date: a.date, numbers: left, sources: [...SOURCES], reason: "Las dos fuentes coinciden; la fecha y la procedencia aún requieren revisión. No se importa automáticamente." };
}

export function compareExternalHistories(conectateHtml, laBancaHtml, { universeMax } = {}) {
  const left = parseConectateHtml(conectateHtml);
  const right = parseLaBancaHtml(laBancaHtml);
  const rightByDate = new Map(right.map(record => [record.date, record]));
  const leftByDate = new Map(left.map(record => [record.date, record]));
  const overlapDates = [...leftByDate.keys()].filter(date => rightByDate.has(date)).sort();
  const comparisons = overlapDates.map(date => compareExternalDraws([leftByDate.get(date), rightByDate.get(date)], { universeMax }));
  return {
    conectateRecords: left.length,
    laBancaRecords: right.length,
    overlapDates,
    matchedDates: comparisons.filter(item => item.status === "matched-pending-review").map(item => item.date),
    conflictDates: comparisons.filter(item => item.status !== "matched-pending-review").map(item => ({ date: item.date, status: item.status, reason: item.reason })),
    importAllowed: false
  };
}
