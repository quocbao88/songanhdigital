/**
 * Thị trường: bảng giá và biểu đồ nhúng từ TradingView (widget miễn phí, dữ liệu do TradingView cấp, không tốn request Worker).
 * Mã sàn HOSE (ETF VN30) bị TradingView chặn trong widget, nên lấy giá qua /api/market (Worker: bảng giá VPS, dự phòng DNSE) và hiện bảng như giá vàng.
 * Biểu đồ của các mã này nhúng từ trang dchart của VNDIRECT, bấm mới tải. Đó không phải widget công bố chính thức nên có thể bị chặn;
 * link sang tradingview.com (trang đó cấm nhúng) để dự phòng.
 */
import {Suspense, lazy, useCallback, useState} from 'react';
import {api} from '../api';
import {useAutoRefresh, useMode, type Mode} from '../auto';

/** Thư viện vẽ chỉ tải khi mở tới. */
const FxChart = lazy(() => import('../FxChart'));

/** Mã theo dõi: [mã TradingView, tên hiện]. Đổi danh sách ở đây. */
export const SYMBOLS: readonly (readonly [string, string])[] = [
  ['OANDA:XAUUSD', 'Vàng (XAU/USD)'],
  ['FX_IDC:EURVND', 'EUR/VND'],
  ['FX:EURUSD', 'EUR/USD'],
  ['BITSTAMP:BTCUSD', 'Bitcoin (BTC/USD)'],
];

/**
 * Nhúng thẳng iframe của widget thay vì chạy script embed-widget-*.js của TradingView trong trang:
 * script lạ chạy cùng tên miền với phiên đăng nhập là không cần thiết. Cấu hình nằm sau dấu # nên không gửi lên máy chủ nào.
 */
const tvSrc = (widget: string, cfg: Record<string, unknown>) =>
  `https://www.tradingview-widget.com/embed-widget/${widget}/?locale=vi_VN#${encodeURIComponent(JSON.stringify({...cfg, utm_source: location.host, utm_medium: 'widget', utm_campaign: widget, 'page-uri': location.host + '/'}))}`;

/** Khung nhúng chung. Trang nhúng khác tên miền nên không đọc được phiên đăng nhập. */
function Frame({src, title, height}: {src: string; title: string; height: number}) {
  return (
    <div className="tv-box" style={{height}}>
      <iframe title={title} src={src} loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" />
    </div>
  );
}

function Widget({widget, cfg, title, height}: {widget: string; cfg: Record<string, unknown>; title: string; height: number}) {
  return <Frame title={title} height={height} src={tvSrc(widget, {...cfg, width: '100%', height})} />;
}

type VnStock = {sym: string; name: string; price: number; ref: number | null; live: boolean; ceil: number | null; floor: number | null; date: string | null; source: 'VPS' | 'DNSE'};
type VnData = {stocks: VnStock[]; at: number | null; stale: boolean};

const vnd = (v: number) => v.toLocaleString('vi-VN');
const pct = (v: number) => v.toLocaleString('vi-VN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const at = (t: number) => {
  const d = new Date((t + 7 * 3600) * 1000).toISOString(); // giờ Việt Nam
  return `${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}`;
};
const dmy = (d: string) => d.split('-').reverse().join('/');

/** Bảng giá ETF, cùng kiểu bảng "Giá vàng" ở Sổ vàng. */
function VnBoard({theme}: {theme: Mode}) {
  const [chart, setChart] = useState(''); // mã đang mở biểu đồ
  const [d, setD] = useState<VnData | null>(null);
  const [err, setErr] = useState(false);
  const load = useCallback((first: boolean) => {
    api<VnData>(first ? '/market?fresh=1' : '/market')
      .then((next) => {
        setD(next);
        setErr(false);
      })
      .catch(() => setErr(true));
  }, []);
  useAutoRefresh(load);
  const rows = d?.stocks ?? [];
  const waiting = rows.filter((s) => !s.live);
  const src = [...new Set(rows.map((s) => s.source))].join(', ');
  return (
    <section className="card" aria-labelledby="mk-vn-h">
      <h2 id="mk-vn-h">Chứng chỉ quỹ ETF (đồng)</h2>
      {!d && !err && <p className="muted">Đang tải giá…</p>}
      {(err || (d && !rows.length)) && <p className="muted">Chưa lấy được giá ETF, thử lại sau.</p>}
      {rows.length > 0 && (
        <>
          <table className="g-table gold-table vn-table">
            <thead>
              <tr>
                <th scope="col">Mã</th>
                <th scope="col">Giá</th>
                <th scope="col">Thay đổi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const ch = s.live && s.ref ? s.price - s.ref : null;
                return (
                  <tr key={s.sym}>
                    <th scope="row">
                      {s.sym}
                      <span className="muted small-text vn-name">{s.name}</span>
                      <span className="vn-actions">
                        <button type="button" className="btn btn-secondary small" aria-expanded={chart === s.sym} onClick={() => setChart((c) => (c === s.sym ? '' : s.sym))}>
                          {chart === s.sym ? 'Ẩn biểu đồ' : 'Xem biểu đồ'}
                        </button>
                        <a className="small-text" href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(`HOSE:${s.sym}`)}`} target="_blank" rel="noreferrer noopener" aria-label={`Xem biểu đồ ${s.sym} trên TradingView`}>
                          TradingView ↗
                        </a>
                      </span>
                    </th>
                    <td className="num">{vnd(s.price)}</td>
                    <td className={`num ${ch === null || ch === 0 ? 'muted' : ch > 0 ? 'pos' : 'neg'}`}>
                      {ch === null ? '—' : ch === 0 ? '0 (0,00%)' : `${ch > 0 ? '+' : '−'}${vnd(Math.abs(ch))} (${pct((Math.abs(ch) / s.ref!) * 100)}%)`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {chart && (
            <>
              <Frame key={`${chart}-${theme}`} title={`Biểu đồ ${chart}`} height={460} src={`https://dchart.vndirect.com.vn/?symbol=${encodeURIComponent(chart)}&theme=${theme}`} />
              <p className="muted small-text">Biểu đồ của VNDIRECT, có thể mất vài chục giây mới hiện. Không hiện được thì mở bằng link TradingView.</p>
            </>
          )}
          <p className="muted small-text">
            {waiting.length > 0 && `${waiting.map((s) => s.sym).join(', ')} chưa có lệnh khớp trong phiên, đang hiện giá tham chiếu (giá đóng cửa phiên trước). `}
            {rows.some((s) => s.date) && `Giá đóng cửa phiên ${rows.filter((s) => s.date).map((s) => dmy(s.date!))[0]}, thay đổi so với phiên trước. `}
            Nguồn {src}
            {d?.at ? `, cập nhật ${at(d.at)}` : ''}
            {d?.stale ? '; chưa lấy được giá mới, đang dùng giá lần trước' : ''}. Trong giờ giao dịch giá tự cập nhật mỗi 5 phút.
          </p>
        </>
      )}
    </section>
  );
}

export function Market({compact = false}: {compact?: boolean}) {
  const theme = useMode();
  const [showChart, setShowChart] = useState(!compact);
  // Đổi sáng/tối thì tạo lại iframe (key) vì widget chỉ đọc màu lúc tải.
  return (
    <div className="market">
      {/* Trang đầu không thêm khung này để việc cần làm không bị đẩy xuống: ở đó bấm ô EUR/VND, ô DOJI là ra biểu đồ. */}
      {!compact && (
        <section className="card" aria-labelledby="mk-eur-h">
          <h2 id="mk-eur-h">EUR/VND tại VietinBank</h2>
          <Suspense fallback={<p className="muted">Đang tải biểu đồ EUR…</p>}>
            <FxChart />
          </Suspense>
        </section>
      )}
      {!compact && (
        <section className="card" aria-labelledby="mk-doji-h">
          <h2 id="mk-doji-h">Vàng nhẫn DOJI Hưng Thịnh Vượng (đồng/chỉ)</h2>
          <Suspense fallback={<p className="muted">Đang tải biểu đồ vàng DOJI…</p>}>
            <FxChart item="doji" />
          </Suspense>
        </section>
      )}
      <section className="card" aria-labelledby="mk-quotes-h" key={`q-${theme}`}>
        <div className="section-head">
          <h2 id="mk-quotes-h">Thị trường</h2>
          {compact && (
            <button type="button" className="btn btn-secondary small" aria-expanded={showChart} onClick={() => setShowChart((v) => !v)}>
              {showChart ? 'Ẩn biểu đồ' : 'Xem biểu đồ'}
            </button>
          )}
        </div>
        {/* Mỗi mã một widget nhỏ (giá, % và biểu đồ trong ngày): bảng market-quotes bị cắt cột trên điện thoại. */}
        <div className="tv-grid">
          {SYMBOLS.map(([s, n]) => (
            <Widget key={s} widget="mini-symbol-overview" title={`Giá ${n}`} height={170} cfg={{symbol: s, colorTheme: theme, isTransparent: true, dateRange: '1D', chartOnly: false, noTimeScale: true}} />
          ))}
        </div>
      </section>
      <VnBoard theme={theme} />
      {showChart && (
        <section className="card" aria-labelledby="mk-chart-h" key={`c-${theme}`}>
          <h2 id="mk-chart-h">Biểu đồ</h2>
          <Widget
            widget="symbol-overview"
            title="Biểu đồ giá"
            height={420}
            cfg={{
              colorTheme: theme,
              isTransparent: true,
              chartType: 'area',
              chartOnly: false,
              showVolume: false,
              autosize: false,
              symbols: SYMBOLS.map(([s, n]) => [n, `${s}|1D`]),
            }}
          />
        </section>
      )}
      <p className="muted small-text">
        Giá và biểu đồ vàng, tỷ giá, Bitcoin do{' '}
        <a href="https://vn.tradingview.com/" target="_blank" rel="noreferrer noopener">
          TradingView
        </a>{' '}
        cung cấp, có thể chậm vài phút so với sàn. Vàng (XAU/USD) là giá thế giới, tính theo USD/ounce.
      </p>
    </div>
  );
}
