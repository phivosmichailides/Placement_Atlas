/* A small, read-only .xlsx reader: first-party, no dependency, nothing leaves the browser.
 * An .xlsx file is a zip of XML. Only cell text is read; formulas, macros, links and styles are ignored. */
const LIMITS = { file: 20e6, entries: 400, inflated: 120e6 };
const decoder = new TextDecoder();

async function inflate(bytes, budget) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > budget.left) { await reader.cancel(); throw new Error('This spreadsheet expands to far more data than expected, so it was not opened.'); }
    chunks.push(value);
  }
  budget.left -= size;
  const out = new Uint8Array(size); let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

function directory(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('This file is not a readable .xlsx spreadsheet.');
  const count = view.getUint16(end + 10, true); let p = view.getUint32(end + 16, true);
  if (count > LIMITS.entries) throw new Error('This spreadsheet has an unusual structure and was not opened.');
  const files = new Map();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) throw new Error('This spreadsheet is damaged.');
    const nameLength = view.getUint16(p + 28, true), extra = view.getUint16(p + 30, true), comment = view.getUint16(p + 32, true);
    files.set(decoder.decode(bytes.subarray(p + 46, p + 46 + nameLength)), {
      method: view.getUint16(p + 10, true), size: view.getUint32(p + 20, true), at: view.getUint32(p + 42, true)
    });
    p += 46 + nameLength + extra + comment;
  }
  return { view, files };
}

const unescapeXML = s => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e) => {
  if (e[0] === '#') { const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; }
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
}).replace(/_x([0-9A-F]{4})_/gi, (_, h) => { const c = parseInt(h, 16); return c < 32 ? ' ' : String.fromCharCode(c); });

const textRuns = xml => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g)].map(m => unescapeXML(m[1] || '')).join('');
const column = ref => [...ref.replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

/** @returns {Promise<{name:string, rows:string[][]}[]>} every worksheet, as rows of text */
export async function readXLSX(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length > LIMITS.file) throw new Error('This file is larger than 20 MB. Export a single foundation school or scheme list and try again.');
  const { view, files } = directory(bytes), budget = { left: LIMITS.inflated };
  const read = async name => {
    const f = files.get(name); if (!f) return '';
    const start = f.at + 30 + view.getUint16(f.at + 26, true) + view.getUint16(f.at + 28, true);
    const raw = bytes.subarray(start, start + f.size);
    if (f.method === 0) return decoder.decode(raw);
    if (f.method === 8) return decoder.decode(await inflate(raw, budget));
    throw new Error('This spreadsheet uses a compression type that is not supported.');
  };
  const workbook = await read('xl/workbook.xml');
  if (!workbook) throw new Error('This file is not a readable .xlsx spreadsheet.');
  const rels = new Map([...(await read('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map(m => [/\bId="([^"]+)"/.exec(m[0])?.[1], /\bTarget="([^"]+)"/.exec(m[0])?.[1]]));
  const shared = [...(await read('xl/sharedStrings.xml')).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(m => textRuns(m[1] || ''));
  const sheets = [];
  for (const m of workbook.matchAll(/<sheet\b[^>]*>/g)) {
    const target = rels.get(/\br:id="([^"]+)"/.exec(m[0])?.[1]); if (!target) continue;
    const xml = await read(target.startsWith('/') ? target.slice(1) : `xl/${target}`), rows = [];
    for (const r of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const row = []; let next = 0;
      for (const c of (r[1] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = /\br="([A-Z]+\d+)"/.exec(c[1])?.[1], type = /\bt="(\w+)"/.exec(c[1])?.[1], at = ref ? column(ref) : next;
        if (at > 2000) throw new Error('This spreadsheet has too many columns.');
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(c[2] || '')?.[1] ?? '';
        while (row.length < at) row.push('');
        row[at] = type === 's' ? shared[Number(v)] ?? '' : type === 'inlineStr' ? textRuns(c[2] || '') : type === 'b' ? (v === '1' ? 'Yes' : 'No') : unescapeXML(v);
        next = at + 1;
      }
      rows.push(row);
    }
    sheets.push({ name: unescapeXML(/\bname="([^"]*)"/.exec(m[0])?.[1] || 'Sheet'), rows });
  }
  return sheets;
}
