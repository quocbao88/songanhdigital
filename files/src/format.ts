export function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  const mb = n / 1024 / 1024;
  return `${mb.toLocaleString('vi-VN', {maximumFractionDigits: mb < 100 ? 1 : 0})} MB`;
}

export const fmtDate = (t: number) => {
  const d = new Date(t * 1000);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export function expiryText(exp: number | null): string {
  if (exp === null) return 'Không hết hạn';
  const left = exp - Date.now() / 1000;
  if (left <= 0) return 'Đã hết hạn';
  if (left < 3600) return `Còn ${Math.max(1, Math.round(left / 60))} phút`;
  if (left < 86400) return `Còn ${Math.round(left / 3600)} giờ`;
  return `Còn ${Math.ceil(left / 86400)} ngày`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      /* không sao chép được */
    }
    ta.remove();
    return ok;
  }
}

export const extLabel = (name: string) => {
  const i = name.lastIndexOf('.');
  return i > 0 && i < name.length - 1 ? name.slice(i + 1, i + 5).toUpperCase() : 'FILE';
};

/** Phần chung của link: bỏ http(s):// cho gọn khi hiển thị. */
export const bare = (u: string) => u.replace(/^https?:\/\//, '');
