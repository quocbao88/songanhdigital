/**
 * Đọc file Excel (.xlsx) ngay trong trình duyệt, không cần thư viện: .xlsx là file zip chứa các file XML.
 * Giải nén bằng DecompressionStream('deflate-raw') của trình duyệt, đọc XML bằng DOMParser.
 * Trả về từng sheet: tên và các dòng (ô chữ là string, ô số là number).
 */
export type Cell = string | number;
export type Sheet = {name: string; rows: Cell[][]};

const MAX_PART = 20 * 1024 * 1024;

async function inflate(data: Uint8Array) {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buf: Uint8Array) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65_557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('File không phải Excel (.xlsx)');
  const td = new TextDecoder();
  const out = new Map<string, string>();
  let off = dv.getUint32(end + 16, true);
  for (let n = dv.getUint16(end + 10, true); n > 0; n--) {
    if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('File Excel bị hỏng');
    const method = dv.getUint16(off + 10, true);
    const size = dv.getUint32(off + 20, true);
    const nameLen = dv.getUint16(off + 28, true);
    const extra = dv.getUint16(off + 30, true) + dv.getUint16(off + 32, true);
    const local = dv.getUint32(off + 42, true);
    const name = td.decode(buf.subarray(off + 46, off + 46 + nameLen));
    if (/\.(xml|rels)$/.test(name) && size < MAX_PART) {
      const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
      const raw = buf.subarray(start, start + size);
      if (method === 8) out.set(name, td.decode(await inflate(raw)));
      else if (method === 0) out.set(name, td.decode(raw));
    }
    off += 46 + nameLen + extra;
  }
  return out;
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');
const kids = (el: Element | Document, tag: string) => Array.from(el.getElementsByTagNameNS('*', tag));
const colIndex = (ref: string) => {
  let n = 0;
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + ch.charCodeAt(0) - 64;
  return n - 1;
};

export async function readXlsx(file: Blob): Promise<Sheet[]> {
  const parts = await unzip(new Uint8Array(await file.arrayBuffer()));
  const wb = parts.get('xl/workbook.xml');
  if (!wb) throw new Error('File không phải Excel (.xlsx)');
  const strings = kids(xml(parts.get('xl/sharedStrings.xml') ?? '<sst/>'), 'si').map((si) =>
    kids(si, 't')
      .map((t) => t.textContent ?? '')
      .join(''),
  );
  const rels = new Map(kids(xml(parts.get('xl/_rels/workbook.xml.rels') ?? '<r/>'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']));
  return kids(xml(wb), 'sheet').map((s) => {
    const rid = s.getAttribute('r:id') ?? s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const target = (rels.get(rid) ?? '').replace(/^\/?(xl\/)?/, '');
    const doc = parts.get(`xl/${target}`);
    const rows: Cell[][] = [];
    if (doc) {
      for (const r of kids(xml(doc), 'row')) {
        const row: Cell[] = [];
        for (const c of kids(r, 'c')) {
          const t = c.getAttribute('t');
          const v = kids(c, 'v')[0]?.textContent ?? '';
          const val: Cell =
            t === 's'
              ? (strings[Number(v)] ?? '')
              : t === 'inlineStr'
                ? kids(c, 't')
                    .map((x) => x.textContent ?? '')
                    .join('')
                : t === 'str' || t === 'b' || t === 'e'
                  ? v
                  : v === ''
                    ? ''
                    : Number(v);
          row[colIndex(c.getAttribute('r') ?? 'A1')] = val;
        }
        rows.push(Array.from(row, (x) => x ?? ''));
      }
    }
    return {name: s.getAttribute('name') ?? '', rows};
  });
}

/** Ngày trong ô Excel: "2026-03-20", "20/03/2026" hoặc số ngày kiểu Excel (tính từ 30/12/1899). */
export function cellDate(v: Cell): string | null {
  if (typeof v === 'number' && v > 20_000 && v < 80_000) return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86_400_000).toISOString().slice(0, 10);
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

/** Số trong ô Excel; chữ kiểu "17.610.000" hoặc "0,5" cũng đọc được. */
export function cellNumber(v: Cell): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).replace(/[\s₫đ]/gi, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
