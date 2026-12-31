/**
 * Biểu đồ EUR/VND theo VietinBank và giá nhẫn tròn DOJI, kiểu TradingView: nến hoặc đường, kéo để xem quá khứ, lăn hay chụm để phóng to,
 * rê chuột xem giá mở/cao/thấp/đóng. Vẽ bằng Lightweight Charts của TradingView (Apache 2.0, giữ logo ghi nguồn),
 * chạy ngay trong app; dữ liệu từ /api/fx/eur, /api/fx/doji (worker/fxchart.ts), tự làm mới mỗi 5 phút.
 */
import {AreaSeries, CandlestickSeries, ColorType, CrosshairMode, LineStyle, createChart, type IChartApi, type ISeriesApi, type UTCTimestamp} from 'lightweight-charts';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {api} from './api';
import {useAutoRefresh, useMode} from './auto';

type N = number | null;
type Day = [string, N, N, N, N, N, N, N, N];
type Point = [string, N, N, N];
type Data = {days: Day[]; points: Point[]; at: number; histTo: string; more: boolean; error: boolean};
type Kind = 'transfer' | 'sell';
type Style = 'candle' | 'line';
/** Phần khác nhau giữa hai biểu đồ. key: đầu tên các lựa chọn lưu trên máy. */
const ITEMS = {
  eur: {key: 'fx', name: 'EUR', buy: 'Mua CK', kind: 'transfer', style: 'candle', range: '3m', aria: 'EUR của VietinBank', source: 'VietinBank'},
  // Vàng mỗi ngày đổi giá vài lần, nhiều ngày đứng yên: để đường dễ xem hơn nến.
  doji: {key: 'doji', name: 'vàng DOJI', buy: 'Mua vào', kind: 'sell', style: 'line', range: '1m', aria: 'một chỉ nhẫn tròn DOJI', source: 'Báo Mới'},
} as const;
type Candle = {time: string; open: number; high: number; low: number; close: number};

/** [mã, tên nút, số ngày nhìn thấy (0: tất cả; -1: theo giờ trong ngày)] */
const RANGES = [
  ['1d', 'Trong ngày', -1],
  ['1m', '1 tháng', 31],
  ['3m', '3 tháng', 92],
  ['6m', '6 tháng', 183],
  ['1y', '1 năm', 366],
  ['all', 'Tất cả', 0],
] as const;
type Range = (typeof RANGES)[number][0];

const UP = '#089981';
const DOWN = '#f23645';
const vnd = (v: number) => v.toLocaleString('vi-VN', {maximumFractionDigits: 0});
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${vnd(Math.abs(v))}`;
const percent = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('vi-VN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}%`;
const tone = (v: number) => (v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted');
const dmy = (d: string) => d.slice(0, 10).split('-').reverse().join('/');
/** Giờ VietinBank là giờ Việt Nam; coi như UTC để trục thời gian hiện đúng giờ đó trên mọi máy. */
const stamp = (t: string) => (Date.parse(`${t}Z`) / 1000) as UTCTimestamp;

function useStored<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const [v, setV] = useState<T>(() => {
    const s = localStorage.getItem(key) as T | null;
    return s && allowed.includes(s) ? s : fallback;
  });
  const set = (x: T) => {
    setV(x);
    localStorage.setItem(key, x);
  };
  return [v, set] as const;
}

export default function FxChart({item = 'eur'}: {item?: keyof typeof ITEMS}) {
  const it = ITEMS[item];
  const mode = useMode();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useStored<Kind>(`${it.key}Kind`, it.kind, ['transfer', 'sell']);
  const [style, setStyle] = useStored<Style>(`${it.key}Style`, it.style, ['candle', 'line']);
  const [range, setRange] = useStored<Range>(`${it.key}Range`, it.range, RANGES.map((r) => r[0]));
  const [hover, setHover] = useState<string | number | null>(null);

  const full = useRef(false);
  const rounds = useRef(0);
  const retry = useRef(0);
  const load = useCallback(async (fresh: boolean) => {
    clearTimeout(retry.current);
    setBusy(true);
    try {
      const q = [full.current ? '' : 'full=1', fresh ? 'fresh=1' : ''].filter(Boolean).join('&');
      const next = await api<Data>(`/fx/${item}${q ? `?${q}` : ''}`);
      full.current = true;
      setData((old) => {
        if (!old) return next;
        const days = new Map(old.days.map((d) => [d[0], d]));
        for (const d of next.days) days.set(d[0], d);
        return {...next, days: [...days.values()].sort((a, b) => a[0].localeCompare(b[0]))};
      });
      // Lượt đầu máy chủ lấy dần các mốc trong ngày: hỏi tiếp vài lần cho đủ.
      if (next.more && rounds.current++ < 6) {
        retry.current = window.setTimeout(() => load(false), 3000);
      }
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, [item]);
  useAutoRefresh(load);
  useEffect(() => () => clearTimeout(retry.current), []);

  const intraday = range === '1d';
  const type = intraday || style === 'line' ? 'area' : 'candle';
  const candles = useMemo<Candle[]>(() => {
    const i = kind === 'transfer' ? 1 : 5;
    return (data?.days ?? []).flatMap((d) => (d[i] === null ? [] : [{time: d[0], open: d[i] as number, high: d[i + 1] as number, low: d[i + 2] as number, close: d[i + 3] as number}]));
  }, [data, kind]);
  const ticks = useMemo(() => {
    const i = kind === 'transfer' ? 2 : 3;
    return (data?.points ?? []).flatMap((p) => (p[i] === null ? [] : [{t: p[0], time: stamp(p[0]), value: p[i] as number}]));
  }, [data, kind]);

  /* ---------- Biểu đồ ---------- */
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<'Candlestick'> | ISeriesApi<'Area'> | null>(null);
  const shown = useRef('');
  const ready = !!data;
  useEffect(() => {
    if (!box.current) return;
    const css = getComputedStyle(box.current);
    const text = css.getPropertyValue('--fg-2').trim();
    const line = css.getPropertyValue('--line').trim();
    const c = createChart(box.current, {
      autoSize: true,
      layout: {background: {type: ColorType.Solid, color: 'transparent'}, textColor: text, fontFamily: css.fontFamily},
      grid: {vertLines: {color: line}, horzLines: {color: line}},
      crosshair: {mode: CrosshairMode.Normal},
      rightPriceScale: {borderColor: line, scaleMargins: {top: 0.18, bottom: 0.08}},
      timeScale: {borderColor: line, timeVisible: intraday, secondsVisible: false},
      // Vuốt dọc trên điện thoại vẫn cuộn trang.
      handleScroll: {vertTouchDrag: false},
      localization: {locale: 'vi-VN', priceFormatter: vnd},
    });
    const priceFormat = {type: 'price', precision: 0, minMove: 1} as const;
    series.current =
      type === 'candle'
        ? c.addSeries(CandlestickSeries, {upColor: UP, downColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, borderVisible: false, priceFormat})
        : c.addSeries(AreaSeries, {lineColor: '#2962ff', topColor: 'rgba(41,98,255,0.28)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2, priceFormat});
    c.subscribeCrosshairMove((p) => setHover(p.time === undefined ? null : (p.time as string | number)));
    chart.current = c;
    shown.current = '';
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
      setHover(null);
    };
  }, [mode, type, intraday, ready]);

  useEffect(() => {
    const c = chart.current;
    const s = series.current;
    if (!c || !s) return;
    if (type === 'candle') (s as ISeriesApi<'Candlestick'>).setData(candles);
    else (s as ISeriesApi<'Area'>).setData(intraday ? ticks.map(({time, value}) => ({time, value})) : candles.map((d) => ({time: d.time, value: d.close})));
    // Chỉ chỉnh khung nhìn khi đổi lựa chọn; làm mới định kỳ thì giữ chỗ người dùng đang xem.
    const view = `${mode}|${type}|${range}|${kind}`;
    const n = intraday ? ticks.length : candles.length;
    if (shown.current === view || !n) return;
    shown.current = view;
    const days = RANGES.find((r) => r[0] === range)![2];
    if (days <= 0) return c.timeScale().fitContent();
    const from = new Date(Date.parse(candles[n - 1].time) - days * 86_400_000).toISOString().slice(0, 10);
    const count = candles.filter((d) => d.time >= from).length;
    c.timeScale().setVisibleLogicalRange({from: n - count - 0.5, to: n + 1});
  }, [mode, type, intraday, range, kind, candles, ticks, ready]);

  // Ngoài khung 08:00–22:00 nến cuối không còn là giá đang áp dụng: thêm một vạch "Hiện tại".
  const current = ticks[ticks.length - 1]?.value;
  useEffect(() => {
    const s = series.current;
    if (!s || intraday || current === undefined || current === candles[candles.length - 1]?.close) return;
    const line = s.createPriceLine({price: current, color: '#2962ff', lineStyle: LineStyle.Dashed, lineWidth: 1, axisLabelVisible: true, title: 'Hiện tại'});
    // Đổi kiểu biểu đồ thì series đã bị gỡ cùng vạch, không cần gỡ nữa.
    return () => void (series.current === s && s.removePriceLine(line));
  }, [mode, type, intraday, current, candles, ready]);

  /* ---------- Số hiện phía trên ---------- */
  const last = data?.points[data.points.length - 1] ?? null;
  const lastTick = ticks[ticks.length - 1];
  const price = lastTick?.value ?? candles[candles.length - 1]?.close;
  const lastDate = lastTick?.t.slice(0, 10) ?? candles[candles.length - 1]?.time;
  const prevClose = [...candles].reverse().find((d) => d.time < (lastDate ?? ''))?.close;
  const change = price !== undefined && prevClose !== undefined ? price - prevClose : null;

  // Chú thích ở góc: nến (hay mốc giờ) đang rê chuột, không thì cái mới nhất.
  let legend = null;
  if (intraday) {
    const t = ticks.find((x) => x.time === hover) ?? lastTick;
    if (t) legend = <>{`${t.t.slice(11, 16)} ${dmy(t.t)}`} <b>{vnd(t.value)}</b></>;
  } else {
    let i = candles.findIndex((d) => d.time === hover);
    if (i < 0) i = candles.length - 1;
    const d = candles[i];
    if (d) {
      const before = candles[i - 1]?.close ?? d.open;
      const diff = d.close - before;
      legend = (
        <>
          {dmy(d.time)} Mở <b>{vnd(d.open)}</b> Cao <b>{vnd(d.high)}</b> Thấp <b>{vnd(d.low)}</b> Đóng <b>{vnd(d.close)}</b>{' '}
          <span className={tone(diff)}>
            {signed(diff)} ({percent((diff / before) * 100)})
          </span>
        </>
      );
    }
  }

  if (!data) return <p className="muted">{failed ? `Chưa tải được biểu đồ ${it.name}, thử lại sau.` : `Đang tải biểu đồ ${it.name}…`}</p>;

  return (
    <div className="fx">
      <div className="fx-head">
        <p className="fx-price">
          <strong>{price === undefined ? '—' : vnd(price)}</strong>
          {change !== null && (
            <span className={tone(change)}>
              {signed(change)} ({percent((change / prevClose!) * 100)})
            </span>
          )}
        </p>
        {last && (
          <p className="muted small-text">
            {item === 'eur' && `Mua tiền mặt ${last[1] ? vnd(last[1]) : '—'} · `}
            {it.buy} {last[2] ? vnd(last[2]) : '—'} · Bán {last[3] ? vnd(last[3]) : '—'}
          </p>
        )}
      </div>
      <div className="fx-tools">
        <div className="seg" role="group" aria-label="Loại giá">
          {([['transfer', it.buy], ['sell', 'Bán']] as const).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}>
              {name}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Kiểu biểu đồ">
          {([['candle', 'Nến'], ['line', 'Đường']] as const).map(([id, name]) => (
            <button key={id} type="button" aria-pressed={type === (id === 'line' ? 'area' : id)} disabled={intraday} onClick={() => setStyle(id)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="chips" role="group" aria-label="Khoảng thời gian">
        {RANGES.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={range === id} onClick={() => setRange(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="fx-stage">
        <p className="fx-legend">{legend}</p>
        <div ref={box} className="fx-box" role="img" aria-label={`Biểu đồ giá ${kind === 'transfer' ? it.buy.toLowerCase() : 'bán ra'} ${it.aria}`} />
      </div>
      <p className="muted small-text fx-foot">
        <span>
          {last && (item === 'eur' ? `VietinBank áp dụng lúc ${last[0].slice(11, 16)} ${dmy(last[0])}. ` : `Giá lấy từ Báo Mới lúc ${last[0].slice(11, 16)} ${dmy(last[0])}. `)}
          {item === 'doji' && candles[0] && `App tự lưu giá ${kind === 'sell' ? 'bán ra' : 'mua vào'} từ ${dmy(candles[0].time)}. `}
          Tự cập nhật mỗi 5 phút.
          {(failed || data.error) && <span className="warn-text"> Chưa lấy được hết giá mới từ {it.source}.</span>}
        </span>
        <button type="button" className="btn btn-secondary small" disabled={busy} onClick={() => load(true)}>
          {busy ? 'Đang cập nhật…' : 'Làm mới'}
        </button>
      </p>
    </div>
  );
}
