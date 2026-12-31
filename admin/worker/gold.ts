/** Sổ vàng: các lần tích lũy vàng/bạc, bán, nhập từ Excel, giá hiện tại. Chỉ người lớn. */
import {BRANDS, QTY, norm, type Metal} from '../src/goldData';
import {FRESH_TTL, PRICE_TTL, brandPrice, vnBoardsOf} from './glance';
import {HttpError, body, int, json, needAdult, now, str, todayVN, type Env, type User} from './http';
import {dropFileBlobs} from './blobs';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const SILVER_KEY = 'silver_price';

type LotIn = {metal: Metal; brand: string; date: string; qty: number; price: number; note: string; sold_date: string | null; sold_price: number | null};

function dateOf(v: unknown, label: string, optional = false): string | null {
  if (optional && (v === null || v === undefined || v === '')) return null;
  const s = typeof v === 'string' ? v : '';
  if (!DATE.test(s) || Number.isNaN(Date.parse(s))) throw new HttpError(400, `${label} không hợp lệ`);
  if (s > todayVN()) throw new HttpError(400, `${label} không được sau hôm nay`);
  return s;
}

/** Số lượng gửi lên theo chỉ (có thể lẻ, ví dụ 0,5), lưu theo phần nghìn chỉ. */
const qtyOf = (v: unknown) => {
  const n = Math.round(Number(v) * QTY);
  if (!Number.isFinite(n) || n < 1 || n > 1e9) throw new HttpError(400, 'Số lượng không hợp lệ');
  return n;
};

function lotOf(b: Record<string, unknown>): LotIn {
  const metal: Metal = b.metal === 'silver' ? 'silver' : 'gold';
  const sold_date = dateOf(b.sold_date, 'Ngày bán', true);
  const date = dateOf(b.date, 'Ngày mua')!;
  if (sold_date && sold_date < date) throw new HttpError(400, 'Ngày bán phải sau ngày mua');
  return {
    metal,
    brand: str(b.brand, 80, 'thương hiệu', 1),
    date,
    qty: qtyOf(b.qty),
    price: int(b.price, 'đơn giá', 0, 1e11),
    note: str(b.note, 300, 'ghi chú'),
    sold_date,
    sold_price: sold_date ? int(b.sold_price, 'giá bán', 0, 1e11) : null,
  };
}

/** Giá hiện tại của mọi thương hiệu có trong bảng giá (đồng/chỉ) và giá bạc tự nhập. */
async function prices(env: Env, fresh = false) {
  const [vn, silver] = await Promise.all([vnBoardsOf(env, false, fresh ? FRESH_TTL : PRICE_TTL), env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(SILVER_KEY).first<string>('value')]);
  const list: Record<string, {buy: number; sell: number}> = {};
  for (const b of BRANDS) {
    const p = brandPrice(vn?.data, b.name);
    if (p) list[b.name] = p;
  }
  return {
    prices: list,
    time: vn?.data.time ?? null,
    source: vn?.data.source ?? null,
    url: vn?.data.url ?? null,
    stale: !!vn?.stale,
    silver: silver ? (JSON.parse(silver) as {price: number; date: string}) : null,
  };
}

export async function goldApi(req: Request, env: Env, u: User, parts: string[]) {
  needAdult(u);
  const m = req.method;
  const [, id, sub] = parts;

  if (m === 'GET' && !id) {
    const fresh = new URL(req.url).searchParams.get('fresh') === '1';
    const [lots, photos, p] = await Promise.all([
      env.DB.prepare(
        `SELECT g.id, g.metal, g.brand, g.date, g.qty, g.price, g.note, g.sold_date, g.sold_price, u.display_name AS by_name
         FROM gold_lots g LEFT JOIN users u ON u.id = g.created_by ORDER BY g.date DESC, g.id DESC`,
      ).all(),
      env.DB.prepare('SELECT id, gold_id, name, type, size, chunks FROM files WHERE complete = 1 AND gold_id IS NOT NULL ORDER BY id').all(),
      prices(env, fresh),
    ]);
    return json({lots: lots.results, photos: photos.results, ...p});
  }

  if (m === 'PUT' && id === 'silver-price') {
    const b = await body<Record<string, unknown>>(req, 500);
    const price = int(b.price, 'giá bạc', 0, 1e10);
    if (price === 0) await env.DB.prepare('DELETE FROM settings WHERE key = ?').bind(SILVER_KEY).run();
    else
      await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .bind(SILVER_KEY, JSON.stringify({price, date: todayVN()}))
        .run();
    return json({ok: true});
  }

  if (m === 'POST' && id === 'import') {
    // Nhập nhiều dòng một lần (trình duyệt đã đọc file Excel). Dòng trùng hệt dòng đã có thì bỏ qua, nên nhập lại không bị nhân đôi.
    const b = await body<{lots?: unknown}>(req, 600_000);
    if (!Array.isArray(b.lots) || b.lots.length === 0) throw new HttpError(400, 'Không có dòng nào để nhập');
    if (b.lots.length > 2000) throw new HttpError(400, 'Tối đa 2.000 dòng mỗi lần');
    const lots = b.lots.map((x, i) => {
      try {
        return lotOf((x ?? {}) as Record<string, unknown>);
      } catch (e) {
        throw new HttpError(400, `Dòng ${i + 1}: ${e instanceof Error ? e.message : 'không hợp lệ'}`);
      }
    });
    const have = await env.DB.prepare('SELECT metal, brand, date, qty, price, sold_date, sold_price FROM gold_lots').all<Record<string, unknown>>();
    const key = (l: Record<string, unknown>) => [l.metal, norm(String(l.brand)), l.date, l.qty, l.price, l.sold_date ?? '', l.sold_price ?? ''].join('|');
    const seen = new Map<string, number>();
    for (const h of have.results) seen.set(key(h), (seen.get(key(h)) ?? 0) + 1);
    // Hai lần mua giống hệt nhau trong cùng file vẫn là hai dòng: chỉ bỏ qua số dòng đã có sẵn.
    const add: LotIn[] = [];
    for (const l of lots) {
      const k = key(l);
      const n = seen.get(k) ?? 0;
      if (n > 0) seen.set(k, n - 1);
      else add.push(l);
    }
    const t = now();
    for (let i = 0; i < add.length; i += 50) {
      await env.DB.batch(
        add
          .slice(i, i + 50)
          .map((l) =>
            env.DB.prepare('INSERT INTO gold_lots (metal, brand, date, qty, price, note, sold_date, sold_price, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
              l.metal,
              l.brand,
              l.date,
              l.qty,
              l.price,
              l.note,
              l.sold_date,
              l.sold_price,
              u.id,
              t,
            ),
          ),
      );
    }
    return json({added: add.length, skipped: lots.length - add.length});
  }

  if (m === 'POST' && !id) {
    const l = lotOf(await body<Record<string, unknown>>(req, 4000));
    const r = await env.DB.prepare('INSERT INTO gold_lots (metal, brand, date, qty, price, note, sold_date, sold_price, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id')
      .bind(l.metal, l.brand, l.date, l.qty, l.price, l.note, l.sold_date, l.sold_price, u.id, now())
      .first<number>('id');
    return json({id: r}, 201);
  }

  const gid = int(id, 'id', 1);
  const lot = await env.DB.prepare('SELECT * FROM gold_lots WHERE id = ?').bind(gid).first<LotIn & {id: number}>();
  if (!lot) throw new HttpError(404, 'Không tìm thấy lần tích lũy này');

  if (m === 'PUT' && !sub) {
    const l = lotOf(await body<Record<string, unknown>>(req, 4000));
    await env.DB.prepare('UPDATE gold_lots SET metal = ?, brand = ?, date = ?, qty = ?, price = ?, note = ?, sold_date = ?, sold_price = ? WHERE id = ?')
      .bind(l.metal, l.brand, l.date, l.qty, l.price, l.note, l.sold_date, l.sold_price, gid)
      .run();
    return json({ok: true});
  }

  if (m === 'POST' && sub === 'sell') {
    // Bán cả hoặc một phần: phần bán tách thành dòng riêng, dòng gốc giữ phần còn lại (và ảnh).
    if (lot.sold_date) throw new HttpError(409, 'Lần tích lũy này đã bán');
    const b = await body<Record<string, unknown>>(req, 1000);
    const qty = qtyOf(b.qty);
    if (qty > lot.qty) throw new HttpError(400, 'Số lượng bán lớn hơn số đang có');
    const date = dateOf(b.date, 'Ngày bán')!;
    if (date < lot.date) throw new HttpError(400, 'Ngày bán phải sau ngày mua');
    const price = int(b.price, 'giá bán', 0, 1e11);
    if (qty === lot.qty) {
      await env.DB.prepare('UPDATE gold_lots SET sold_date = ?, sold_price = ? WHERE id = ?').bind(date, price, gid).run();
    } else {
      await env.DB.batch([
        env.DB.prepare('UPDATE gold_lots SET qty = ? WHERE id = ?').bind(lot.qty - qty, gid),
        env.DB.prepare('INSERT INTO gold_lots (metal, brand, date, qty, price, note, sold_date, sold_price, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
          lot.metal,
          lot.brand,
          lot.date,
          qty,
          lot.price,
          lot.note,
          date,
          price,
          u.id,
          now(),
        ),
      ]);
    }
    return json({ok: true});
  }

  if (m === 'POST' && sub === 'unsell') {
    await env.DB.prepare('UPDATE gold_lots SET sold_date = NULL, sold_price = NULL WHERE id = ?').bind(gid).run();
    return json({ok: true});
  }

  if (m === 'DELETE' && !sub) {
    const attached = await env.DB.prepare('SELECT id, chunks FROM files WHERE gold_id = ?').bind(gid).all<{id: number; chunks: number}>();
    await dropFileBlobs(env, attached.results);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM file_chunks WHERE file_id IN (SELECT id FROM files WHERE gold_id = ?)').bind(gid),
      env.DB.prepare('DELETE FROM files WHERE gold_id = ?').bind(gid),
      env.DB.prepare('DELETE FROM gold_lots WHERE id = ?').bind(gid),
    ]);
    return json({ok: true});
  }
  throw new HttpError(405, 'Không hỗ trợ');
}
