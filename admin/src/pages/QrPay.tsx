import qrcode from 'qrcode-generator';
import {useEffect, useMemo, useState} from 'react';
import {api, errText} from '../api';
import {BANKS} from '../banks';
import {IconLabel, Sheet} from '../ui';
import {MAX_NOTE, MAX_QR_ACCOUNTS, bankOf, plain, vietQrPayload, type QrAccount} from '../vietqr';

const EMPTY: QrAccount = {bin: BANKS[0][0], account: '', name: '', label: ''};
const QUIET = 4;

/** Ma trận QR (mức sửa lỗi M, như mã VietQR của ngân hàng). */
function matrix(text: string) {
  const q = qrcode(0, 'M');
  q.addData(text, 'Byte');
  q.make();
  const n = q.getModuleCount();
  return {n, dark: (r: number, c: number) => q.isDark(r, c)};
}

function QrSvg({text, label}: {text: string; label: string}) {
  const path = useMemo(() => {
    const {n, dark} = matrix(text);
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (dark(r, c)) d += `M${c + QUIET} ${r + QUIET}h1v1h-1z`;
    return {d, size: n + QUIET * 2};
  }, [text]);
  return (
    <svg className="qr-svg" viewBox={`0 0 ${path.size} ${path.size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={path.size} height={path.size} fill="#fff" />
      <path d={path.d} fill="#000" />
    </svg>
  );
}

/** Ảnh PNG: mã QR và dòng ghi ngân hàng, số tài khoản, tên, số tiền bên dưới. */
async function toPng(text: string, lines: string[]): Promise<Blob> {
  const {n, dark} = matrix(text);
  const cell = 10;
  const w = (n + QUIET * 2) * cell;
  const lh = 30;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = w + lines.length * lh + 16;
  const g = c.getContext('2d');
  if (!g) throw new Error('Trình duyệt không vẽ được ảnh');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (dark(r, k)) g.fillRect((k + QUIET) * cell, (r + QUIET) * cell, cell, cell);
  g.textAlign = 'center';
  lines.forEach((t, i) => {
    g.font = `${i === 0 ? '600 ' : ''}20px system-ui, sans-serif`;
    g.fillText(t, w / 2, w + i * lh + 8, w - 20);
  });
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('Không tạo được ảnh'))), 'image/png'));
}

const dong = (n: number) => `${n.toLocaleString('vi-VN')} đ`;

/** Nút và cửa sổ "Mã QR nhận tiền" trong Thu chi (chỉ người lớn). */
export function QrPay() {
  const [open, setOpen] = useState(false);
  const [accounts, setAccounts] = useState<QrAccount[] | null>(null);
  const [pick, setPick] = useState(0);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [edit, setEdit] = useState<QrAccount | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || accounts) return;
    api<{accounts: QrAccount[]}>('/qr-accounts')
      .then((r) => {
        setAccounts(r.accounts);
        if (!r.accounts.length) setEdit({...EMPTY});
      })
      .catch((e) => setError(errText(e)));
  }, [open, accounts]);

  const acc = accounts?.[Math.min(pick, (accounts?.length ?? 1) - 1)];
  const amt = Number(amount.replace(/\D/g, '')) || 0;
  const cleanNote = plain(note).slice(0, MAX_NOTE).trim();
  const payload = acc ? vietQrPayload(acc, amt, note) : '';
  const bank = acc ? bankOf(acc.bin) : undefined;

  async function save(list: QrAccount[]) {
    setBusy(true);
    setError('');
    try {
      const r = await api<{accounts: QrAccount[]}>('/qr-accounts', {method: 'PUT', body: {accounts: list}});
      setAccounts(r.accounts);
      return true;
    } catch (e) {
      setError(errText(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!edit || !accounts) return;
    if (await save([...accounts, edit])) {
      setPick(accounts.length);
      setEdit(null);
    }
  }

  async function remove(i: number) {
    if (!accounts || !confirm(`Xóa tài khoản ${accounts[i].label || accounts[i].account} khỏi danh sách?`)) return;
    if (await save(accounts.filter((_, k) => k !== i))) setPick(0);
  }

  const imgLines = () => [
    `${bank?.[1] ?? ''} · ${acc?.account ?? ''}`,
    acc?.name ?? '',
    amt ? dong(amt) : 'Người chuyển tự nhập số tiền',
    cleanNote,
  ].filter(Boolean);
  const fileName = () => `qr-${bank?.[1] ?? 'bank'}-${acc?.account ?? ''}${amt ? `-${amt}` : ''}.png`;

  async function download() {
    try {
      const url = URL.createObjectURL(await toPng(payload, imgLines()));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName();
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      setError(errText(e));
    }
  }

  async function share() {
    try {
      const file = new File([await toPng(payload, imgLines())], fileName(), {type: 'image/png'});
      if (navigator.canShare?.({files: [file]})) await navigator.share({files: [file], title: 'Mã QR chuyển khoản'});
      else await download();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(errText(e));
    }
  }

  async function copy() {
    if (!acc) return;
    try {
      await navigator.clipboard.writeText(acc.account);
      setMsg('Đã chép số tài khoản');
      setTimeout(() => setMsg(''), 2000);
    } catch {
      setError('Không chép được, hãy chép tay');
    }
  }

  const addForm = edit && (
    <form className="stack qr-edit" onSubmit={submitEdit}>
      <h3>Thêm tài khoản nhận tiền</h3>
      <label className="field">
        <span>Ngân hàng</span>
        <select value={edit.bin} onChange={(e) => setEdit({...edit, bin: e.target.value})}>
          {BANKS.map(([bin, short, name]) => (
            <option key={bin + short} value={bin}>
              {short} – {name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Số tài khoản</span>
        <input value={edit.account} onChange={(e) => setEdit({...edit, account: e.target.value.replace(/\s+/g, '')})} inputMode="numeric" autoComplete="off" pattern="[0-9A-Za-z]{4,19}" maxLength={19} required />
      </label>
      <label className="field">
        <span>Tên chủ tài khoản (để người chuyển đối chiếu)</span>
        <input value={edit.name} onChange={(e) => setEdit({...edit, name: e.target.value})} placeholder="NGUYEN VAN A" maxLength={50} autoComplete="off" />
      </label>
      <label className="field">
        <span>Tên gợi nhớ (không bắt buộc)</span>
        <input value={edit.label} onChange={(e) => setEdit({...edit, label: e.target.value})} placeholder="ví dụ Tài khoản chung" maxLength={40} />
      </label>
      <div className="row end sheet-actions">
        {!!accounts?.length && (
          <button type="button" className="btn btn-plain" onClick={() => setEdit(null)}>
            Hủy
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>
          Lưu tài khoản
        </button>
      </div>
    </form>
  );

  return (
    <>
      <button className="btn btn-secondary" onClick={() => setOpen(true)}>
        <IconLabel icon="qr">Mã QR nhận tiền</IconLabel>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Mã QR nhận tiền">
        <div className="stack qr-pay">
          {!accounts && !error && <p className="muted">Đang tải…</p>}
          {accounts && accounts.length > 0 && !edit && acc && (
            <>
              {accounts.length > 1 && (
                <div className="chips" role="group" aria-label="Tài khoản nhận">
                  {accounts.map((a, i) => (
                    <button key={a.bin + a.account} aria-pressed={a === acc} onClick={() => setPick(i)}>
                      {a.label || `${bankOf(a.bin)?.[1]} ${a.account.slice(-4)}`}
                    </button>
                  ))}
                </div>
              )}
              <div className="qr-card">
                <QrSvg text={payload} label={`Mã QR chuyển khoản tới ${bank?.[1]} ${acc.account}${amt ? `, số tiền ${dong(amt)}` : ''}`} />
                <p className="qr-bank">
                  <strong>{bank?.[1]}</strong> · <span className="num">{acc.account}</span>
                </p>
                {acc.name && <p className="qr-name">{acc.name}</p>}
                <p className="muted small-text">{amt ? dong(amt) : 'Người chuyển tự nhập số tiền'}{cleanNote ? ` · ${cleanNote}` : ''}</p>
              </div>
              <div className="qr-inputs">
                <label className="field">
                  <span>Số tiền (đồng, không bắt buộc)</span>
                  <input
                    value={amt ? amt.toLocaleString('vi-VN') : ''}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    inputMode="numeric"
                    placeholder="ví dụ 150.000"
                    autoComplete="off"
                  />
                </label>
                <label className="field">
                  <span>Nội dung (không dấu, tối đa {MAX_NOTE} ký tự)</span>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="ví dụ Tien an thang 12" maxLength={60} autoComplete="off" />
                </label>
              </div>
              {note && cleanNote !== note.trim() && <p className="muted small-text">Nội dung trong mã: “{cleanNote}”</p>}
              <div className="row qr-actions">
                <button className="btn btn-secondary" onClick={download}>
                  <IconLabel icon="download">Tải ảnh</IconLabel>
                </button>
                <button className="btn btn-secondary" onClick={share}>
                  <IconLabel icon="share">Gửi</IconLabel>
                </button>
                <button className="btn btn-secondary" onClick={copy}>
                  <IconLabel icon="copy">Chép số TK</IconLabel>
                </button>
              </div>
              {msg && (
                <p className="muted small-text" role="status">
                  {msg}
                </p>
              )}
              <p className="muted small-text">Mã theo chuẩn VietQR (Napas 247), quét bằng app ngân hàng nào cũng được. Trước khi gửi cho người khác, hãy tự quét thử một lần để chắc đúng tên chủ tài khoản.</p>
              <details className="qr-manage">
                <summary>Quản lý tài khoản ({accounts.length}/{MAX_QR_ACCOUNTS})</summary>
                <ul className="qr-list">
                  {accounts.map((a, i) => (
                    <li key={a.bin + a.account}>
                      <span>
                        {a.label && <strong>{a.label} · </strong>}
                        {bankOf(a.bin)?.[1]} {a.account}
                        {a.name && <span className="muted"> · {a.name}</span>}
                      </span>
                      <button className="btn btn-plain over-text" onClick={() => remove(i)} disabled={busy}>
                        Xóa
                      </button>
                    </li>
                  ))}
                </ul>
                {accounts.length < MAX_QR_ACCOUNTS && (
                  <button className="btn btn-plain" onClick={() => setEdit({...EMPTY})}>
                    <IconLabel icon="plus">Thêm tài khoản</IconLabel>
                  </button>
                )}
              </details>
            </>
          )}
          {addForm}
          {accounts && !accounts.length && <p className="muted small-text">Tài khoản lưu chung cho người lớn trong nhà. Chỉ cần số tài khoản, không bao giờ cần mật khẩu hay mã OTP.</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
      </Sheet>
    </>
  );
}
