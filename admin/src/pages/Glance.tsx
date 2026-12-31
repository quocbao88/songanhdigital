/** Dải "thông tin nhanh" ở trang đầu: thời tiết, tỷ giá EUR/VND, giá vàng, giá xăng E10. Bấm một ô để xem chi tiết. */
import {Suspense, lazy, useCallback, useState, type ReactNode} from 'react';
import {api} from '../api';
import {useAutoRefresh} from '../auto';
import {aqiLevel, wmoIcon, wmoText} from '../wmo';

type Cached<T> = {data: T; at: number; stale: boolean} | null;
type Place = {name: string; lat: number; lon: number};
type Weather = {
  now: {temp: number; feels: number; humidity: number; wind: number; code: number; day: boolean};
  days: {date: string; code: number; max: number; min: number; rain: number | null}[];
  hours?: Hour[];
  aqi: {us: number; pm25: number} | null;
};
type Hour = {t: number; time: string; code: number; temp: number; rain: number | null; day: boolean};
/** Khả năng mưa từ mức này trở lên thì coi là "có thể mưa". */
const WET = 50;
const wet = (h: Hour) => (h.rain ?? 0) >= WET;
const hourOf = (h: Hour) => Number(h.time.slice(11, 13));

/** 24 giờ tới, bỏ những giờ đã qua (bản lưu tạm có thể cũ). */
function nextHours(w: Weather) {
  const now = Date.now() / 1000;
  return (w.hours ?? []).filter((h) => h.t > now - 3600).slice(0, 24);
}

/**
 * Đợt mưa đầu tiên trong các giờ tới, thành câu ngắn: "Có thể mưa khoảng 16h–18h",
 * "Có thể mưa từ giờ tới khoảng 18h", kèm "ngày mai" nếu sang ngày khác. Không mưa thì null.
 */
function rainSpan(hours: Hour[]): {start: string; text: string} | null {
  const i = hours.findIndex(wet);
  if (i < 0) return null;
  let j = i;
  while (j + 1 < hours.length && wet(hours[j + 1])) j++;
  const a = hourOf(hours[i]);
  const b = (hourOf(hours[j]) + 1) % 24;
  const tomorrow = hours[i].time.slice(0, 10) !== hours[0].time.slice(0, 10) ? ' ngày mai' : '';
  const toEnd = j === hours.length - 1; // mưa tới hết khoảng dự báo
  if (i === 0) return {start: 'bây giờ', text: toEnd ? 'Có thể mưa suốt 24 giờ tới' : `Có thể mưa từ giờ tới khoảng ${b}h`};
  if (toEnd) return {start: `${a}h`, text: `Có thể mưa từ khoảng ${a}h${tomorrow} trở đi`};
  return {start: `${a}h`, text: `Có thể mưa khoảng ${j > i ? `${a}h–${b}h` : `${a}h`}${tomorrow}`};
}
/** Thư viện vẽ chỉ tải khi mở ô tỷ giá. */
const FxChart = lazy(() => import('../FxChart'));
type Rate = {code: string; cash: number | null; transfer: number | null; sell: number | null};
type Fx = {source: string; url: string; time: string | null; rates: Rate[]};
type Gold = {domestic: {code: string; name: string; buy: number; sell: number}[]; world: {usd: number; time: string | null; source?: string} | null};
type FuelRow = {name: string; r1: number; r2: number};
type Fuel = {time: string | null; source: string; url: string; items: FuelRow[]};
type Data = {
  places: Place[];
  place: number;
  weather: Cached<Weather>;
  fx?: Cached<Fx>;
  gold?: Cached<Gold>;
  worldVnd?: number | null;
  prev?: Record<string, number>;
  series?: Record<string, number[]>;
  fuel?: Cached<Fuel>;
  fuelPrev?: {value: number; date: string} | null;
};
type Open = 'weather' | 'fx' | 'gold' | 'fuel' | null;
/** Dòng xăng hiện ở ô: E10 RON 95 mức 3 (loại bán phổ biến). */
const FUEL_MAIN = 'xăng e10 ron 95 mức 3';
const lower = (x: string) => x.normalize('NFC').toLowerCase();
const dmy = (d: string) => d.split('-').reverse().join('/');

const vnd = (n: number) => n.toLocaleString('vi-VN', {maximumFractionDigits: 0});
const tr2 = (n: number) => (n / 1e6).toLocaleString('vi-VN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const tr = (n: number) => (n / 1e6).toLocaleString('vi-VN', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const deg = (n: number) => `${Math.round(n)}°`;
/** Giờ Việt Nam từ giây Unix. */
const hhmm = (sec: number) => new Date((sec + 7 * 3600) * 1000).toISOString().slice(11, 16);
/** Giờ, kèm ngày nếu không phải hôm nay. */
const when = (sec: number) => {
  const t = new Date((sec + 7 * 3600) * 1000).toISOString();
  const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  return t.slice(0, 10) === today ? t.slice(11, 16) : `${t.slice(11, 16)} ${t.slice(8, 10)}/${t.slice(5, 7)}`;
};
const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const dayName = (d: string, i: number) => (i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : `${DAYS[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${d.slice(8, 10)}/${d.slice(5, 7)}`);

/** Tăng/giảm so với giá chốt hôm qua. */
function Delta({cur, prev, fmt}: {cur?: number | null; prev?: number; fmt: (d: number) => string}) {
  if (!cur || !prev) return null;
  const d = cur - prev;
  if (Math.abs(d) < 1e-9) return <span className="delta">= hôm qua</span>;
  return (
    <span className={`delta ${d > 0 ? 'up' : 'down'}`} aria-label={`${d > 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(d))} so với hôm qua`}>
      {d > 0 ? '▲' : '▼'} {fmt(Math.abs(d))}
    </span>
  );
}

/** Biểu đồ đường nhỏ cho 30 ngày gần nhất. */
function Spark({values, label}: {values?: number[]; label: string}) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 120},${max === min ? 16 : 30 - ((v - min) / (max - min)) * 28}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 120 32" role="img" aria-label={label}>
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/**
 * Bản đồ mưa, gió của Windy (widget nhúng miễn phí cho cá nhân, điều khoản tại account.windy.com/agreements/windy-terms-of-use:
 * giữ nguyên widget và logo Windy). Không dùng lớp radar vì điều khoản loại trừ ảnh radar. Chỉ tải khi bấm nút.
 */
const windySrc = (p: Place, overlay: 'rain' | 'wind') =>
  `https://embed.windy.com/embed2.html?${new URLSearchParams({
    lat: String(p.lat),
    lon: String(p.lon),
    detailLat: String(p.lat),
    detailLon: String(p.lon),
    zoom: '6',
    level: 'surface',
    overlay,
    product: 'ecmwf',
    menu: '',
    message: 'true',
    marker: 'true',
    calendar: 'now',
    pressure: '',
    type: 'map',
    location: 'coordinates',
    detail: '',
    metricWind: 'km/h',
    metricTemp: '°C',
    radarRange: '-1',
  })}`;

function WindyMap({place}: {place: Place}) {
  const [layer, setLayer] = useState<'rain' | 'wind' | null>(null);
  return (
    <div className="windy">
      <div className="chips" role="group" aria-label="Bản đồ thời tiết Windy">
        <button aria-pressed={layer === 'rain'} onClick={() => setLayer(layer === 'rain' ? null : 'rain')}>
          🗺️ Bản đồ mưa
        </button>
        <button aria-pressed={layer === 'wind'} onClick={() => setLayer(layer === 'wind' ? null : 'wind')}>
          🌀 Gió, bão
        </button>
      </div>
      {layer && (
        <>
          <div className="windy-box">
            <iframe
              key={layer + place.lat + place.lon}
              title={`Bản đồ ${layer === 'rain' ? 'mưa' : 'gió'} quanh ${place.name} (Windy)`}
              src={windySrc(place, layer)}
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="muted small-text">Dự báo của mô hình ECMWF trên Windy.com: bấm ▶ để xem mưa, gió các giờ tới; bấm lên bản đồ để xem dự báo điểm đó.</p>
        </>
      )}
    </div>
  );
}

function Updated({c, src}: {c: NonNullable<Cached<unknown>>; src: ReactNode}) {
  return (
    <p className="glance-src muted small-text">
      {c.stale ? <span className="warn-text">Chưa cập nhật được, đang hiện số lúc {when(c.at)}. </span> : `Cập nhật ${hhmm(c.at)} · `}
      {src}
    </p>
  );
}

export function Glance() {
  const [d, setD] = useState<Data | null>(null);
  const [place, setPlace] = useState(() => Number(localStorage.getItem('place') ?? 0) || 0);
  const [open, setOpen] = useState<Open>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (p: number, fresh = false) => {
    try {
      setD(await api<Data>(`/glance?place=${p}${fresh ? '&fresh=1' : ''}`));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  const refresh = useCallback((first: boolean) => void load(place, first), [load, place]);
  useAutoRefresh(refresh);

  if (!d) return failed ? null : <section className="glance is-loading" aria-busy="true" aria-label="Đang tải thời tiết và giá" />;

  const w = d.weather?.data;
  const hours = w ? nextHours(w) : [];
  const rain = rainSpan(hours);
  const rainSoon = rain && hours.slice(0, 12).some(wet);
  const eur = d.fx?.data.rates.find((r) => r.code === 'EUR');
  const sjc = d.gold?.data.domestic.find((g) => g.code === 'SJC');
  // Ô vàng: nhẫn tròn Hưng Thịnh Vượng của DOJI theo chỉ; chưa lấy được thì quay về SJC.
  const doji = d.gold?.data.domestic.find((g) => g.code === 'DOJI');
  const dojiChi = doji ? doji.sell / 10 : 0;
  const pl = d.places[d.place];
  const fuels = d.fuel?.data.items ?? [];
  const fuel = fuels.find((f) => lower(f.name) === FUEL_MAIN) ?? fuels[0];
  const fuelDelta = fuel && d.fuelPrev ? fuel.r1 - d.fuelPrev.value : 0;
  // Nguồn nào chưa từng lấy được (mới cài, nguồn lỗi) thì ẩn ô đó; không có ô nào thì ẩn cả dải.
  const count = (w ? 1 : 0) + (d.fx ? 1 : 0) + (d.gold ? 1 : 0) + (fuel ? 1 : 0);
  if (!count) return null;
  const toggle = (o: Open) => setOpen(open === o ? null : o);
  const tile = (id: NonNullable<Open>, label: string, children: ReactNode) => (
    <button type="button" className={`glance-tile t-${id}`} aria-expanded={open === id} aria-controls="glance-more" onClick={() => toggle(id)} aria-label={label}>
      {children}
    </button>
  );

  return (
    <section className="glance-wrap" aria-label="Thời tiết và giá">
      <div className={`glance n${count}`}>
        {w &&
          tile(
            'weather',
            `Thời tiết ${pl?.name}: ${wmoText(w.now.code)}, ${deg(w.now.temp)}. Xem chi tiết`,
            <>
              <span className="g-label">{pl?.name}</span>
              <span className="g-big">
                <span aria-hidden="true">{wmoIcon(w.now.code, w.now.day)}</span> {deg(w.now.temp)}
              </span>
              <span className="g-sub">
                <span className="nowrap">{w.days[0] ? `${Math.round(w.days[0].min)}–${deg(w.days[0].max)}` : wmoText(w.now.code)}</span>
                {rainSoon ? (
                  <span className="nowrap g-wet"> · ☔ {rain.start === 'bây giờ' ? 'đang mưa' : rain.start}</span>
                ) : (
                  w.days[0]?.rain != null && <span className="nowrap"> · ☔{w.days[0].rain}%</span>
                )}
              </span>
            </>,
          )}
        {d.fx &&
          tile(
            'fx',
            `Tỷ giá EUR mua chuyển khoản ${eur?.transfer ? vnd(eur.transfer) : 'chưa có'} đồng. Xem chi tiết`,
            <>
              <span className="g-label">EUR/VND</span>
              <span className="g-big">{eur?.transfer ? vnd(eur.transfer) : '—'}</span>
              <span className="g-sub">
                mua CK <Delta cur={eur?.transfer} prev={d.prev?.eur_transfer} fmt={vnd} />
              </span>
            </>,
          )}
        {d.gold &&
          doji &&
          tile(
            'gold',
            `Nhẫn DOJI Hưng Thịnh Vượng bán ra ${vnd(dojiChi)} đồng một chỉ. Xem chi tiết`,
            <>
              <span className="g-label g-wrap">
                DOJI <span className="nowrap">Hưng Thịnh Vượng</span>
              </span>
              <span className="g-big">{tr2(dojiChi)} tr</span>
              <span className="g-sub">
                bán ra/chỉ <Delta cur={dojiChi} prev={d.prev?.doji_sell} fmt={vnd} />
              </span>
            </>,
          )}
        {d.gold &&
          !doji &&
          tile(
            'gold',
            `Vàng SJC bán ra ${sjc ? `${tr(sjc.sell)} triệu một lượng` : 'chưa có'}. Xem chi tiết`,
            <>
              <span className="g-label">Vàng SJC</span>
              <span className="g-big">{sjc ? `${tr(sjc.sell)} tr` : '—'}</span>
              <span className="g-sub">
                bán <Delta cur={sjc?.sell} prev={d.prev?.sjc_sell} fmt={tr} />
              </span>
            </>,
          )}
        {fuel &&
          tile(
            'fuel',
            `${fuel.name}: ${vnd(fuel.r1)} đồng một lít${fuelDelta ? `, ${fuelDelta > 0 ? 'tăng' : 'giảm'} ${vnd(Math.abs(fuelDelta))} so với kỳ trước` : ''}. Xem chi tiết`,
            <>
              <span className="g-label">Xăng E10 RON95</span>
              <span className="g-big">{vnd(fuel.r1)}</span>
              <span className="g-sub">
                đ/lít{' '}
                {fuelDelta !== 0 && (
                  <span className={`delta ${fuelDelta > 0 ? 'fuel-up' : 'fuel-down'}`} aria-hidden="true">
                    {fuelDelta > 0 ? '▲' : '▼'} {vnd(Math.abs(fuelDelta))}
                  </span>
                )}
              </span>
            </>,
          )}
      </div>

      <div id="glance-more" className="glance-more card" hidden={!open}>
        {open === 'weather' && w && d.weather && (
          <>
            {d.places.length > 1 && (
              <div className="chips" role="group" aria-label="Chọn thành phố">
                {d.places.map((p, i) => (
                  <button
                    key={p.name + i}
                    aria-pressed={i === d.place}
                    onClick={() => {
                      localStorage.setItem('place', String(i));
                      setPlace(i);
                    }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
            <p className="g-now">
              <strong>{wmoText(w.now.code)}</strong> · cảm giác {deg(w.now.feels)} · độ ẩm {w.now.humidity}% · gió {Math.round(w.now.wind)} km/h
            </p>
            {hours.length > 0 && (
              <>
                <p className={`g-rain${rain ? ' is-wet' : ''}`}>{rain ? `☔ ${rain.text}.` : `Không có mưa trong ${hours.length} giờ tới.`}</p>
                <div className="g-hours" role="region" aria-label="Dự báo theo giờ" tabIndex={0}>
                  <ol>
                    {hours.map((h, i) => {
                      const hr = hourOf(h);
                      return (
                        <li key={h.t} className={`${wet(h) ? 'wet' : ''}${hr === 0 && i > 0 ? ' newday' : ''}`}>
                          <span className="g-h">{i === 0 ? 'Giờ này' : hr === 0 ? 'Mai 0h' : `${hr}h`}</span>
                          <span className="g-hi" aria-hidden="true">
                            {wmoIcon(h.code, h.day)}
                          </span>
                          <span className="sr-only">{wmoText(h.code)}, </span>
                          <span className="g-ht">{deg(h.temp)}</span>
                          <span className="g-hr">{h.rain != null && h.rain >= 20 ? <><span className="sr-only">khả năng mưa </span>{h.rain}%</> : ''}</span>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </>
            )}
            {w.aqi && (
              <p className={`g-aqi aqi-${aqiLevel(w.aqi.us).level}`}>
                Không khí: <strong>{aqiLevel(w.aqi.us).label}</strong> (AQI {w.aqi.us}, PM2.5 {Math.round(w.aqi.pm25)}). {aqiLevel(w.aqi.us).tip}
              </p>
            )}
            {pl && <WindyMap place={pl} />}
            <ul className="g-days">
              {w.days.map((x, i) => (
                <li key={x.date}>
                  <span>{dayName(x.date, i)}</span>
                  <span aria-hidden="true">{wmoIcon(x.code)}</span>
                  <span className="muted">{wmoText(x.code)}</span>
                  <span className="num">
                    {deg(x.min)}–{deg(x.max)}
                  </span>
                  <span className="num muted">{x.rain != null ? `☔ ${x.rain}%` : ''}</span>
                </li>
              ))}
            </ul>
            <Updated
              c={d.weather}
              src={
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                  Dữ liệu Open-Meteo.com (CC BY 4.0)
                </a>
              }
            />
          </>
        )}

        {open === 'fx' && d.fx && (
          <>
            <table className="g-table">
              <caption className="sr-only">Tỷ giá ngoại tệ (đồng)</caption>
              <thead>
                <tr>
                  <th scope="col">Ngoại tệ</th>
                  <th scope="col">Mua tiền mặt</th>
                  <th scope="col">Mua CK</th>
                  <th scope="col">Bán</th>
                </tr>
              </thead>
              <tbody>
                {d.fx.data.rates.map((r) => (
                  <tr key={r.code}>
                    <th scope="row">{r.code}</th>
                    <td className="num">{r.cash ? vnd(r.cash) : '—'}</td>
                    <td className="num">
                      <strong>{r.transfer ? vnd(r.transfer) : '—'}</strong>
                    </td>
                    <td className="num">{r.sell ? vnd(r.sell) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Suspense fallback={<p className="muted">Đang tải biểu đồ EUR…</p>}>
              <FxChart />
            </Suspense>
            <Updated
              c={d.fx}
              src={
                <a href={d.fx.data.url} target="_blank" rel="noreferrer">
                  Nguồn: {d.fx.data.source}
                  {d.fx.data.time ? `, áp dụng ${d.fx.data.time.slice(11, 16)} ${d.fx.data.time.slice(8, 10)}/${d.fx.data.time.slice(5, 7)}` : ''}
                </a>
              }
            />
          </>
        )}

        {open === 'fuel' && d.fuel && (
          <>
            <table className="g-table">
              <caption className="sr-only">Giá bán lẻ xăng E10, đồng một lít</caption>
              <thead>
                <tr>
                  <th scope="col">Đ/lít</th>
                  <th scope="col">Vùng 1</th>
                  <th scope="col">Vùng 2</th>
                </tr>
              </thead>
              <tbody>
                {fuels.map((f) => (
                  <tr key={f.name}>
                    <th scope="row">{f.name}</th>
                    <td className={f === fuel ? 'g-strong' : ''}>{vnd(f.r1)}</td>
                    <td>{f.r2 ? vnd(f.r2) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="small-text">
              {d.fuel.data.time && (
                <>
                  Kỳ điều chỉnh {d.fuel.data.time.slice(11, 16)} {dmy(d.fuel.data.time.slice(0, 10))}.{' '}
                </>
              )}
              {fuel && d.fuelPrev && fuelDelta !== 0 && (
                <span className={`delta ${fuelDelta > 0 ? 'fuel-up' : 'fuel-down'}`}>
                  {fuel.name} {fuelDelta > 0 ? 'tăng' : 'giảm'} {vnd(Math.abs(fuelDelta))} đ so với kỳ trước ({vnd(d.fuelPrev.value)} đ).
                </span>
              )}
            </p>
            <p className="muted small-text">Vùng 1: các thành phố lớn, vùng thuận lợi; vùng 2: vùng xa kho, giá cao hơn chút.</p>
            <Updated
              c={d.fuel}
              src={
                <>
                  Nguồn:{' '}
                  <a href={d.fuel.data.url} target="_blank" rel="noreferrer">
                    Báo Mới
                  </a>
                </>
              }
            />
          </>
        )}
        {open === 'gold' && d.gold && (
          <>
            <table className="g-table">
              <caption className="sr-only">Giá vàng trong nước (triệu đồng/lượng)</caption>
              <thead>
                <tr>
                  <th scope="col">Loại (triệu/lượng)</th>
                  <th scope="col">Mua vào</th>
                  <th scope="col">Bán ra</th>
                </tr>
              </thead>
              <tbody>
                {d.gold.data.domestic.map((g) => (
                  <tr key={g.code}>
                    <th scope="row">{g.name}</th>
                    <td className="num">{tr(g.buy)}</td>
                    <td className="num">
                      <strong>{tr(g.sell)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d.gold.data.world && (
              <p className="g-world">
                Thế giới: <strong>{d.gold.data.world.usd.toLocaleString('vi-VN', {maximumFractionDigits: 0})} USD/oz</strong>
                {d.worldVnd ? ` ≈ ${tr(d.worldVnd)} tr/lượng` : ''} <Delta cur={d.gold.data.world.usd} prev={d.prev?.xau_usd} fmt={(x) => `${x.toLocaleString('vi-VN', {maximumFractionDigits: 0})} USD`} />
                {d.worldVnd && sjc && (
                  <>
                    <br />
                    <span className="muted small-text">SJC cao hơn giá thế giới quy đổi {tr(sjc.sell - d.worldVnd)} tr/lượng.</span>
                  </>
                )}
              </p>
            )}
            <div className="g-trend">
              {doji ? (
                <>
                  <Spark values={d.series?.doji_sell} label="Nhẫn DOJI Hưng Thịnh Vượng bán ra 30 ngày gần đây" />
                  <Delta cur={dojiChi} prev={d.prev?.doji_sell} fmt={(x) => `${vnd(x)} đ/chỉ so với hôm qua`} />
                </>
              ) : (
                <>
                  <Spark values={d.series?.sjc_sell} label="Vàng SJC bán ra 30 ngày gần đây" />
                  <Delta cur={sjc?.sell} prev={d.prev?.sjc_sell} fmt={(x) => `${tr(x)} tr so với hôm qua`} />
                </>
              )}
            </div>
            <Updated
              c={d.gold}
              src={
                <>
                  Nguồn:{' '}
                  <a href="https://www.pnj.com.vn/blog/gia-vang/" target="_blank" rel="noreferrer">
                    PNJ
                  </a>
                  ,{' '}
                  {d.gold.data.domestic.some((g) => g.code === 'DOJI') && (
                    <>
                      <a href="https://baomoi.com/tien-ich-gia-vang-doji.epi" target="_blank" rel="noreferrer">
                        Báo Mới
                      </a>{' '}
                      (DOJI),{' '}
                    </>
                  )}
                  {d.gold.data.world?.source && !d.gold.data.world.source.startsWith('gold-api') ? (
                    d.gold.data.world.source
                  ) : (
                    <a href="https://gold-api.com/" target="_blank" rel="noreferrer">
                      gold-api.com
                    </a>
                  )}{' '}
                  (quy đổi theo USD bán ra)
                </>
              }
            />
          </>
        )}
      </div>
    </section>
  );
}
