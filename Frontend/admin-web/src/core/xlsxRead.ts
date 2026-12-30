/**
 * xlsxRead.ts (batch 66): reads the first sheet of an .xlsx file in the browser, without a library, so an import
 * window can show the rows before anything is sent to the server. An .xlsx is a zip; its parts are inflated with the
 * browser's DecompressionStream. Values come back as text; date cells (Excel day numbers) are turned into
 * YYYY-MM-DD when the column is listed in `dateColumns`.
 */

export interface SheetData { header: string[]; rows: { row: number; cells: string[] }[] }

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const out = new Response(new Blob([data as BlobPart]).stream().pipeThrough(ds));
  return new Uint8Array(await out.arrayBuffer());
}

/** Every file in the zip, by name (read through the central directory). */
async function unzip(buf: ArrayBuffer, want: (name: string) => boolean): Promise<Record<string, string>> {
  const b = new Uint8Array(buf); const v = new DataView(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('This is not an Excel (.xlsx) file.');
  const count = v.getUint16(eocd + 10, true); let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder(); const out: Record<string, string> = {};
  for (let k = 0; k < count; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true);
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (!want(name)) continue;
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = b.subarray(start, start + csize);
    out[name] = dec.decode(method === 0 ? raw : await inflate(raw));
  }
  return out;
}

const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const texts = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join('');
const colIndex = (ref: string) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };

/** Excel day number -> YYYY-MM-DD (1900 date system). */
export function excelDate(n: number): string {
  const ms = Math.round((n - 25569) * 86400 * 1000);
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
}

export async function readXlsx(file: File, dateColumns: string[] = []): Promise<SheetData> {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read the file here. It is still checked when you import.');
  const parts = await unzip(await file.arrayBuffer(), (n) => n === 'xl/sharedStrings.xml' || n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n.startsWith('xl/worksheets/sheet'));
  // first sheet in the workbook order
  let sheetPath = '';
  const first = parts['xl/workbook.xml']?.match(/<sheet\b[^>]*r:id="([^"]+)"/);
  if (first && parts['xl/_rels/workbook.xml.rels']) {
    const rel = parts['xl/_rels/workbook.xml.rels'].match(new RegExp(`<Relationship\\b[^>]*Id="${first[1]}"[^>]*Target="([^"]+)"`)) ??
      parts['xl/_rels/workbook.xml.rels'].match(new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${first[1]}"`));
    if (rel) sheetPath = rel[1].startsWith('/') ? rel[1].slice(1) : `xl/${rel[1].replace(/^\.\//, '')}`;
  }
  const sheet = parts[sheetPath] ?? parts['xl/worksheets/sheet1.xml'] ?? Object.entries(parts).find(([k]) => k.startsWith('xl/worksheets/sheet'))?.[1];
  if (!sheet) throw new Error('The file has no sheet.');
  const shared = parts['xl/sharedStrings.xml'] ? [...parts['xl/sharedStrings.xml'].matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1])) : [];

  const grid: { row: number; cells: string[]; nums: (number | null)[] }[] = [];
  for (const rm of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const rn = Number(rm[1].match(/\br="(\d+)"/)?.[1] ?? grid.length + 1);
    const cells: string[] = []; const nums: (number | null)[] = [];
    let next = 0;
    for (const cm of (rm[2] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]; const inner = cm[2] ?? '';
      const ref = attrs.match(/\br="([A-Z]+)\d*"/)?.[1];
      const ci = ref ? colIndex(ref) : next; next = ci + 1;
      const t = attrs.match(/\bt="(\w+)"/)?.[1];
      const vm = inner.match(/<v>([\s\S]*?)<\/v>/); const raw = vm ? unesc(vm[1]) : '';
      let val = raw; let num: number | null = null;
      if (t === 's') val = shared[Number(raw)] ?? '';
      else if (t === 'inlineStr') val = texts(inner);
      else if (t === 'b') val = raw === '1' ? 'TRUE' : 'FALSE';
      else if (t !== 'str' && t !== 'e' && raw !== '' && !Number.isNaN(Number(raw))) num = Number(raw);
      cells[ci] = val.trim(); nums[ci] = num;
    }
    grid.push({ row: rn, cells, nums });
  }
  const head = grid.find((g) => g.cells.some((c) => c));
  if (!head) return { header: [], rows: [] };
  const header = Array.from({ length: head.cells.length }, (_, i) => (head.cells[i] ?? '').trim());
  const dateIdx = new Set(header.map((h, i) => (dateColumns.includes(h.toLowerCase().replace(/\s+/g, '_')) ? i : -1)).filter((i) => i >= 0));
  const rows = grid.filter((g) => g.row > head.row).map((g) => ({
    row: g.row,
    cells: header.map((_, i) => (dateIdx.has(i) && g.nums[i] != null && g.nums[i]! > 59 ? excelDate(g.nums[i]!) : g.cells[i] ?? '')),
  })).filter((r) => r.cells.some((c) => c !== ''));
  return { header, rows };
}
